import test from 'node:test';
import assert from 'node:assert/strict';
import {GROUNDED,startJump,advanceJump,jumpRoom} from '../dist/jump.mjs';
import {COURSE} from '../dist/burrow.mjs';

test('jump rises, falls, lands once, and cannot be triggered midway',()=>{
 let state=startJump(GROUNDED),peak=0,landed=0;
 for(let i=0;i<55;i++){
  if(state.airborne)assert.equal(startJump(state),state);
  state=advanceJump(state,1/60);
  peak=Math.max(peak,state.height);landed+=+state.landed;
 }
 assert(peak>.49&&peak<.53);
 assert.equal(landed,1);assert.equal(state,GROUNDED);
 assert(startJump(state).airborne);
});
test('no jumps while crouched, sinking, or under a roof; entering the roof lands immediately',()=>{
 for(const blocked of [{room:false},{crouched:true},{sink:.25}])assert.equal(startJump(GROUNDED,blocked),GROUNDED);
 const under={x:COURSE.tunnelX,z:0};
 assert.equal(jumpRoom(under,{burrow:true,stage:0}),false);
 assert.equal(jumpRoom(under,{burrow:true,stage:2}),false);
 assert.equal(jumpRoom({x:COURSE.tunnelX,z:COURSE.near+.12},{burrow:true,stage:0}),false);
 assert.equal(jumpRoom({x:COURSE.tunnelX,z:3},{burrow:true,stage:0}),true);
 assert.equal(jumpRoom(under,{burrow:true,stage:1}),true);
 assert.equal(jumpRoom(under),true);
 assert.deepEqual(advanceJump(startJump(GROUNDED),.04,{room:false}),{...GROUNDED,landed:true});
});

test('Space variants and J are accepted, and blocked jumps say why',async()=>{
 const {isJumpKey,jumpBlockReason}=await import('../dist/jump.mjs');
 for(const event of [{code:'Space'},{key:' '},{key:'Spacebar'},{code:'KeyJ'},{key:'J'}])assert.equal(isJumpKey(event),true);
 assert.equal(isJumpKey({key:'x'}),false);
 assert.match(jumpBlockReason({room:false}),/ceiling/);
 assert.match(jumpBlockReason({sink:.25}),/deep/);
 assert.equal(jumpBlockReason({room:true,sink:.04}),'');
});

test('jump and crouch share a field action group without moving the steering pad',async()=>{
 const {readFileSync}=await import('node:fs'), read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
 const page=read('index.html');
 const group=page.match(/<div class="habitat-actions"[^>]*>([\s\S]*?)<\/div>/)?.[1];
 assert.match(group??'',/id="burrow-crouch"[\s\S]*id="habitat-jump"/);
 const steering=page.match(/<div class="touch"[^>]*>([\s\S]*?)<\/div>/)?.[1];
 assert.equal((steering?.match(/data-key="/g)??[]).length,4);
 assert.equal(steering.includes('habitat-jump'),false);
 assert.match(read('arcade-controls.css'),/#habitat-jump\{touch-action:none\}/);
});
