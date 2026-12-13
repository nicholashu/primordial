import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newStepState,stepFeet,worldToCreature} from '../dist/feet.mjs';
const make=n=>Array.from({length:n},(_,i)=>({id:'foot-'+i,foot:[i%2?.27:-.27,0,-.40+.31*Math.floor(i/2)],reach:.8}));
for(const n of [2,4,6])test(n+' feet stay fixed while planted and walk without dragging feet on the ground',()=>{
 const state=newStepState(),anchors=make(n);let prev,sawLift=false,sawStep=false;
 for(let i=0;i<270;i++){
  const root={x:0,z:i*.016,face:0,scale:1};
  const feet=stepFeet(state,anchors,root,1/60);
  assert.ok([...feet.values()].filter(f=>f.planted).length>=Math.ceil(n/2));
  for(const [id,f] of feet){
   const old=prev?.get(id);
   if(f.planted&&old?.planted)assert.deepEqual(f.point,old.point);
   assert.ok(f.point[1]>=0);
   if(f.point[1]>.04)sawLift=true;
   if(old?.planted&&!f.planted)sawStep=true;
   assert.ok(worldToCreature(f.point,root).every(Number.isFinite));
  }
  prev=feet;
 }
 assert.ok(sawLift&&sawStep);
});
test('coordinates round trip under yaw and a scene reset discards old footprint',()=>{
 const state=newStepState(),anchors=make(2);
 stepFeet(state,anchors,{x:0,z:0,face:0,scale:1},1/60);
 const p={x:5,z:6,face:1.55,scale:1};
 const f=stepFeet(state,anchors,p,1/60).get(anchors[0].id);
 assert.ok(f.planted);
 assert.ok(worldToCreature(f.point,p).every((v,i)=>Math.abs(v-anchors[0].foot[i])<1e-7));
});
test('a sharp pivot lifts and replants the rear feet instead of pinning them behind the body',()=>{
 const state=newStepState(),anchors=[
  {id:'front-left',foot:[-.43,0,.47],reach:.87},{id:'front-right',foot:[.43,0,.47],reach:.87},
  {id:'rear-left',foot:[-.44,0,-.53],reach:.85},{id:'rear-right',foot:[.44,0,-.53],reach:.85},
 ];
 const dt=1/60,seen=new Set();
 let root={x:0,z:0,face:0,scale:1},previous;
 for(let i=0;i<160;i++){
  const angle=Math.min(Math.PI,Math.max(0,(i-14)*dt*5.9));
  root={...root,face:angle};
  const feet=stepFeet(state,anchors,root,dt);
  assert([...feet.values()].some(f=>f.planted));
  for(const a of anchors){
   const f=feet.get(a.id),p=previous?.get(a.id),local=worldToCreature(f.point,root);
   if(f.point[1]>.04)seen.add(a.id);
   if(f.planted&&p?.planted)assert.deepEqual(f.point,p.point);
   assert(Math.hypot(local[0]-a.foot[0],local[2]-a.foot[2])<.80);
  }
  previous=feet;
 }
 assert(seen.has('rear-left')&&seen.has('rear-right'));
 for(const a of anchors)assert(previous.get(a.id).planted);
});
