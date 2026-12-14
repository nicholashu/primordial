import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {seedMouth,jawPoint,tongueMesh} from '../dist/mouth.mjs';
import {PART_IDS,indexPieces,assemble,seatedBack,backSurface} from '../dist/assembly.mjs';
import {specimen,DEFAULT} from '../dist/creator.mjs';

const load=name=>JSON.parse(readFileSync(new URL('../dist/'+name,import.meta.url)));
const catalog=indexPieces(load('parts-torsos.json'),load('parts-appendages.json'));

test('the seed chomp opens, closes, chews twice and stops; motion preferences are respected',()=>{
 assert.equal(seedMouth(Infinity,false),0);
 assert(seedMouth(.49,false)>.95);
 assert.equal(seedMouth(.98,false),0);
 assert(seedMouth(1.145,false)>.60);
 assert(seedMouth(1.435,false)>.32);
 assert.equal(seedMouth(1.57,false),0);
});

test('all ten heads have independent hinged lower geometry; opening preserves the rest of the creature',()=>{
 for(const id of PART_IDS.headPiece){
  const h=catalog.get(id),j=h.jaw;
  assert(j&&j.start<j.end,id);
  const lower=h.vertices.slice(j.start,j.end),tip=lower.reduce((a,b)=>a[2]>b[2]?a:b);
  const closed=jawPoint(tip,j,0),open=jawPoint(tip,j,1);
  assert(open[1]<closed[1]-.029,id);
  const hinge=[.04,...j.pivot];assert.deepEqual(jawPoint(hinge,j,1),hinge,id);
  assert(h.faces.some(f=>f[3]===5&&f.slice(0,3).every(v=>v>=j.start&&v<j.end)),id);
  const design=specimen({...DEFAULT,headPiece:id}),palette=[[.4,.3,.4],[.7,.6,.7],[.2,.1,.2],[.9,.5,.4]];
  const mesh=amount=>{const triangles=[];assemble(catalog,{design,palette,mouth:amount,emit:(a,b,c)=>triangles.push([...a,...b,...c])});return triangles;};
  const a=mesh(0),b=mesh(1);
  assert.equal(a.length,b.length,id);assert.notDeepEqual(a,b,id);
  assert.deepEqual(a.slice(-20),b.slice(-20),id);
  assert(b.every(t=>t.every(Number.isFinite)),id);
 }
});

test('each dorsal part seats below the actual torso surface on all ten body shapes',()=>{
 for(let form=0;form<10;form++){
  const torso=catalog.get('torso-'+form);
  for(const id of PART_IDS.backPiece.filter(id=>id!=='back-none')){
   const part=catalog.get(id),points=seatedBack(torso,part);
   assert.equal(points.length,part.vertices.length);
   const mounts=part.vertices.flatMap(([x,y],i)=>y<-.035?[i]:[]);
   assert(mounts.some(i=>{
    const [x,y,z]=points[i];return Math.abs(x)<.22&&backSurface(torso,x,z)>y+.035;
   }),form+' '+id);
   if(id==='back-spines')for(const i of [0,1,4,5,8,9]){
    const [x,y,z]=points[i];assert(backSurface(torso,x,z)>y+.035,form+' spine root '+i);
   }
  }
 }
});

test('tongue clears all ten jaws and disappears when closed',()=>{
 for(const id of PART_IDS.headPiece){
  const head=catalog.get(id),mesh=tongueMesh(head,.44,.70);
  assert.equal(mesh.length,4,id);
  assert(mesh.flat(2).every(Number.isFinite),id);
  assert(Math.max(...mesh.flat().map(v=>v[2]))>Math.max(...head.vertices.slice(head.jaw.start,head.jaw.end).map(v=>v[2])),id);
  assert.equal(tongueMesh(head,0,1).length,0,id);
 }
});

test('the crane retains its stable ID, with a long tapered beak and working hinge',()=>{
 const head=catalog.get('head-crane'),lower=head.vertices.slice(head.jaw.start,head.jaw.end);
 const tip=lower.reduce((a,b)=>a[2]>b[2]?a:b);
 const roots=lower.filter(v=>v[2]<.42), tips=lower.filter(v=>v[2]>.80);
 assert(tip[2]-head.jaw.pivot[1]>.47);
 assert(Math.max(...tips.map(v=>Math.abs(v[0])))<Math.max(...roots.map(v=>Math.abs(v[0])))*.25);
 assert(jawPoint(tip,head.jaw,1)[1]<tip[1]-.11);
});
