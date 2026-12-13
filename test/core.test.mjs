import {test} from 'node:test';
import assert from 'node:assert/strict';
import {limitToIsland,stepCreature,pickSeed,wrap} from '../dist/core.mjs';
const origin={x:0,z:0,face:0,power:0};
test('movement follows direction and length is consistent across diagonals',()=>{const a=stepCreature(origin,1,1,.1,2);assert.ok(Math.abs(Math.hypot(a.x,a.z)-.2)<1e-12);assert.ok(a.x>0&&a.z>0&&a.power>0)});
test('island bounds and near-origin points are preserved',()=>{assert.deepEqual(limitToIsland(1,2),[1,2]);assert.ok(Math.abs(Math.hypot(...limitToIsland(5,-8))-3.5)<1e-12);assert.deepEqual(limitToIsland(0,0),[0,0])});
test('collected or distant seeds cannot be collected',()=>{const s=[{x:0,z:0,found:true},{x:.2,z:.1,found:false}];assert.equal(pickSeed(s,0,0),1);assert.equal(pickSeed(s,2,2),-1)});
test('stopping decays animation and angle wraps across the seam',()=>{assert.equal(stepCreature({...origin,power:.7},0,0,.2,4).power,0);assert.ok(Math.abs(wrap(Math.PI*2+.15)-.15)<1e-12)});
test('screen-relative inputs at quarter-turn map into world axes',async()=>{
 const {cameraMove,turnYaw}=await import('../dist/core.mjs');
 const a=cameraMove(0,1,Math.PI/2),b=cameraMove(1,0,Math.PI/2);
 assert(a[0]<-.999&&Math.abs(a[1])<1e-12);
 assert(Math.abs(b[0])<1e-12&&b[1]<-.999);
 assert(Math.abs(turnYaw(0,Math.PI,1/60))<.10);
});
