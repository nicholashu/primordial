import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {makeReplayGhost} from '../dist/replay-ghost.mjs';
import {indexPieces} from '../dist/assembly.mjs';
import {DEFAULT,specimen} from '../dist/creator.mjs';
import {CROUCH_SCALE} from '../dist/burrow.mjs';
const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const baseline=Object.freeze({frames:Object.freeze([
 Object.freeze({at:0,x:-1.9,z:1.5,face:Math.PI-.125,sink:0}),
 Object.freeze({at:1,x:-1.9,z:.2,face:-Math.PI+.125,sink:.2,crouched:true}),
])});
function draw(ghost,clock=.5){
 const commands=[];
 const valid=x=>Array.isArray(x)?x.every(valid):typeof x==='boolean'||Number.isFinite(x);
 assert(ghost.draw(Object.fromEntries(['quad','disc','orb'].map(tag=>[tag,(...args)=>{
  assert(args.every(valid));commands.push([tag,args]);
 }])),clock,[2,3,7]));
 return commands;
}
test('recorded interpolation uses timing, shortest heading, sink, and crouch without mutating frames',()=>{
 const ghost=makeReplayGhost({baseline});
 const q=ghost.frameAt(.5);
 assert.equal(q.x,-1.9);assert(Math.abs(q.z-.85)<1e-9);
 assert(Math.abs(q.face-Math.PI)<1e-9);
 assert.equal(q.crouch,(1+CROUCH_SCALE)/2);
 assert.equal(q.sink,.1);assert.equal(ghost.frameAt(3).at,1);assert.equal(ghost.frameAt(-1).at,0);
 assert.deepEqual(baseline.frames.map(f=>f.at),[0,1]);
});
test('ghost draws actual parent outline geometry whose silhouette changes with parent anatomy',()=>{
 const a=makeReplayGhost({baseline,design:DEFAULT,pieces});
 const b=makeReplayGhost({baseline,design:specimen({...DEFAULT,form:5,size:1.20,headPiece:'head-crane',legPiece:'legs-stilt'}),pieces});
 assert(a.hasModel&&b.hasModel);
 const first=draw(a),second=draw(b);
 assert(first.filter(([k])=>k==='quad').length>20);
 assert(second.filter(([k])=>k==='quad').length>20);
 assert.notDeepEqual(first,second);
 assert.deepEqual(first,draw(a), 'render is deterministic when pausing/rewinding');
 assert.notDeepEqual(first,draw(a,.62),'a later replay time changes rendered geometry');
});
test('missing parts/design falls back to marker; invalid or unavailable tape is optional',()=>{
 for(const ghost of [makeReplayGhost({baseline}),makeReplayGhost({baseline,pieces:new Map(),design:DEFAULT})]){
  assert(!ghost.hasModel);
  assert.deepEqual(draw(ghost).map(([k])=>k),['disc','disc','disc','disc','disc','disc','orb']);
 }
 assert.equal(makeReplayGhost(),null);
 assert.equal(makeReplayGhost({baseline:{frames:[{at:0,x:Infinity,z:0,face:0,sink:0}]}}),null);
});
