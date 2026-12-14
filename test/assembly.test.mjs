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
 assert.equal(appendages.length,43);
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

test('Wobblet concept stays modular with ground-level hexagonal contacts and stable spots',async()=>{
 const {wobbletMark,creatureRig}=await import('../dist/assembly.mjs');
 const {WOBBLET_LOOK}=await import('../dist/creator.mjs');
 const d=specimen(WOBBLET_LOOK), model=creatureRig(pieces,d);
 assert.equal(model.legs.length,4);
 assert.ok(model.legs.every(l=>l.part.id==='legs-wobblet'&&l.foot[1]===0));
 const marked=render({marks:'Freckles'},0,0,true),plain=render({marks:'Plain'},0,0,true);
 assert.deepEqual(marked.map(t=>t.slice(0,3)),plain.map(t=>t.slice(0,3)));
 assert.ok(marked.filter((t,i)=>t[3][0]>t[3][2]&&plain[i][3][0]<plain[i][3][2]).length>=8);
 assert.equal(wobbletMark([.4,.3,-.3]),false);
 assert.equal(specimen({...d,backPiece:'back-spines'}).backPiece,'back-spines');
 assert.equal(specimen({...d,headPiece:'head-crane'}).headPiece,'head-crane');
});

test('stock Wobblet has a sculpted barrel and face with short legs, not subdivided flat limbs',()=>{
 const body=pieces.get('torso-3'),face=pieces.get('head-wedge'),feet=pieces.get('legs-wobblet');
 assert.ok(body.faces.length>=800 && face.faces.length>=750 && feet.faces.length>=80);
 assert.ok(Math.max(...body.sockets.legs.map(p=>p[1]))<.59);
 const floor=Math.min(...feet.vertices.map(p=>p[1]));
 const pad=feet.vertices.filter(p=>p[1]===floor);
 assert.equal(pad.length,6);
 assert.ok(Math.min(...pad.map(p=>p[0]))>=0,'The heel flares outward rather than standing vertically under the hip.');
 const crown=body.sockets.head[1]+Math.max(...face.vertices.map(p=>p[1]));
 assert.ok(crown>1.32&&crown<1.41,'The flattened wedge crown sits just above the barrel.');
 const depths=new Set(face.vertices.map(p=>p[2].toFixed(3)));
 assert.ok(depths.size>20);
});

test('Wobblet coat transitions are continuous in object space',async()=>{
 const {wobbletPigment}=await import('../dist/assembly.mjs');
 for(const [id,a,m,b] of [['torso-3',[0,.36,0],[0,.59,0],[0,.86,0]],['legs-wobblet',[0,.03,0],[0,.26,0],[0,.7,0]],['crest-wobblet',[0,.06,0],[0,.26,-.16],[0,.32,-.33]]]){
  const [lo,mid,hi]=[a,m,b].map(p=>wobbletPigment(id,p,.5));
  assert.ok(mid>Math.min(lo,hi)&&mid<Math.max(lo,hi), id);
 }
});

test('Wobblet keeps a broad chest with a narrower throat below the head',()=>{
 const body=pieces.get('torso-3');
 const halfWidth=(low,high)=>Math.max(...body.vertices.filter(([, ,z])=>z>=low&&z<=high).map(([x])=>Math.abs(x)));
 assert.ok(halfWidth(.12,.29)>.49);
 assert.ok(halfWidth(.47,.56)<halfWidth(.12,.29)*.59);
 assert.ok(body.sockets.head[2]>=.54&&body.sockets.head[2]<=.61);
 assert.ok(body.vertices.some(([,y,z])=>z>.61&&y>.95),'The neck still reaches into the head.');
});

test('Wobblet has a distinct knee and hock without moving the hip or sole',async()=>{
 const {wobbletLegFlex,creatureRig}=await import('../dist/assembly.mjs');
 const feet=pieces.get('legs-wobblet'),ring=y=>feet.vertices.filter(p=>p[1]===y);
 const centreZ=y=>ring(y).reduce((sum,p)=>sum+p[2],0)/ring(y).length;
 assert.ok(Math.abs(centreZ(.59)-centreZ(.314))<.02,'Shallow hock, not a zigzag.');
 assert.ok(centreZ(.095)>centreZ(.314)+.045);
 const rig=creatureRig(pieces,specimen(DEFAULT));
 assert.ok(rig.legs.filter(l=>l.hip[2]<0).every(l=>l.foot[2]<l.hip[2]));
 assert.ok(rig.legs.filter(l=>l.hip[2]>0).every(l=>l.foot[2]>l.hip[2]));
 assert.equal(wobbletLegFlex(0,.03,.2,.2),0);
 assert.equal(wobbletLegFlex(1,.03,.2,.2),0);
 assert.ok(wobbletLegFlex(.64,.03,.2,.2)>0);
 assert.ok(wobbletLegFlex(.29,.03,.2,.2)<0);
});

test('braced Wobblet feet attach at the flanks without widening ground contacts',async()=>{
 const {creatureRig}=await import('../dist/assembly.mjs');
 const rig=creatureRig(pieces,specimen(DEFAULT));
 for(const {hip,foot} of rig.legs){
  assert.ok(Math.abs(hip[0])>.30);
  assert.ok(hip[2]<0?hip[1]>.60:hip[1]>.64);
  assert.ok(Math.abs(foot[0])>.41&&Math.abs(foot[0])<.52);
  assert.equal(foot[1],0);
 }
});


test('Wobblet legs flare into cream feet and the separate tail lengthens',async()=>{
 const {wobbletPigment}=await import('../dist/assembly.mjs');
 const leg=pieces.get('legs-wobblet'),tail=pieces.get('tail-wobblet');
 const width=y=>{const ring=leg.vertices.filter(p=>p[1]===y).map(p=>p[0]);return Math.max(...ring)-Math.min(...ring);};
 assert.ok(width(1)<width(.028)*.55);
 assert.ok(wobbletPigment('legs-wobblet',[0,.21,0],.5)>.75);
 assert.ok(Math.min(...tail.vertices.map(p=>p[2]))<-.55);
});

test('Wobblet has an uphill back from rump to shoulder',()=>{
 const torso=pieces.get('torso-3');
 const crown=(lo,hi)=>Math.max(...torso.vertices.filter(([, ,z])=>z>=lo&&z<=hi).map(([,y])=>y));
 assert.ok(crown(.10,.28)-crown(-.67,-.57)>.25);
 assert.ok(crown(-.43,-.35)>crown(-.67,-.57)+.06);
});
