// A JSON recipe independent of the renderer and immutable mesh assets.
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const num=(v,d)=>Number.isFinite(v)?v:d;
const unit=v=>clamp(v,0,1);
const mix=(a,b,t)=>a+(b-a)*t;
const xyz=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const legPart=p=>typeof p==='string'&&/^legs-[a-z]+$/.test(p);
const normalized=new WeakSet(), envelopes=new WeakMap();
function unique(raw,base,used){
 const wanted=typeof raw==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(raw)?raw:base;
 let id=wanted;
 for(let i=2;used.has(id);i++)id=wanted.slice(0,44)+'-'+i;
 used.add(id);return id;
}
export function normalizeRig(raw){
 let source=Array.isArray(raw?.spine)?raw.spine.filter(k=>k&&typeof k==='object').slice(0,9):[];
 if(source.length<2)source=Array.from({length:5},()=>({}));
 const spineIds=new Set(),legIds=new Set();
 const spine=source.map((k,i)=>({
  id:unique(k.id,'spine-'+i,spineIds),u:unit(num(k.u,i/(source.length-1))),
  dy:clamp(num(k.dy,0),-.32,.45),radius:clamp(num(k.radius,1),.65,1.45)
 })).sort((a,b)=>a.u-b.u);
 const gap=.025;
 for(let i=0;i<spine.length;i++)spine[i].u=clamp(spine[i].u,i?spine[i-1].u+gap:0,1-(spine.length-1-i)*gap);
 const legs=Array.isArray(raw?.legs)?raw.legs.filter(k=>k&&typeof k==='object').slice(0,8).map((k,i)=>({
  id:unique(k.id,'leg-'+i,legIds),u:unit(num(k.u,.5)),side:k.side===-1?-1:1,mirror:k.mirror===true,
  part:legPart(k.part)?k.part:'legs-plank',length:clamp(num(k.length,1),.65,1.35),angle:clamp(num(k.angle,0),-.8,.8)
 })):null;
 const result={spine,legs};normalized.add(result);return result;
}
const asRig=raw=>raw&&normalized.has(raw)?raw:normalizeRig(raw);

export function spineEnvelope(torso){
 if(torso&&envelopes.has(torso))return envelopes.get(torso);
 const original=Array.isArray(torso?.vertices)?torso.vertices:[];
 const verts=original.filter(xyz);
 const sockets=Object.values(torso?.sockets??{}).flatMap(p=>xyz(p)?[p]:Array.isArray(p)?p.filter(xyz):[]);
 let minZ=Infinity,maxZ=-Infinity;
 for(const p of [...verts,...sockets]){minZ=Math.min(minZ,p[2]);maxZ=Math.max(maxZ,p[2]);}
 if(!Number.isFinite(minZ)){minZ=-.5;maxZ=.5;}
 if(maxZ-minZ<.0001){minZ-=.5;maxZ+=.5;}
 const edges=[],seen=new Set();
 for(const f of (Array.isArray(torso?.faces)?torso.faces:[])){
  if(!Array.isArray(f)||f.length<3)continue;
  for(let i=0;i<3;i++){
   const a=f[i],b=f[(i+1)%3],key=Math.min(a,b)+':'+Math.max(a,b);
   if(seen.has(key)||!xyz(original[a])||!xyz(original[b]))continue;
   seen.add(key);edges.push([original[a],original[b]]);
  }
 }
 // Intersect mesh edges with slices. Fall back to nearest visible geometry in gaps.
 const steps=32,sections=Array.from({length:steps+1},(_,i)=>{
  const z=mix(minZ,maxZ,i/steps),hits=[];
  for(const [a,b] of edges){
   if(z<Math.min(a[2],b[2])-1e-7||z>Math.max(a[2],b[2])+1e-7)continue;
   if(Math.abs(b[2]-a[2])<1e-7){hits.push(a,b);continue;}
   const f=unit((z-a[2])/(b[2]-a[2]));
   hits.push([mix(a[0],b[0],f),mix(a[1],b[1],f)]);
  }
  if(hits.length<2){
   let near=Infinity;
   for(const p of verts)near=Math.min(near,Math.abs(z-p[2]));
   for(const p of verts)if(Math.abs(z-p[2])-near<.035)hits.push(p);
  }
  if(!hits.length)return [0,.60,.35,.26];
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity;
  for(const [x,y] of hits){l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,y);t=Math.max(t,y);}
  return [(l+r)/2,(b+t)/2,Math.max(.055,(r-l)/2),Math.max(.035,(t-b)/2)];
 });
 function section(u){
  const t=unit(num(u,.5))*steps,i=Math.min(steps-1,Math.floor(t));
  return sections[i].map((v,k)=>mix(v,sections[i+1][k],t-i));
 }
 const env={minZ,maxZ,center(u){const [x,y]=section(u);return [x,y,mix(minZ,maxZ,unit(num(u,.5)))];},
  radius(u){return section(u)[2];},halfHeight(u){return section(u)[3];}};
 if(torso&&typeof torso==='object')envelopes.set(torso,env);
 return env;
}

export function deformPoint(raw,envelope,point){
 const {spine}=asRig(raw),n=spine.length-1;
 if(spine.every((k,i)=>k.dy===0&&k.radius===1&&k.u===i/n))return point.slice();
 const span=envelope.maxZ-envelope.minZ,u=unit((point[2]-envelope.minZ)/span),q=u*n;
 const i=Math.min(n-1,Math.floor(q)),t=q-i,ease=t*t*(3-2*t);
 const a=spine[i],b=spine[i+1];
 // Monotone longitudinal mapping prevents folds. Ease bend and radius at joints.
 const moved=mix(a.u,b.u,t),r=mix(a.radius,b.radius,ease),dy=mix(a.dy,b.dy,ease);
 const [x,y]=envelope.center(u);
 return [x+(point[0]-x)*r,y+(point[1]-y)*r+dy,point[2]+(moved-u)*span];
}

export function rigLegs(raw,envelope,torso,legPiece){
 const {legs}=asRig(raw);
 if(legs===null){
  const sockets=Array.isArray(torso?.sockets?.legs)?torso.sockets.legs:[];
  return sockets.filter(xyz).map((hip,i)=>({id:'socket-'+i,hip:hip.slice(),part:legPart(legPiece)?legPiece:'legs-plank',length:1,angle:0}));
 }
 return legs.flatMap(k=>{
  const [x,y,z]=envelope.center(k.u),r=envelope.radius(k.u);
  const h=envelope.halfHeight?.(k.u)??r*.65;
  return (k.mirror?[k.side,-k.side]:[k.side]).map(side=>({
   id:k.id+(side===-1?':left':':right'),hip:[x+side*r*.87,y-h*.63,z],part:k.part,length:k.length,angle:k.angle
  }));
 });
}
