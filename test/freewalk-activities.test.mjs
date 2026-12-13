import test from 'node:test';
import assert from 'node:assert/strict';
import {FREEWALK_SPOTS,newFreewalkActivities,stepFreewalkActivities,drawFreewalkActivities} from '../dist/freewalk-activities.mjs';
import {stepCreature} from '../dist/core.mjs';

const spot = id=>FREEWALK_SPOTS.find(s=>s.id===id);
function play(id, extra={}, {ticks=12, seed=newFreewalkActivities(), dt=.125}={}) {
 const {x,z}=spot(id);
 const events=[]; let s=seed;
 for(let i=0;i<ticks;i++){
  s=stepFreewalkActivities(s,{x,z,dt,t:i*dt,...extra});
  if(s.justCompleted)events.push(s.justCompleted);
 }
 return {s, events};
}

test('spots and their activity footprints fit inside the walking radius', () => {
 assert.equal(FREEWALK_SPOTS.length,3);
 for(const {x,z,rx,rz} of FREEWALK_SPOTS) assert.ok(Math.hypot(x,z)+Math.max(rx,rz)<3.5);
 const state=newFreewalkActivities();
 assert.deepEqual(stepFreewalkActivities(state,{x:99,z:0,dt:1}),state);
 assert.equal(state.active,null);
});

test('pond asks for motion; broader feet discover it faster on the same motion', () => {
 assert.equal(play('pond').s.progress,0);
 const broad=play('pond',{power:1,traits:{bearing:.7}},{ticks:4});
 const small=play('pond',{power:1,traits:{bearing:.2}},{ticks:4});
 assert.equal(broad.s.completed.pond,true);
 assert.equal(small.s.completed.pond,undefined);
 assert.equal(play('pond',{power:1,traits:{bearing:.2}}).s.completed.pond,true);
 assert.deepEqual(broad.events,['pond']);
 // A typical traversal is enough, without scripting a stop in the pool.
 let walker={x:-2.17,z:-.7,power:0,face:0}, state=newFreewalkActivities();
 for(let i=0;i<70;i++){
  walker=stepCreature(walker,0,1,1/60,2.1);
  state=stepFreewalkActivities(state,{...walker,traits:{bearing:.7},dt:1/60,t:i/60});
 }
 assert.equal(state.completed.pond,true);
});

test('stones reward slowing down, while close-set low bodies can duck and finish sooner', () => {
 const compact=play('stones',{traits:{height:.9,width:1}},{ticks:1});
 assert.equal(compact.s.reaction,'duck');
 assert.ok(compact.s.progress>0);
 assert.equal(play('stones',{power:1}).s.progress,0);
 assert.equal(play('stones',{traits:{height:.9,width:1}},{ticks:6}).s.completed.stones,true);
 assert.equal(play('stones',{}, {ticks:6}).s.completed.stones,undefined);
 assert.equal(play('stones',{}, {ticks:14}).s.completed.stones,true);
});

test('perch is centred and still, but does not require a prescribed body', () => {
 const {x,z,rx}=spot('perch');
 const centred={traits:{balanced:true,feet:2}};
 assert.equal(play('perch',{...centred,power:.8}).s.progress,0);
 assert.equal(play('perch',{...centred,x:x+rx*.92,z}).s.progress,0);
 assert.equal(play('perch',centred,{ticks:6}).s.completed.perch,true);
 assert.equal(play('perch',{}, {ticks:6}).s.completed.perch,undefined);
 assert.equal(play('perch',{}, {ticks:14}).s.completed.perch,true);
});

test('reward is idempotent, preserved across spots, and safely restorable', () => {
 const {s,events}=play('pond',{power:1});
 assert.deepEqual(events,['pond']);
 assert.equal(s.justCompleted,null);
 const outside=stepFreewalkActivities(s,{x:0,z:0,dt:.15,t:4});
 assert.equal(outside.progress,0);
 assert.equal(outside.feedback,null);
 assert.deepEqual(outside.completed,{pond:true});
 const reopened=newFreewalkActivities(JSON.parse('{"pond":true,"stones":"true","__proto__":true}'));
 assert.deepEqual(reopened.completed,{pond:true});
 assert.deepEqual(play('pond',{power:1},{seed:reopened}).events,[]);
});

test('world geometry is finite and stable at the same time and state', () => {
 function draw(state,t) {
  const data=[];
  const tools=Object.fromEntries(['orb','quad','tri','disc'].map(key=>[key,(...args)=>data.push([key,...args])]));
  drawFreewalkActivities(state,t,tools);
  return data;
 }
 const state=newFreewalkActivities();
 const one=draw(state,4);
 assert.deepEqual(draw(state,4),one);
 assert.ok(one.length>=15 && one.length<=30);
 for(const value of one.flat(Infinity).filter(v=>typeof v==='number')) assert.ok(Number.isFinite(value));
 assert.equal(draw(newFreewalkActivities({stones:true}),4).length,one.length+1);
});
