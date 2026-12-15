import {jawPoint,tongueMesh} from './mouth.mjs';
import {eyePlacements,positionEye,eyeStalk} from './eye-styles.mjs';
import {deformPoint,spineEnvelope,rigLegs} from './rig.mjs';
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
const validFaces=(q)=>q.faces.every(f=>Array.isArray(f)&&f.length===4&&f.every(Number.isInteger)&&f.slice(0,3).every(i=>i>=0&&i<q.vertices.length)&&f[3]>=0&&f[3]<=(q.kind==='head'?9:7));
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
 for(const id of PART_IDS.headPiece){
  const head=m.get(id),j=head.jaw;
  if(!['eye','antenna','mid'].every(k=>xyz(head.sockets?.[k])))throw new Error('Invalid head attachment points.');
  if(j!=null&&(!Number.isInteger(j.start)||!Number.isInteger(j.end)||j.start<0||j.end<=j.start||j.end>head.vertices.length||!Array.isArray(j.pivot)||j.pivot.length!==2||!j.pivot.every(Number.isFinite)||!Number.isFinite(j.max)||j.max<=0||j.max>.7))throw new Error('Invalid jaw articulation.');
 }
 return m;
}
export async function loadPieces(){
 const read=async n=>{
  const r=await fetch(new URL(n,import.meta.url));if(!r.ok)throw new Error('Could not load the creature parts library.');return r.json();
 };
 return indexPieces(...await Promise.all([read('./parts-torsos.json'),read('./parts-appendages.json')]));
}
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const xyzAt=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
// Seat each part on the actual torso mesh, then deform both together.
const backSeats=new WeakMap();
export function backSurface(mesh,x,z){
 let top=-Infinity;
 for(const [i,j,k] of mesh.faces){
  const [a,b,c]=[mesh.vertices[i],mesh.vertices[j],mesh.vertices[k]];
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],d=ux*vz-uz*vx;
  if(Math.abs(d)<1e-8)continue;
  const u=((x-a[0])*vz-(z-a[2])*vx)/d,v=(ux*(z-a[2])-uz*(x-a[0]))/d;
  if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)top=Math.max(top,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
 }
 return top;
}
const crestSeats=new WeakMap();
function crestRoots(head){
 if(!crestSeats.has(head)){
  const [offset,height,depth]=head.sockets.antenna;
  const roots=[-1,1].map(side=>{
   const top=backSurface(head,side*offset,depth);
   return {side,offset,height:(Number.isFinite(top)?top:height)-.042,depth};
  });
  crestSeats.set(head,roots);
 }
 return crestSeats.get(head);
}
export function seatedBack(torso,part){
 let seats=backSeats.get(torso);
 if(!seats)backSeats.set(torso,seats=new WeakMap());
 if(seats.has(part))return seats.get(part);
 const env=envelopeFor(torso),span=env.maxZ-env.minZ;
 const lo=env.minZ+.13*span,hi=env.maxZ-.14*span;
 const zValues=part.vertices.map(v=>v[2]),min=Math.min(...zValues),max=Math.max(...zValues);
 const scale=Math.min(1,(hi-lo)/Math.max(.001,max-min));
 const zBase=clamp(torso.sockets.back[2],lo-min*scale,hi-max*scale);
 const points=part.vertices.map(([x,y,z])=>{
  const zz=zBase+z*scale,probe=backSurface(torso,clamp(x,-.12,.12),zz),center=backSurface(torso,0,zz);
  const top=Number.isFinite(probe)?probe:Number.isFinite(center)?center:torso.sockets.back[1];
  return [x,top+y-.055,zz];
 });
 seats.set(part,points);return points;
}
const pupil=rgb(0x20172b),glint=rgb(0xfff5d7);
const foliage=[0x9bb643,0xdddf76,0x648e41,0x84a545,0xc4d663].map(rgb);
const lanternGold=rgb(0xffc951),beakGold=rgb(0xffb43d),blush=rgb(0xff9285),nose=rgb(0x522c42);
export function markingColour(design,[skin,,boots,accent]){
 return design.pal===4?accent:design.pal===2?rgb(0xf7ca72):mixed(boots,skin,.12);
}
function surfaceShade(a,b,c,kind){
 const edge=b.map((value,i)=>value-a[i]),side=c.map((value,i)=>value-a[i]);
 const nx=edge[1]*side[2]-edge[2]*side[1],ny=edge[2]*side[0]-edge[0]*side[2],nz=edge[0]*side[1]-edge[1]*side[0];
 const height=(a[1]+b[1]+c[1])/3;
 const centre=kind==='head'?.11:kind==='legs'?.5:kind==='torso'?.84:.03;
 const rise=clamp((height-centre)*(kind==='legs'?1:2.8),-1,1);
 const facing=nx*(a[0]+b[0]+c[0])/3+ny*(height-centre);
 const light=(facing<0?-1:1)*(.82*ny+.28*nz-.24*nx)/(Math.hypot(nx,ny,nz)||1);
 return .83+.16*rise+.18*light;
}
const envelopeCache=new WeakMap(),footCache=new WeakMap(),rigCache=new WeakMap();
function envelopeFor(torso){
 if(!envelopeCache.has(torso))envelopeCache.set(torso,spineEnvelope(torso));
 return envelopeCache.get(torso);
}
function sole(piece){
 if(!footCache.has(piece)){
  const y=Math.min(...piece.vertices.map(v=>v[1])),a=piece.vertices.filter(v=>v[1]<y+.058);
  footCache.set(piece,a.reduce((total,v)=>[total[0]+v[0]/a.length,0,total[2]+v[2]/a.length],[0,0,0]));
 }
 return footCache.get(piece);
}
function legLocal(v,leg,side){
 const [x,rawY,z]=v,c=Math.cos(leg.angle),s=Math.sin(leg.angle);
 const minY=leg.floor??0,y=clamp((rawY-minY)/Math.max(.1,1-minY),0,1.15);
 return [side*(x*c+z*s)*leg.length,y,(z*c-x*s)*leg.length];
}
export function creatureRig(pieces,design){
 if(rigCache.has(design))return rigCache.get(design);
 const torso=pieces.get('torso-'+design.form),env=envelopeFor(torso);
 const move=p=>deformPoint(design.rig,env,p);
 const legs=rigLegs(design.rig,env,torso,design.legPiece).map(l=>{
  const part=pieces.get(l.part)??pieces.get(design.legPiece),side=Math.sign(l.hip[0])||1;
  const hip=move(l.hip),[x,,z]=legLocal(sole(part),l,side);
  return {...l,part,side,hip,floor:Math.min(...part.vertices.map(v=>v[1])),foot:[hip[0]+x,0,hip[2]+z],reach:hip[1]*l.length};
 });
 const legLift=legs.length?legs.reduce((x,l)=>x+(l.length-1),0)*.31/legs.length:0;
 const value={torso,env,legs,move,legLift};rigCache.set(design,value);return value;
}
export function assemble(pieces,{design,palette,time=1,phase=0,power=0,emit,surface=null,torsoOnly=false,activeFeet=null,lean=0,mouth=0,tongue=0,tilt=0,nod=0,squint=0,perk=0,tail=0,wing=0,crest=0,breath=null,blinkPose=null,kneeFlex=0}){
 const torso=pieces.get('torso-'+design.form), s=torso.sockets;
 const [skin,belly,boots,accent]=palette;
 const coat=mixed(belly,skin,.55+design.pigment*.45);
 const spots=markingColour(design,palette);
 const colors=[coat,belly,boots,accent,mixed(accent,belly,.55),pupil,glint,spots,mixed(blush,coat,.19),nose];
 const pattern=design.marks==='Stripe'?3:design.marks==='Freckles'?2:1;
 const bob=Math.abs(Math.sin(phase))*power*.051+(breath??(.013*Math.sin(time*2.6)));
 const rig=creatureRig(pieces,design);
 const stretch=torsoOnly?0:(design.stride-.59)*.31+bob+rig.legLift;
 const elevate=([x,y,z])=>[x+lean*y,y+stretch-lean*x,z];
 const shape=p=>elevate(rig.move(p));
 const m=(partOrId,place,exposure=1)=>{
  const part=typeof partOrId==='string'?pieces.get(partOrId):partOrId;
  if(!part)return;
  const verts=part.vertices.map((p,i)=>place(p,i));
  const body=part===torso,leg=part.kind==='legs',eye=part.kind==='eye';
  const leaf=part.id==='crest-leaves'||(part.id==='back-wings'&&design.crest==='Leaves');
  const lamp=part.id==='crest-lanterns';
  const hidden=design.eyes==='Cyclops'&&part.pairedSockets;
  for(const [ia,ib,ic,material] of part.faces){
   if(hidden&&ia>=hidden[0]&&ia<hidden[1])continue;
   const a=verts[ia],b=verts[ib],c=verts[ic];
   const u=part.vertices[ia],v=part.vertices[ib],w=part.vertices[ic];
   const y=(u[1]+v[1]+w[1])/3;
   const marked=body&&(material===0||material===7);
   let slot=material;
   if(marked){
    slot=0;
    if(!surface){
     const x=(u[0]+v[0]+w[0])/3,z=(u[2]+v[2]+w[2])/3;
     if(design.marks==='Freckles'&&y>.83&&Math.cos(z*16+y*5)+Math.sin(y*23+x*x*32)>1.08)slot=7;
     if(design.marks==='Stripe'&&Math.abs(x)<.12&&y>.86)slot=7;
    }
   }else if(leg&&(material===0||material===7))slot=Math.max(u[1],v[1],w[1])<=.35?2:0;
   else if((body&&material===2&&y<1.12)||(part.kind==='head'&&material===2&&y<.14))slot=1;
   else if(material===7&&design.marks!=='Freckles')slot=0;
   const ink=slot===5||slot===6||slot===8||slot===9;
   const shade=ink?1:surfaceShade(u,v,w,body?'torso':part.kind)*exposure+(lamp?.08:0);
   let base=colors[slot];
   if(eye&&slot===1)base=glint;
   if(lamp&&slot===4)base=lanternGold;
   if(part.id==='head-crane'&&slot===4)base=beakGold;
   if(leg&&slot===2&&design.pal===0)base=belly;
   if(leaf)base=foliage[slot]??foliage[0];
   const paint=base.map((value,i)=>clamp(value*shade+(i===2?(1-shade)*.16:0),0,1));
   if(surface)surface(u,v,w,ink?0:marked?pattern:1);
   emit(a,b,c,paint,false);
  }
 };
 m(torso,shape);
 if(torsoOnly)return;
 const head=pieces.get(design.headPiece), scale=design.head;
 const origin=shape(s.head), cs=Math.cos(tilt), sn=Math.sin(tilt), cp=Math.cos(nod), sp=Math.sin(nod);
 const headSpace=([x,y,z])=>{
  const py=y*cp-z*sp,pz=y*sp+z*cp;
  return add(origin,[(x*cs-py*sn)*scale,(x*sn+py*cs)*scale,pz*scale]);
 };
 m(head,(p,i)=>headSpace(head.jaw&&i>=head.jaw.start&&i<head.jaw.end?jawPoint(p,head.jaw,mouth):p));
 const pink=[[.98,.52,.65],[.94,.42,.60],[.91,.32,.53],[.82,.25,.47]];
 tongueMesh(head,mouth,tongue).forEach((face,i)=>{
  if(surface)surface(...face,0);
  emit(...face.map(headSpace),pink[i],false);
 });
 const blink=blinkPose===null&&(time%5.45>5.21&&time%5.45<5.33);
 const eyeId=design.eyes==='Slit'?'eye-slit':design.eyes==='Sleepy'||blink||squint>.68?'eye-sleepy':'eye-round';
 for(const eye of eyePlacements(head.sockets,design.eyes,head)){
  if(eye.stalk)m(eyeStalk(eye.stalk),headSpace);
  m(eyeId,p=>headSpace(positionEye(p,eye,1-.62*(blinkPose??0))));
 }
 for(const root of crestRoots(head)){
  const {side,offset,height,depth}=root;
  const sway=breath===null?Math.sin(time*2.9+side)*.023:0;
  const wiggle=crest*(side===1?.66:1), bounce=Math.abs(crest)*.46;
  m('crest-'+design.crest.toLowerCase(),([x,y,z])=>headSpace([
   side*(offset+x+wiggle*y),
   height+y*((side===1?.94:1)+sway+perk+bounce),
   depth+z+side*.055*y
  ]));
 }
 const back=pieces.get(design.backPiece);
 if(back?.vertices.length){
  const seated=seatedBack(torso,back);
  m(back,([x,y],i)=>{
   const [sx,sy,sz]=seated[i],root=Math.sign(x)*.12;
   const angle=design.backPiece==='back-wings'?Math.sign(x)*wing*clamp((Math.abs(x)-.12)/.22,0,1):0;
   const c=Math.cos(angle),sn=Math.sin(angle);
   return shape([root+(sx-root)*c-y*sn,sy+(sx-root)*sn+y*(c-1),sz]);
  });
 }
 const wag=tail;
 const wagSin=Math.sin(wag),wagCos=Math.cos(wag);
 m(design.tailPiece,([x,y,z])=>shape(xyzAt(s.tail,x*wagCos+z*wagSin,y,z*wagCos-x*wagSin)));
 const hipMid=kneeFlex?rig.env.center(.5)[2]:0;
 for(const [i,l] of rig.legs.entries()){
  const H=elevate(l.hip),actual=activeFeet?.get(l.id);
  const cycle=Math.sin(phase+i*Math.PI+(l.side>0?Math.PI:0));
  const step=cycle*power*(.20+design.stride*.16), rise=Math.max(0,cycle)*power*.16;
  const displacement=actual?[actual[0]-l.foot[0],actual[1],actual[2]-l.foot[2]]:[0,rise,step];
  // A contact that reaches past the authored leg should never turn into a rubber limb.
  const offset=Math.hypot(displacement[0],displacement[2]),limit=clamp(l.reach*.63,.24,.43);
  if(offset>limit){displacement[0]*=limit/offset;displacement[2]*=limit/offset;}
  // Bend the middle of the modeled shin, not the authored contact or hip.
  const forward=l.hip[2]<hipMid?-1:1,kneeX=l.side*Math.sin(l.angle)*forward,kneeZ=Math.cos(l.angle)*forward;
  m(l.part,v=>{
   const [x,y,z]=legLocal(v,l,l.side),a=1-y;
   const u=clamp((y-.23)/.67,0,1),flex=kneeFlex*4*u*(1-u);
   return [H[0]+x+(displacement[0]-lean*l.hip[1])*a+kneeX*flex,H[1]*y+displacement[1]*a,H[2]+z+displacement[2]*a+kneeZ*flex];
  },l.side>0?.76:1);
 }

}
