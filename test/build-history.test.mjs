import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {DEFAULT,specimen} from '../dist/creator.mjs';
import {makeBuildHistory,describeChanges,specimenEnvelopeJSON,parseSpecimenEnvelope} from '../dist/build-history.mjs';

test('undo and redo are isolated snapshots; recording off a fork truncates redo',()=>{
 const raw=specimen(DEFAULT);
 const h=makeBuildHistory(raw);
 raw.rig.spine[0].radius=1.4;
 h.current().rig.spine[0].radius=1.3;
 assert.equal(h.current().rig.spine[0].radius,1);
 h.record({...h.current(),head:1.1});
 h.record({...h.current(),head:1.2});
 assert.equal(h.undo().head,1.1);
 assert.equal(h.redo().head,1.2);
 h.undo();
 assert.equal(h.record({...h.current(),head:1.3}).head,1.3);
 assert.equal(h.canRedo(),false);
 assert.equal(h.redo().head,1.3);
 assert.equal(h.undo().head,1.1);
 assert.equal(h.undo().head,1);
 assert.equal(h.canUndo(),false);
});
test('fast edits in one group coalesce but slow edits and breaks do not',()=>{
 const h=makeBuildHistory(DEFAULT);
 for(const [head,group,time] of [[1.05,'head',0],[1.1,'head',400],[1.2,'head',600],[1.25,'head',1200],[1.3,null,1220],[1.35,'head',1280]])h.record({...h.current(),head},{group,time});
 for(const head of [1.30,1.25,1.20,1])assert.equal(h.undo().head,head);
 assert.equal(h.canUndo(),false);
});
test('returning to an untouched value clears redundant group; discrete anatomy edit is one step',()=>{
 const h=makeBuildHistory(DEFAULT);
 const initial=h.current();
 h.record({...initial,size:1.1},{group:'size',time:0});
 h.record(initial,{group:'size',time:300});
 assert.equal(h.canUndo(),false);
 const changed=h.current();
 changed.rig.spine[2].radius=1.25;
 h.record(changed);
 assert.equal(h.undo().rig.spine[2].radius,1);
 assert.equal(h.redo().rig.spine[2].radius,1.25);
});
test('finite history and safe reset',()=>{
 const h=makeBuildHistory(DEFAULT,{limit:3});
 for(let i=0;i<100;i++)h.record({...DEFAULT,name:'Gen '+i});
 assert.equal(h.undo().name,'Gen 98');
 assert.equal(h.undo().name,'Gen 97');
 assert.equal(h.canUndo(),false);
 assert.equal(h.reset(DEFAULT).name,'');
 assert.equal(h.canRedo(),false);
});
test('describe a difference using concise labels and part library names',()=>{
 const a=specimen(DEFAULT),b=specimen({...a,form:0,headPiece:'head-frog',stride:.7});
 b.rig.spine[2].radius=1.25;
 assert.deepEqual(describeChanges(a,a),[]);
 assert.deepEqual(describeChanges(a,b,{pieces:new Map([['head-frog',{label:'Frog snout'}]])}),[
  'Torso: Wobblet → Bogbean','Head: Wedge → Frog snout','Stride: 59% → 70%','Spine reshaped'
 ]);
});
test('exports an isolated versioned creature only and round-trips its rig',()=>{
 const raw=specimen({...DEFAULT,name:'Moon Pip',rig:{legs:[{part:'legs-web',angle:.33}]}});
 const encoded=specimenEnvelopeJSON({...raw,secret:'must not export'});
 assert.ok(!encoded.includes('must not export'));
 assert.deepEqual(parseSpecimenEnvelope(encoded),{design:raw,name:raw.name});
 assert.equal(parseSpecimenEnvelope(specimenEnvelopeJSON(raw,{name:'<Bloom>'})).name,'<Bloom>');
});
test('rejects oversized or malformed files and unknown/invalid embedded traits',()=>{
 for(const invalid of ['', ' '.repeat(20_000), '[]','{}'])assert.throws(()=>parseSpecimenEnvelope(invalid));
 const good=JSON.parse(specimenEnvelopeJSON(DEFAULT));
 for(const mutate of [d=>d.version=2,d=>d.design.headPiece='unknown',d=>d.design.rig.spine=Array(40).fill({}),d=>d.design.pal=99]) {
  const bad=structuredClone(good);mutate(bad);
  assert.throws(()=>parseSpecimenEnvelope(JSON.stringify(bad)));
 }
});
