import assert from 'node:assert/strict';
import test from 'node:test';
import {LEAPFEN,PRACTICE_LEDGE,newJumpCourse,traverseJumps} from '../dist/jump-course.mjs';
import {GROUNDED,advanceJump,startJump} from '../dist/jump.mjs';
import {stepCreature} from '../dist/core.mjs';

test('walking into any route rail stops you at its face and earns nothing',()=>{
 for(const r of [PRACTICE_LEDGE,...LEAPFEN]){
  const first={x:r.x,z:r.z+.13,power:1},next={...first,z:r.z-.13};
  const {player,state}=traverseJumps(newJumpCourse(),first,next,0,[r]);
  assert(player.z>r.z);assert.equal(state.blocked,r.id);assert.deepEqual(state.cleared,[]);
 }
});

test('you must remain above a rail until you exit the far side',()=>{
 const r=LEAPFEN[1],p={x:0,z:r.z+.11,power:1};
 const front=traverseJumps(newJumpCourse(),p,{...p,z:r.z+.02},.4,[r],{track:true});
 assert.equal(front.state.crossing.id,r.id);assert.equal(front.state.cleared.length,0);
 const fall=traverseJumps(front.state,front.player,{...p,z:r.z-.02},.1,[r],{track:true});
 assert(fall.player.z>r.z);assert.equal(fall.state.blocked,r.id);
 const bypass=traverseJumps(newJumpCourse(),{x:1.3,z:r.z+.2},{x:1.3,z:r.z-.2},.45,[r]);
 assert.deepEqual(bypass.state.cleared,[]);
});

test('the real movement and jump arc can clear all three progressively higher rails',()=>{
 let p={x:0,z:2.26,face:Math.PI,power:0},course=newJumpCourse(),jump=GROUNDED;
 for(let i=0;i<460;i++){
  if(!jump.airborne&&course.blocked)jump=startJump(jump);
  const next=stepCreature(p,0,-1,1/60,1.92);
  const checked=traverseJumps(course,p,next,jump.height,LEAPFEN,{track:true});
  p=checked.player;course=checked.state;jump=advanceJump(jump,1/60);
 }
 assert.deepEqual(course.cleared,LEAPFEN.map(x=>x.id));
 assert(p.z<-2.4);
});
