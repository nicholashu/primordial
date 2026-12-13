import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignFraming,trialFraming} from '../dist/camera-framing.mjs';
import {TRACK_END} from '../dist/gait.mjs';

const dot=(a,b)=>a.reduce((sum,v,i)=>sum+v*b[i],0);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const unit=v=>v.map(n=>n/Math.hypot(...v));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const project=({eye,target,focal},p,aspect)=>{
 const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 const q=sub(p,eye),depth=dot(q,forward);
 assert(depth>.20,'point in front of camera near plane');
 return [dot(q,right)*focal/aspect/depth,dot(q,up)*focal/depth];
};
const aspects=[.48,.8,1,1.8,2.5];
test('trial camera is pinned side-on and both route ends stay comfortably visible',()=>{
 for(const a of aspects){
  const pose=trialFraming(a);
  assert.equal(pose.eye[0],pose.target[0]);
  const pitch=Math.atan2(pose.eye[1]-pose.target[1],pose.eye[2]-pose.target[2]);
  assert(pitch>.18&&pitch<.40);
  for(const x of [-TRACK_END/2,TRACK_END/2]){
   for(const z of [-.32,0,.32]){
    const [sx,sy]=project(pose,[x,0,z],a);
    assert(Math.abs(sx)<.94,`track end clips horizontally at ${a}: ${sx}`);
    assert(sy>-.57&&sy<0,`track meets bottom HUD or outside ground zone: ${sy}`);
   }
  }
 }
});
test('trial camera preserves avatar clearance at start, middle and finish',()=>{
 for(const a of aspects)for(const x of [-TRACK_END/2,0,TRACK_END/2]){
  const pose=trialFraming(a);
  for(const y of [0,1,1.85]){
   const [sx,sy]=project(pose,[x,y,0],a);
   assert(Math.abs(sx)<.93 && Math.abs(sy)<.57);
  }
  const foot=project(pose,[x,0,0],a)[1],head=project(pose,[x,1.85,0],a)[1];
  assert(head-foot>=.25,`head and foot should not collapse into a distant silhouette at ${a}`);
 }
});
test('default campaign preserves v18 framing and follows while orbiting',()=>{
 const x=2.04,z=-1.66,yaw=.61,aspect=1.8;
 const pose=campaignFraming({x,z,yaw,aspect});
 assert.deepEqual(pose,{
  eye:[x*.92+Math.sin(yaw)*6.04,2.74,z*.92+Math.cos(yaw)*6.04],
  target:[x*.92-.38*Math.sin(yaw),1.16,z*.92-.38*Math.cos(yaw)],focal:2.20,
 });
 for(const a of aspects)for(const yaw of [0,1.6,3.2,4.8]){
  const p=campaignFraming({x,z,yaw,aspect:a,portrait:a<.8});
  for(const y of [0,1.95]){
   const [sx,sy]=project(p,[x,y,z],a);
   assert(Math.abs(sx)<.24&&Math.abs(sy)<.61);
  }
 }
});
test('inspect gets closer without crop; reset cleanly resets heading at the player',()=>{
 const args={x:-2.04,z:1.52,yaw:1.2,aspect:1.8};
 const follow=campaignFraming(args),inspect=campaignFraming({...args,view:'inspect'});
 const scale=pose=>project(pose,[args.x,1.90,args.z],args.aspect)[1]-project(pose,[args.x,0,args.z],args.aspect)[1];
 assert(scale(inspect)>scale(follow));
 assert(project(inspect,[args.x,1.9,args.z],args.aspect).every(v=>Math.abs(v)<1));
 assert.deepEqual(campaignFraming({...args,view:'reset'}),campaignFraming({...args,yaw:0}));
});
