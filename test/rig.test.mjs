import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeRig,spineEnvelope,deformPoint,rigLegs} from '../dist/rig.mjs';

const torsos=JSON.parse(readFileSync(new URL('../dist/parts-torsos.json',import.meta.url),'utf8'));
const torso=torsos[3], env=spineEnvelope(torso);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} should equal ${b}`);
const manual={id:'hip',u:.55,side:-1,mirror:true,part:'legs-crab',length:1.2,angle:.4};

test('default recipe exactly preserves vertices and authored leg placement for all ten bodies',()=>{
 const rig=normalizeRig(null);
 assert.deepEqual(rig.spine.map(k=>k.u),[0,.25,.5,.75,1]);
 for(const mesh of torsos){
  const envelope=spineEnvelope(mesh);
  for(const p of mesh.vertices)assert.deepEqual(deformPoint(rig,envelope,p),p);
  for(const p of Object.values(mesh.sockets).flatMap(p=>Array.isArray(p[0])?p:[p])){
   assert.ok(envelope.minZ<=p[2]&&p[2]<=envelope.maxZ);
  }
  const legs=rigLegs(rig,envelope,mesh,'legs-plank');
  assert.deepEqual(legs.map(l=>l.hip),mesh.sockets.legs);
 }
});

test('bend moves center; radius expands points radially without changing the center',()=>{
 const rig=normalizeRig(null);
 rig.spine[2].dy=.30;rig.spine[2].radius=1.4;
 const c=env.center(.5);
 const [x,y,z]=c;
 const p=deformPoint(rig,env,[x+.10,y+.05,z]);
 near(p[0],x+.14); near(p[1],y+.37); near(p[2],z);
 const center=deformPoint(rig,env,c);
 near(center[0],x); near(center[1],y+.30); near(center[2],z);
});

test('move a knot longitudinally; inserting a knot preserves order and avoids folds',()=>{
 const rig=normalizeRig(null);
 rig.spine[2].u=.66;
 const mid=deformPoint(normalizeRig(rig),env,env.center(.5));
 near(mid[2],env.center(.66)[2]);
 rig.spine.push({id:'inserted',u:.48,dy:.1,radius:.9});
 const edited=normalizeRig(rig);
 assert.equal(edited.spine.length,6);
 assert.equal(edited.spine[2].id,'inserted');
 const z=Array.from({length:101},(_,i)=>deformPoint(edited,env,env.center(i/100))[2]);
 assert.ok(z.every((v,i)=>i===0||v>z[i-1]));
});

test('a mirrored leg shares length, angle and z; single side and no-leg recipes work',()=>{
 const pair=rigLegs({legs:[manual]},env,torso,'legs-plank');
 assert.equal(pair.length,2);
 assert.deepEqual(pair.map(x=>x.id),['hip:left','hip:right']);
 assert.equal(pair[0].length,1.2);
 assert.equal(pair[1].part,'legs-crab');
 assert.equal(pair[1].angle,.4);
 near(pair[0].hip[2],pair[1].hip[2]);
 near(pair[0].hip[1],pair[1].hip[1]);
 near((pair[0].hip[0]+pair[1].hip[0])/2,env.center(.55)[0]);
 const single=rigLegs({legs:[{...manual,mirror:false}]},env,torso,'legs-plank');
 assert.deepEqual(single,[pair[0]]);
 assert.deepEqual(rigLegs({legs:[]},env,torso,'legs-plank'),[]);
});

test('normalization bounds malformed data, gives independent unique IDs and avoids mutation',()=>{
 const raw={spine:[{id:'duplicate',u:2,dy:-5,radius:5},{id:'duplicate',u:2,dy:5,radius:-1}],legs:Array(10).fill({id:'duplicate',u:8,length:.1,angle:2,part:'<img>',mirror:1,side:42})};
 const original=JSON.stringify(raw);
 const a=normalizeRig(raw),b=normalizeRig(raw);
 assert.deepEqual(a,b);assert.equal(JSON.stringify(raw),original);
 assert.equal(a.legs.length,8);
 assert.equal(new Set(a.legs.map(l=>l.id)).size,8);
 assert.equal(new Set(a.spine.map(k=>k.id)).size,2);
 assert.ok(a.spine[0].u<a.spine[1].u);
 assert.equal(a.spine[0].dy,-.32);assert.equal(a.spine[0].radius,1.45);
 assert.deepEqual(a.legs[0],{id:'duplicate',u:1,side:1,mirror:false,part:'legs-plank',length:.65,angle:.8});
 const empty=spineEnvelope(null);
 assert.ok(empty.center(.7).every(Number.isFinite)&&empty.radius(.7)>0);
});

test('leg angle changes mirrored foot direction and actual rendered geometry',async()=>{
 const {indexPieces,creatureRig,assemble}=await import('../dist/assembly.mjs');
 const {specimen,DEFAULT}=await import('../dist/creator.mjs');
 const parts=indexPieces(torsos,JSON.parse(readFileSync(new URL('../dist/parts-appendages.json',import.meta.url),'utf8')));
 const design=angle=>specimen({...DEFAULT,rig:{legs:[{...manual,angle}]}});
 const a=design(-.6),b=design(.6),la=creatureRig(parts,a).legs,lb=creatureRig(parts,b).legs;
 assert.deepEqual(la.map(l=>l.hip),lb.map(l=>l.hip));
 assert.ok(la.every((l,i)=>Math.hypot(l.foot[0]-lb[i].foot[0],l.foot[2]-lb[i].foot[2])>.1));
 const emit=d=>{const out=[];assemble(parts,{design:d,palette:Array.from({length:4},()=>[.5,.5,.5]),emit:(...args)=>out.push(args)});return out;};
 assert.notDeepEqual(emit(a),emit(b));
});

test('Anatomy uses tabs to exit and adds legs immediately',()=>{
 const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
 assert.doesNotMatch(read('index.html'),/id="rig-close"/);
 assert.doesNotMatch(read('rig-ui.mjs'),/Tap torso|stagePointer|placement=/);
 assert.match(read('rig-ui.mjs'),/append\(nextLegMount/);
});

test('Anatomy edit actions are visible labelled icon buttons with pixel joint numbers',async()=>{
 const {readFileSync}=await import('node:fs');
 const read=p=>readFileSync(new URL('../dist/'+p,import.meta.url),'utf8');
 const panel=read('index.html').split('id="rig-panel"')[1].split('</section>')[0];
 assert.doesNotMatch(panel,/<details|More edits/);
 for(const id of ['rig-duplicate','rig-delete','rig-reset-one']){
  assert.match(panel,new RegExp('id="'+id+'"[^>]+><svg[^\n]+</svg><span>[^<]+</span>'));
 }
 assert.match(panel,/<output id="rig-selected" aria-live="polite"/);
 assert.match(panel,/id="rig-reset" type="button">Reset anatomy/);
 assert.match(read('arcade-controls.css'),/\.rig-handle,#console #rig-angle-value\{font:normal var\(--ui-type-body\)\/1 var\(--pixel\)/);
});

test('instant leg placement avoids existing attachments and respects the chosen mirroring',async()=>{
 const {nextLegMount}=await import('../dist/rig-ui.mjs');
 assert.equal(nextLegMount([]),.5);
 const legs=[{u:.25,side:-1,mirror:true},{u:.75,side:-1,mirror:true}];
 assert.equal(nextLegMount(legs),.5);
 legs.push({u:.5,side:1,mirror:false});
 assert.equal(nextLegMount(legs,{mirror:false}),.5);
 assert.notEqual(nextLegMount(legs,{mirror:true}),.5);
});

test('the Body feet picker applies the chosen part to custom legs without moving attachments',async()=>{
 const {applyRigLegPart}=await import('../dist/rig-ui.mjs');
 const {specimen,DEFAULT}=await import('../dist/creator.mjs');
 const d=specimen({...DEFAULT,rig:{legs:[{...manual,part:'legs-plank',length:1.12,angle:.35},{...manual,id:'front',u:.7,part:'legs-web'}]}});
 const next=applyRigLegPart(d,'legs-digger');
 assert.equal(next.legPiece,'legs-digger');
 assert.deepEqual(next.rig.legs,d.rig.legs.map(l=>({...l,part:'legs-digger'})));
 assert.equal(applyRigLegPart(specimen(DEFAULT),'legs-digger').rig.legs,null);
 assert.match(readFileSync(new URL('../dist/engine.mjs',import.meta.url),'utf8'),/key==='legPiece'\?applyRigLegPart\(design,id\)/);
});
