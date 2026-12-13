import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBurrowScenery} from '../dist/burrow-art.mjs';
import {makeCustomLaneArt} from '../dist/custom-course-art.mjs';
import {COURSE} from '../dist/burrow.mjs';

const noop=()=>{};
const build=(stage,layout,t=0,found=false)=>{
 const backdrop=[],effects=[];
 let target=backdrop;
 const draw=Object.fromEntries(['tri','quad','stalk','disc','orb'].map(name=>[name,(...args)=>target.push([name,args])]));
 const scene=makeBurrowScenery(draw,stage,layout);
 scene.backdrop();target=effects;scene.effects(t,found);
 return {backdrop,effects};
};
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];

test('seed geometry, glow and pickup-cleared state use the custom destination',()=>{
 const layout={left:'mud',right:'crosswind',spawn:{x:0,z:3},seed:{x:.82,z:-2.92}};
 const {backdrop,effects}=build(0,layout,.2);
 const onSeed=([name,[x,,z]])=>x===layout.seed.x&&z===layout.seed.z&&(name==='disc'||name==='orb');
 assert.equal(backdrop.filter(onSeed).length,2);
 assert.equal(effects.filter(onSeed).length,3);
 assert.ok(backdrop.filter(onSeed).some(([name,args])=>name==='disc'&&args.at(-1)===11));
 const after=build(0,layout,.2,true);
 assert.equal(after.effects.filter(onSeed).length,0);
 assert.equal(after.backdrop.filter(onSeed).length,2);
});

test('all obstacle designs sit on the selected lane, with their own identifiable geometry',()=>{
 const points=(name,args)=>name==='tri'?args.slice(0,3):name==='quad'?args.slice(0,4):name==='stalk'?args.slice(0,2):[args.slice(0,3)];
 const routes=['tunnel','mud','ridge','reeds','crosswind','scree'];
 const fingerprints=new Set();
 const palette={tunnel:0x90dfe7,mud:0xebc18b,ridge:0xd5e7af,reeds:0xa8dbab,crosswind:0xa7a7f8,scree:0xf1a59d};
 for(const route of routes){
  const commands=[];
  const draw=Object.fromEntries(['tri','quad','stalk','disc','orb'].map(name=>[name,(...args)=>commands.push([name,args])]));
  makeCustomLaneArt(draw,{left:route,right:route},(fn,...args)=>fn(...args));
  const left=commands.filter(([name,args])=>points(name,args).every(p=>p[0]<0));
  const right=commands.filter(([name,args])=>points(name,args).every(p=>p[0]>0));
  assert.equal(left.length+right.length,commands.length,route);
  for(const [lane,center] of [[left,COURSE.tunnelX],[right,COURSE.mudX]]){
   const lamps=lane.filter(([name,args])=>name==='orb'&&JSON.stringify(args[6])===JSON.stringify(rgb(palette[route]))&&args[1]===.45);
   assert.equal(lamps.length,2,route);
   assert.equal((lamps[0][1][0]+lamps[1][1][0])/2,center);
   assert.ok(lane.some(([name,args])=>points(name,args).some(p=>p[2]<COURSE.near&&p[2]>COURSE.far)),route);
   for(const [name,args] of lane)assert.ok(points(name,args).every(p=>p.every(Number.isFinite)));
  }
  fingerprints.add(left.map(([tag])=>tag).join(','));
 }
 assert.equal(fingerprints.size,6,'each rule has distinct ornament or geometry');
});

test('invalid optional layouts fall back to deterministic campaign commands',()=>{
 const scenery=build(2,null,.7);
 assert.deepEqual(build(2,{left:'typo',right:'scree'},.7),scenery);
 assert.notDeepEqual(build(1,null,.7),scenery);
});
