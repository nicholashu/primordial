import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assemble,indexPieces,PART_IDS} from '../dist/assembly.mjs';
import {DEFAULT,specimen,readSpecimens} from '../dist/creator.mjs';
const load=f=>JSON.parse(readFileSync(new URL('../dist/'+f,import.meta.url)));
const torsos=load('parts-torsos.json'),appendages=load('parts-appendages.json'),pieces=indexPieces(torsos,appendages);
const palette=[[.7,.62,.48],[.9,.8,.62],[.42,.33,.5],[.85,.53,.6]];
function render(patch={}, phase=0,power=0,torsoOnly=false){
 const frames=[];assemble(pieces,{design:specimen({...DEFAULT,...patch}),palette,time:0,phase,power,torsoOnly,emit:(p,q,r,c)=>frames.push([p,q,r,c])});
 return frames;
}
test('ten independently authored torso entries with valid sockets and valid separate parts',()=>{
 assert.equal(torsos.length,10);
 assert.equal(appendages.length,41);
 assert.ok(new Set(torsos.map(t=>JSON.stringify(t.vertices))).size===10);
 assert.notEqual(torsos[3].sockets.legs.length,torsos[2].sockets.legs.length);
 assert.throws(()=>indexPieces(torsos.slice(1),appendages),/incomplete/);
});
test('swap a part without altering any torso materials or geometry',()=>{
 const init=render(), swapped=render({headPiece:'head-crane'});
 const only=render({},0,0,true);
 assert.notDeepEqual(init,swapped);
 assert.deepEqual(init.slice(0,only.length),only);
 assert.deepEqual(swapped.slice(0,only.length),only);
 const recipe=specimen({...DEFAULT,headPiece:'head-crab',legPiece:'legs-stilt',backPiece:'back-frill',tailPiece:'tail-fin'});
 assert.deepEqual(specimen({...recipe,form:8}),{...recipe,form:8});
});
test('every torso animates with every leg piece and every head can mix with Wobblet',()=>{
 for(let form=0;form<10;form++)for(const legPiece of PART_IDS.legPiece){
  const a=render({form,legPiece},.82,.9);
  assert.ok(a.length>350);
  assert.ok(a.every(tri=>tri.every(vec=>vec.length===3&&vec.every(Number.isFinite))));
  assert.notDeepEqual(a,render({form,legPiece},0,0));
 }
 for(const headPiece of PART_IDS.headPiece)assert.ok(render({headPiece}).length>350);
});
test('legacy saves fill missing part IDs without discarding the saved record',()=>{
 const storage={getItem:()=>JSON.stringify([{id:'old',design:{name:'My creature',form:2,tail:'Fin'}}])};
 const [entry]=readSpecimens(storage);
 assert.equal(entry.id,'old');assert.equal(entry.design.name,'My creature');
 assert.equal(entry.design.tailPiece,'tail-fin');assert.equal(entry.design.headPiece,'head-crab');
});

test('Wobblet concept stays modular with ground-level square contacts and stable spots',async()=>{
 const {wobbletMark,creatureRig}=await import('../dist/assembly.mjs');
 const {WOBBLET_LOOK}=await import('../dist/creator.mjs');
 const d=specimen(WOBBLET_LOOK), model=creatureRig(pieces,d);
 assert.equal(model.legs.length,4);
 assert.ok(model.legs.every(l=>l.part.id==='legs-plank'&&l.foot[1]===0));
 const marked=render({marks:'Freckles'},0,0,true),plain=render({marks:'Plain'},0,0,true);
 assert.deepEqual(marked.map(t=>t.slice(0,3)),plain.map(t=>t.slice(0,3)));
 assert.ok(marked.filter((t,i)=>t[3][0]>t[3][2]&&plain[i][3][0]<plain[i][3][2]).length>=8);
 assert.equal(wobbletMark([.4,.3,-.3]),false);
 assert.equal(specimen({...d,backPiece:'back-spines'}).backPiece,'back-spines');
 assert.equal(specimen({...d,headPiece:'head-crane'}).headPiece,'head-crane');
});

test('stock Wobblet has a sculpted barrel and face with short legs, not subdivided flat limbs',()=>{
 const body=pieces.get('torso-3'),face=pieces.get('head-wedge'),feet=pieces.get('legs-plank');
 assert.ok(body.faces.length>=800 && face.faces.length>=750 && feet.faces.length>=120);
 assert.ok(Math.max(...body.sockets.legs.map(p=>p[1]))<.70);
 const crown=body.sockets.head[1]+Math.max(...face.vertices.map(p=>p[1]));
 assert.ok(crown>1.32&&crown<1.41,'The flattened wedge crown sits just above the barrel.');
 const depths=new Set(face.vertices.map(p=>p[2].toFixed(3)));
 assert.ok(depths.size>20);
});
