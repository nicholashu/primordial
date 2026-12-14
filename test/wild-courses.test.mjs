import assert from 'node:assert/strict';
import test from 'node:test';
import {advanceJump,GROUNDED,startJump} from '../dist/jump.mjs';
import {clearGameData} from '../dist/game-data.mjs';
import {CAMPAIGN_KEY} from '../dist/campaign-save.mjs';
import {WILD_COURSES,wildStart,wildStep,readWildTimes,saveWildTime} from '../dist/wild-courses.mjs';

const forward={dx:0,dz:-1,speed:3.12,dt:1/60,lift:0,bearing:.3};
const [bloom,caps,tide]=WILD_COURSES;
test('missing a flower stops forward progress until steering into it, then grants a temporary boost',()=>{
 let s=wildStart();
 for(let i=0;i<100;i++)s=wildStep(bloom,s,forward);
 assert.ok(s.blocked&&s.passed===0);
 while(s.blocked&&s.time<3)s=wildStep(bloom,s,{...forward,dx:-1});
 const fast=wildStep(bloom,s,forward),normal=wildStep(bloom,{...s,boost:0},forward);
 assert.ok(s.passed===1&&fast.player.z<normal.player.z);
 for(let i=0;i<140;i++)s=wildStep(bloom,s,{...forward,dz:0});
 assert.equal(s.boost,0);
});

test('first mushroom launches the runner before the log, a missed cap needs a manual jump',()=>{
 let centered=wildStart(),aimed=wildStart();
 for(let i=0;i<120;i++){
  centered=wildStep(caps,centered,forward);
  if(!aimed.spring)aimed=wildStep(caps,aimed,{...forward,dx:i<28?-1:0});
 }
 assert.ok(aimed.spring&&centered.jumps.blocked);
 let jump={...startJump(GROUNDED),speed:4.16};
 for(let i=0;i<42;i++){
  jump=advanceJump(jump,forward.dt);
  aimed=wildStep(caps,aimed,{...forward,lift:jump.height});
 }
 assert.equal(aimed.jumps.cleared.length,1);
});

test('broad feet reduce current drift, jumping escapes the current',()=>{
 const heavy=wildStep(tide,wildStart(),forward);
 const floating=wildStep(tide,wildStart(),{...forward,bearing:1});
 assert.ok(Math.abs(heavy.player.x)>Math.abs(floating.player.x));
 assert.equal(wildStep(tide,wildStart(),{...forward,lift:.2}).player.x,0);
});

for(const course of WILD_COURSES){
 test(course.name+' is finishable with ordinary steering and jumps even after hitting obstacles',()=>{
  for(const dt of [1/60,.045]){
   let s=wildStart(),jump=GROUNDED;
   for(let i=0;i<60/dt&&!s.finished;i++){
    if(s.jumps.blocked)jump=startJump(jump);
    jump=advanceJump(jump,dt);
    const dx=s.blocked?Math.sign(course.goals[s.passed].x-s.player.x):0;
    s=wildStep(course,s,{...forward,dt,dx,lift:jump.height});
   }
   assert.ok(s.finished,JSON.stringify(s));
   assert.equal(wildStep(course,s,forward).time,s.time);
  }
 });
}

test('records only improve, survive a reload independently of the expedition, and clear on reset',()=>{
 const data=new Map([[CAMPAIGN_KEY,'existing expedition']]);
 const db={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const times=readWildTimes(db);
 saveWildTime(db,times,caps,27);saveWildTime(db,times,caps,20);saveWildTime(db,times,caps,24);
 assert.equal(readWildTimes(db)[caps.id],20);
 assert.equal(data.get(CAMPAIGN_KEY),'existing expedition');
 clearGameData(db);assert.deepEqual(readWildTimes(db),{});
});
