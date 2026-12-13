import {assemble} from './assembly.mjs';
import {BODIES} from './bodies.mjs';
import {CROUCH_SCALE} from './burrow.mjs';
import {specimen} from './creator.mjs';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const mul=(v,k)=>v.map(n=>n*k),add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),len=v=>Math.hypot(...v),normalize=v=>mul(v,1/(len(v)||1));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,t)=>a+(b-a)*t;
const ice=[.58,.95,.99],mist=[.51,.78,.87],shadow=[.24,.47,.64];
const faint=[.4,.6,.75];
const palette=[mist,ice,shadow,faint];
const validFrame=f=>f&&f.at>=0&&['at','x','z','face','sink'].every(k=>Number.isFinite(f[k]));
function sample(frames,clock){
 const at=Number.isFinite(clock)?clock:0;
 let l=0,h=frames.length-1;
 while(h-l>1){const m=(l+h)>>1;if(frames[m].at<=at)l=m;else h=m;}
 const a=frames[l],b=frames[h],step=b.at-a.at,t=step>0?clamp((at-a.at)/step,0,1):0;
 return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),face:a.face+wrap(b.face-a.face)*t,
  sink:mix(a.sink,b.sink,t),crouch:mix(a.crouched?CROUCH_SCALE:1,b.crouched?CROUCH_SCALE:1,t),
  moving:at<b.at&&Math.hypot(a.x-b.x,a.z-b.z)>.008,at:mix(a.at,b.at,t)};
}
function assembleEdges(pieces,design,phase,power){
 const key=v=>v.map(n=>Math.round(n*10000)).join(',');
 const edge=new Map();let high=0;
 assemble(pieces,{design,palette,time:1,phase,power,emit(a,b,c){
  const n=normalize(cross(sub(b,a),sub(c,a)));
  if(len(n)<.5)return;
  for(const [p,q] of [[a,b],[b,c],[c,a]]){
   high=Math.max(high,p[1]);const k=key(p),j=key(q);
   if(k===j)continue;
   const id=k<j?k+'|'+j:j+'|'+k,old=edge.get(id);
   if(old){old.normals.push(n);continue;}
   edge.set(id,{a:p,b:q,normals:[n],length:len(sub(p,q))});
  }
 }});
 return {high,edges:[...edge.values()].filter(d=>d.length>=.046).sort((a,b)=>b.length-a.length)};
}

export function makeReplayGhost({pieces,design,baseline}={}){
 const input=Array.isArray(baseline?.frames)?baseline.frames:[];
 const frames=input.filter(validFrame).map(f=>({...f})).sort((a,b)=>a.at-b.at);
 if(!frames.length)return null;
 let rest=null,d=null;const walk=[];
 if(pieces&&design&&typeof design==='object'&&!Array.isArray(design))try{
  d=specimen(design);
  rest=assembleEdges(pieces,d,0,0);
  if(!rest.edges.length)rest=null;
 }catch{rest=null;}
 const hasModel=rest!==null;
 function draw(tools,clock,cameraEye=[0,3,8]){
  if(!tools?.quad||!tools?.disc||!tools?.orb)return false;
  const {quad,disc,orb}=tools,f=sample(frames,clock);
  const eye=Array.isArray(cameraEye)&&cameraEye.length===3&&cameraEye.every(Number.isFinite)?cameraEye:[0,3,8];
  if(!hasModel){
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3;disc(f.x+Math.cos(a)*.27,.079,f.z+Math.sin(a)*.27,.039,.039,mist,6);
   }
   orb(f.x,.19,f.z,.056,.074,.056,ice,0,0,5,2);
   return true;
  }
  const view=BODIES[d.form].preview??1,size=d.size*view,height=d.height*view*f.crouch;
  const c=Math.cos(f.face),s=Math.sin(f.face),offset=f.sink*.64;
  const into=([x,y,z])=>[f.x+(x*c+z*s)*size,y*height-offset,f.z+(z*c-x*s)*size];
  // Cache four inexpensive animation poses for the ghost. The recording
  // determines movement and heading, never driving the main creature.
  const i=Math.floor(f.at*9)%4;
  if(f.moving&&!walk[i])try{walk[i]=assembleEdges(pieces,d,i*Math.PI/2,.70);}catch{walk[i]=rest;}
  const mesh=f.moving?walk[i]:rest;
  let budget=152;
  for(const {a,b,normals,length} of mesh.edges){
   const p=into(a),q=into(b),mid=mul(add(p,q),.5),toward=normalize(sub(eye,mid));
   if(p[1]<-.15&&q[1]<-.15)continue;
   const facing=normals.map(([x,y,z])=>dot([x*c+z*s,y*size/height,z*c-x*s],toward));
   const margin=Math.max(...facing),edge=margin>.004&&(normals.length===1?length>.108:Math.min(...facing)<-.004);
   if(!edge)continue;
   const tangent=normalize(sub(q,p)),side=mul(normalize(cross(tangent,toward)),.012);
   const lift=mul(toward,.007),u=add(p,lift),v=add(q,lift);
   quad(sub(u,side),add(u,side),add(v,side),sub(v,side),normals.length===1?mist:ice,false);
   if(!--budget)break;
  }
  // A small matching beacon stays legible when the blue outline coincides
  // exactly with the live creature or goes behind the terrain.
  const y=Math.min(2.18,Math.max(.68,mesh.high*height-offset+.17));
  orb(f.x,y,f.z,.046,.077,.046,ice,0,0,5,2);
  return true;
 }
 return {hasModel,frameAt:clock=>sample(frames,clock),draw};
}
