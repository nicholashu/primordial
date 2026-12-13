import {clamp,mixed} from './core.mjs';
const trim = ids=>Object.freeze(ids.split(' '));
export const PART_IDS=Object.freeze({
 headPiece:trim('head-wedge head-frog head-crab head-crane head-axolotl head-pangolin head-gecko head-beetle head-tortoise head-meerkat'),
 legPiece:trim('legs-plank legs-web legs-stilt legs-crab legs-gecko legs-digger legs-pads legs-turtle'),
 tailPiece:trim('tail-none tail-bud tail-fin tail-stinger tail-gecko tail-armour'),
 backPiece:trim('back-none back-spines back-shell back-wings back-armour back-frill'),
});
const PRESETS=[
 ['head-frog','legs-web','tail-none','back-none'],
 ['head-meerkat','legs-pads','tail-gecko','back-none'],
 ['head-crab','legs-crab','tail-none','back-none'],
 ['head-wedge','legs-plank','tail-bud','back-spines'],
 ['head-tortoise','legs-turtle','tail-bud','back-none'],
 ['head-crane','legs-stilt','tail-fin','back-none'],
 ['head-axolotl','legs-web','tail-fin','back-none'],
 ['head-pangolin','legs-digger','tail-armour','back-none'],
 ['head-beetle','legs-crab','tail-none','back-none'],
 ['head-gecko','legs-gecko','tail-gecko','back-wings'],
];
export function partDefaults(form){
 const [headPiece,legPiece,tailPiece,backPiece]=PRESETS[form]??PRESETS[3];
 return {headPiece,legPiece,tailPiece,backPiece};
}
export function partRecipe(raw,form){
 const defaults=partDefaults(form);
 if(!raw.tailPiece&&typeof raw.tail==='string'){
  const legacy='tail-'+raw.tail.toLowerCase();
  if(PART_IDS.tailPiece.includes(legacy))defaults.tailPiece=legacy;
 }
 return Object.fromEntries(Object.entries(PART_IDS).map(([k,list])=>[k,list.includes(raw[k])?raw[k]:defaults[k]]));
}
const xyz=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const validFaces=(q)=>q.faces.every(f=>Array.isArray(f)&&f.length===4&&f.every(Number.isInteger)&&f.slice(0,3).every(i=>i>=0&&i<q.vertices.length)&&f[3]>=0&&f[3]<=7);
export function indexPieces(torsos,appendages){
 if(!Array.isArray(torsos)||torsos.length!==10||!Array.isArray(appendages))throw new Error('The creature parts library is incomplete.');
 const m=new Map();
 for(const q of [...torsos,...appendages]){
  if(!q||typeof q.id!=='string'||typeof q.label!=='string'||!Array.isArray(q.vertices)||!q.vertices.every(xyz)||!Array.isArray(q.faces)||!validFaces(q)||m.has(q.id))throw new Error('Invalid creature mesh.');
  m.set(q.id,q);
 }
 for(let i=0;i<10;i++){
  const s=m.get('torso-'+i)?.sockets;
  if(!s||!['head','tail','back'].every(k=>xyz(s[k]))||!s.legs?.length||!s.legs.every(xyz))throw new Error('Invalid torso attachment points.');
 }
 for(const id of [...Object.values(PART_IDS).flat(),'crest-lanterns','crest-sprouts','crest-antlers','crest-fins','crest-leaves','crest-none','eye-round','eye-slit','eye-sleepy'])if(!m.has(id))throw new Error('Missing creature part: '+id);
 for(const id of PART_IDS.headPiece)if(!['eye','antenna','mid'].every(k=>xyz(m.get(id).sockets?.[k])))throw new Error('Invalid head attachment points.');
 return m;
}
export async function loadPieces(){
 const read=async n=>{
  const r=await fetch(new URL(n,import.meta.url));if(!r.ok)throw new Error('Could not load the creature parts library.');return r.json();
 };
 return indexPieces(...await Promise.all([read('./parts-torsos.json'),read('./parts-appendages.json')]));
}
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const mix3=(a,b,c)=>[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const xyzAt=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
const crowns=new WeakMap();
function backProfile(torso){
 if(crowns.has(torso))return crowns.get(torso);
 const out=Array.from({length:93},(_,i)=>{
  const z=(i-46)*.035;
  let h=-Infinity,d=Infinity;
  for(const p of torso.vertices){
   const near=Math.abs(p[2]-z)+Math.abs(p[0])*.30;
   if(near<d-.055){d=near;h=p[1];}
   else if(near<d+.055){d=Math.min(d,near);h=Math.max(h,p[1]);}
  }
  return h;
 });
 crowns.set(torso,out);return out;
}
const rand=(x,y,z)=>{const k=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return k-Math.floor(k);};
const presetSurface=[0xe1ad72,0xf9d58e,0x7b624d,0xcc7594,0xf2af59,0x271e35,0xffedbb,0x9b8eac].map(rgb);
export function assemble(pieces,{design,palette,time=1,phase=0,power=0,emit,torsoOnly=false}){
 const torso=pieces.get('torso-'+design.form), s=torso.sockets;
 const coat=mixed(palette[1],palette[0],.40+design.pigment*.60);
 const colors=design.pal===4?presetSurface:[coat,palette[1],palette[2],palette[3],mixed(palette[3],palette[1],.55),presetSurface[5],presetSurface[6],mixed(palette[2],palette[1],.40)];
 const bob=Math.abs(Math.sin(phase))*power*.051+.013*Math.sin(time*2.6);
 const stretch=torsoOnly?0:(design.stride-.59)*.31+bob;
 const elevate=([x,y,z])=>[x,y+stretch,z];
 const m=(partOrId,place)=>{
  const part=typeof partOrId==='string'?pieces.get(partOrId):partOrId;
  if(!part)return;
  const verts=part.vertices.map(place);
  const painted=part.id.startsWith('torso-')||part.kind==='head'||part.kind==='legs';
  for(const [ia,ib,ic,material] of part.faces){
   const a=verts[ia],b=verts[ib],c=verts[ic];
   const pf=(A,B,C)=>{
    const p=mix3(A,B,C),[x,y,z]=p;
    const k=rand(Math.round(x*22),Math.round(y*22),Math.round(z*22));
    const field=Math.sin(z*11.2+y*4.9)+.71*Math.cos(x*13.8-z*5.7)+.43*Math.sin(y*19.1+z*6.4)+.38*(k-.5);
    let slot=material;
    if(painted&&material===7&&design.marks!=='Freckles')slot=0;
    if(painted&&material===0&&((design.marks==='Freckles'&&field>.98-design.pigment*.34)||(design.marks==='Stripe'&&Math.abs(x)<.10&&y>.88)))slot=7;
    const uv=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],vw=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
    const n=[uv[1]*vw[2]-uv[2]*vw[1],uv[2]*vw[0]-uv[0]*vw[2],uv[0]*vw[1]-uv[1]*vw[0]], len=Math.hypot(...n)||1;
    let l=painted&&slot!==5&&slot!==6?.96+Math.abs((-.28*n[0]+.69*n[1]+.41*n[2])/len)*.16+(k-.5)*.18:1;
    if(slot===2&&painted)l*=.87;
    const base=slot===0&&design.pal===4?mixed(presetSurface[1],presetSurface[0],.65+design.pigment*.34):colors[slot];
    emit(A,B,C,base.map(v=>clamp(v*l,0,1)),false);
   };
   if(painted&&(material===0||material===7)&&Math.max(Math.hypot(...a.map((v,i)=>v-b[i])),Math.hypot(...b.map((v,i)=>v-c[i])),Math.hypot(...c.map((v,i)=>v-a[i])))>.255){
    const ab=mixed(a,b,.5),bc=mixed(b,c,.5),ca=mixed(c,a,.5);
    pf(a,ab,ca);pf(ab,b,bc);pf(ca,bc,c);pf(ab,bc,ca);
   }else pf(a,b,c);
  }
 };
 m(torso,elevate);
 if(torsoOnly)return;
 const head=pieces.get(design.headPiece), scale=design.head;
 const headSpace=p=>elevate(add(s.head,p.map(v=>v*scale)));
 m(head,headSpace);
 for(const side of design.eyes==='Cyclops'?[0]:[-1,1]){
  const eyeball=head.sockets.eye, mid=head.sockets.mid;
  const eye=side===0?mid:[side*eyeball[0],eyeball[1],eyeball[2]];
  const yaw=side*.91,co=Math.cos(yaw),si=Math.sin(yaw),blink=time%5.45>5.21&&time%5.45<5.33;
  const width=side===0?1.22:1;
  const id=design.eyes==='Slit'?'eye-slit':design.eyes==='Sleepy'||blink?'eye-sleepy':'eye-round';
  m(id,([x,y,z])=>headSpace(xyzAt(eye,(x*co+z*si)*width,y*width,(z*co-x*si)*width)));
 }
 for(const side of [-1,1]){
  const a=head.sockets.antenna, sign=side;
  const sway=Math.sin(time*2.9+side)*.023;
  m('crest-'+design.crest.toLowerCase(),([x,y,z])=>headSpace([sign*(a[0]+x),a[1]+(sign===1?.77:1)*y+sway*y,a[2]+z+(sign===1?.42*y:0)]));
 }
 const profile=backProfile(torso);
 const crown=z=>profile[clamp(Math.round(z/.035)+46,0,92)];
 const datum=crown(s.back[2]);
 m(design.backPiece,([x,y,z])=>elevate(xyzAt(s.back,x,y-.050+clamp(crown(s.back[2]+z)-datum,-.29,.16),z)));
 const wag=Math.sin(time*2.5)*.08*power;
 m(design.tailPiece,([x,y,z])=>elevate(xyzAt(s.tail,x+z*wag,y,z)));
 const long=design.legPiece==='legs-stilt', height=s.legs.map(v=>v[1]+stretch);
 for(const [i,hip] of s.legs.entries()){
  const side=Math.sign(hip[0])||1, cycle=Math.sin(phase+i*Math.PI+(hip[0]>0?Math.PI:0));
  const offset=cycle*power*(.20+design.stride*.16), rise=Math.max(0,cycle)*power*(long?.23:.16);
  m(design.legPiece,([x,y,z])=>[hip[0]+x*side,height[i]*y+rise*(1-y),hip[2]+z+offset*(1-y)]);
 }
}
