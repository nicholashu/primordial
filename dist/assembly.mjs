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
 ['head-wedge','legs-plank','tail-bud','back-none'],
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
 for(const id of [...Object.values(PART_IDS).flat(),'crest-lanterns','crest-sprouts','crest-antlers','crest-fins','crest-leaves','crest-none','crest-wobblet','legs-wobblet','tail-wobblet','eye-wobblet','eye-round','eye-slit','eye-sleepy'])if(!m.has(id))throw new Error('Missing creature part: '+id);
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
const mix3=(a,b,c)=>[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const xyzAt=(a,x,y,z)=>[a[0]+x,a[1]+y,a[2]+z];
// Seat each part on the actual torso mesh, then deform both together.
const backSeats=new WeakMap();
export function backSurface(torso,x,z){
 let top=-Infinity;
 for(const [i,j,k] of torso.faces){
  const [a,b,c]=[torso.vertices[i],torso.vertices[j],torso.vertices[k]];
  const ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-a[0],vz=c[2]-a[2],d=ux*vz-uz*vx;
  if(Math.abs(d)<1e-8)continue;
  const u=((x-a[0])*vz-(z-a[2])*vx)/d,v=(ux*(z-a[2])-uz*(x-a[0]))/d;
  if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)top=Math.max(top,a[1]+u*(b[1]-a[1])+v*(c[1]-a[1]));
 }
 return top;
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
const rand=(x,y,z)=>{const k=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return k-Math.floor(k);};
const presetSurface=[0xe1ad72,0xf9d58e,0x7b624d,0xcc7594,0xf2af59,0x271e35,0xffedbb,0x9b8eac].map(rgb);
const lilacCoat=[0xa581c9,0xa29589,0x706776,0xe7b963,0xf5a63e,0x26252b,0xffe6be,0xebc37b].map(rgb);
// Object-space broken edges keep pigment transitions attached to the moving creature.
const soft=(a,b,x)=>{const v=clamp((x-a)/(b-a),0,1);return v*v*(3-2*v);};
export function wobbletPigment(part,[x,y,z],grain){
 const grit=(grain-.5)*.072+.016*Math.sin(x*27+z*39);
 if(part==='torso-3')return 1-soft(.46,.72,y+.10*Math.abs(x)+grit);
 if(part==='head-wedge')return .91*(1-soft(-.235,-.035,y+grit+.056*Math.abs(x)));
 if(part==='legs-wobblet')return 1-soft(.178,.352,y+grit);
 if(part==='crest-wobblet')return soft(.23,.47,y-.52*z+grit);
 return 0;
}
// Yolk-gold rosettes climb the back into the near shoulder. Each has its own
// long axis and two-scale broken edge; low shoulders still read as purple.
const wobbletPatches=[
 [-.737,.67,.112,.35],[-.553,.24,.151,.39],[-.455,1.05,.137,.34],[-.297,.61,.135,.42],
 [-.095,.25,.143,.37],[.090,.84,.130,.32],[.224,1.05,.090,.24],
 [-.693,-.54,.102,.27],[-.503,-1.09,.118,.32],[-.334,-.30,.153,.40],[-.145,-.97,.147,.41],[.063,-.52,.138,.27],[.238,-1.16,.103,.26],
];
function wobbletMarkWeight([x,y,z]){
 if(y<.65)return 0;
 const azimuth=Math.atan2(x/.45,(y-.692)/.38);
 let cover=0;
 for(const [cz,ca,rz,ra] of wobbletPatches){
  const dz=(z-cz)/rz,da=(azimuth-ca)/ra;
  if(Math.abs(dz)>1.4||Math.abs(da)>1.5)continue;
  const skew=da+.32*dz;
  const rim=.96+.23*Math.sin(5.7*skew+3.8*dz+cz*16)+.15*Math.cos(11.3*skew-dz*5.2)+.080*Math.sin(22*skew+13*dz);
  cover=Math.max(cover,soft(-.24,.61,rim-skew*skew-dz*dz));
 }
 return cover;
}
export const wobbletMark=p=>wobbletMarkWeight(p)>.25;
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
 const [px,rawY,forward]=v,c=Math.cos(leg.angle),s=Math.sin(leg.angle);
 const z=forward*(leg.foreAft??1);
 const x=px+((leg.spread??0)-(leg.flank??0))*(1-rawY);
 const minY=leg.floor??0,y=clamp((rawY-minY)/Math.max(.1,1-minY),0,1.15);
 return [side*(x*c+z*s)*leg.length,y,(z*c-x*s)*leg.length];
}
export function creatureRig(pieces,design){
 if(rigCache.has(design))return rigCache.get(design);
 const torso=pieces.get('torso-'+design.form),env=envelopeFor(torso);
 const move=p=>deformPoint(design.rig,env,p);
 const legs=rigLegs(design.rig,env,torso,design.legPiece).map(l=>{
  const wobbletFeet=design.form===3&&l.part==='legs-plank';
  const part=pieces.get(wobbletFeet?'legs-wobblet':l.part)??pieces.get(design.legPiece),side=Math.sign(l.hip[0])||1;
  const stockWobblet=wobbletFeet&&design.rig.legs===null;
  const rear=l.hip[2]<env.center(.5)[2];
  const rootShift=stockWobblet?(rear?.101:.149):0;
  const leg={...l,spread:stockWobblet?.022:0,flank:rootShift,
   foreAft:stockWobblet&&rear?-.79:1};
  // Stock parts sit on the sides like the reference; shortening the horizontal
  // reach by the same amount keeps the actual footprint and obstacle balance.
  const hip=move([l.hip[0]+side*rootShift,l.hip[1]+(stockWobblet?(rear?.036:.111):0),l.hip[2]+(stockWobblet&&rear?-.053:0)]);
  const [x,,z]=legLocal(sole(part),leg,side);
  return {...leg,part,side,hip,floor:Math.min(...part.vertices.map(v=>v[1])),foot:[hip[0]+x,0,hip[2]+z],reach:hip[1]*l.length};
 });
 const legLift=legs.length?legs.reduce((x,l)=>x+(l.length-1),0)*.31/legs.length:0;
 const value={torso,env,legs,move,legLift};rigCache.set(design,value);return value;
}
// Counter-flex around two joints. Both influences vanish at the heel and hip.
export function wobbletLegFlex(y,breath,lift,travel){
 const weight=(mid,radius)=>{
  const t=clamp(1-Math.abs(y-mid)/radius,0,1);
  return t*t*(3-2*t);
 };
 const effort=clamp(breath*.6+.14*Math.max(0,lift)+.068*Math.abs(travel),0,.038);
 return effort*(weight(.64,.28)-.73*weight(.29,.22));
}
export function assemble(pieces,{design,palette,time=1,phase=0,power=0,emit,torsoOnly=false,activeFeet=null,mouth=0,tongue=0,tilt=0,nod=0,squint=0,perk=0,tail=0,wing=0,crest=0,breath=null,blinkPose=null,kneeFlex=0}){
 const torso=pieces.get('torso-'+design.form), s=torso.sockets;
 const coat=mixed(palette[1],palette[0],.40+design.pigment*.60);
 const concept=design.form===3;
 const lilac=concept&&design.pal===2;
 const colors=lilac?lilacCoat:design.pal===4?presetSurface:[coat,palette[1],palette[2],palette[3],mixed(palette[3],palette[1],.55),presetSurface[5],presetSurface[6],mixed(palette[2],palette[1],.40)];
 const bob=Math.abs(Math.sin(phase))*power*.051+(breath??(.013*Math.sin(time*2.6)));
 const rig=creatureRig(pieces,design);
 const stretch=torsoOnly?0:(design.stride-.59)*.31+bob+rig.legLift;
 const elevate=([x,y,z])=>[x,y+stretch,z];
 const shape=p=>elevate(rig.move(p));
 const m=(partOrId,place)=>{
  const part=typeof partOrId==='string'?pieces.get(partOrId):partOrId;
  if(!part)return;
  const verts=part.vertices.map((p,i)=>place(p,i));
  const painted=part.id.startsWith('torso-')||part.kind==='head'||part.kind==='legs';
  for(const [ia,ib,ic,material] of part.faces){
   const a=verts[ia],b=verts[ib],c=verts[ic];
   const lens=part.id==='eye-wobblet';
   const authored=concept&&(part.id==='torso-3'||part.id==='head-wedge'||part.id==='legs-wobblet'||part.id==='crest-wobblet'||part.id==='tail-wobblet');
   const U=part.vertices[ia],V=part.vertices[ib],W=part.vertices[ic];
   const pf=(A,B,C,u=U,v=V,w=W)=>{
    const p=mix3(A,B,C),[x,y,z]=p;
    const rest=mix3(u,v,w);
    const k=rand(...(authored?rest:[x,y,z]).map(v=>Math.round(v*25)));
    const field=Math.sin(z*11.2+y*4.9)+.71*Math.cos(x*13.8-z*5.7)+.43*Math.sin(y*19.1+z*6.4)+.38*(k-.5);
    let slot=material;
    const spot=authored&&part.id==='torso-3'&&design.marks==='Freckles'?wobbletMarkWeight(rest):0;
    if(authored&&part.id==='head-wedge'&&material===5&&mouth<.24)slot=1;
    if(painted&&material===7&&design.marks!=='Freckles')slot=0;
    if(painted&&material===0&&((design.marks==='Freckles'&&(authored?false:field>(part.kind==='head'?1.11:.98)-design.pigment*.34))||(design.marks==='Stripe'&&Math.abs(x)<.10&&y>.88)))slot=7;
    if(authored&&material===7&&part.id!=='torso-3'&&part.id!=='crest-wobblet')slot=0;
    const uv=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],vw=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
    const n=[uv[1]*vw[2]-uv[2]*vw[1],uv[2]*vw[0]-uv[0]*vw[2],uv[0]*vw[1]-uv[1]*vw[0]], len=Math.hypot(...n)||1;
    let l=painted&&slot!==5&&slot!==6?.96+Math.abs((-.28*n[0]+.69*n[1]+.41*n[2])/len)*.16+(k-.5)*.18:1;
    if(authored){
     // The reference is lit from above-left, not uniformly across both sides.
     const top=part.kind==='legs'?rest[1]:part.kind==='head'?soft(-.22,.37,rest[1]):soft(.32,1.12,rest[1]);
     // Face and crest lofts have inward winding; the torso loft has outward winding.
     const key=(-.40*n[0]+.84*n[1]+.34*n[2])/len;
     const sun=part.id==='torso-3'?key:-key;
     const grit=(k-.5)*.034+.019*Math.sin(rest[0]*41+rest[2]*37)*Math.sin(rest[1]*49-rest[2]*18)
      +.017*Math.cos(rest[0]*75+rest[1]*57+rest[2]*46)+.011*Math.sin(rest[0]*119-rest[2]*127+rest[1]*83);
     const occlusion=part.kind==='legs'?.13*soft(.55,1,rest[1]):
      part.kind==='head'?.11*(1-soft(.20,.56,rest[2]))*(1-top):
      part.id==='torso-3'?.14*(1-top)*soft(.19,.52,rest[2]) : 0;
     l=.73+top*.20+Math.max(-.35,sun)*.18+grit-occlusion;
     // The wedge is a cheek and brow, not two different bright and dark planes.
     // Lift the crown and keep the warmer shadow concentrated under the jaw.
     if(part.kind==='head'){
      // The small closed lip sits on the same paint as the cheek.
      // Keep cap normals from outlining a dark muzzle patch.
      const snout=soft(.33,.60,rest[2]);
      l=.70+top*.24+Math.max(-.23,key)*.075*(1-snout)+grit*.78-occlusion;
     }
     if(part.id==='crest-wobblet'){
      const tip=soft(.08,.34,rest[1]),bands=.055*Math.sin(rest[1]*87+rest[2]*41)+.027*Math.sin(rest[1]*151-rest[0]*61);
      l=.69+.23*tip+.16*Math.max(-.45,sun)+grit+bands;
     }
    }
    if(slot===2&&painted&&!authored)l*=.87;
    const base=slot===0&&design.pal===4?mixed(presetSurface[1],presetSurface[0],.65+design.pigment*.34):colors[slot];
    let paint=part.kind==='head'&&slot===7?mixed(base,colors[1],.34):base;
    if(lilac&&slot===0&&authored){
     paint=mixed(colors[0],colors[1],clamp((.62-design.pigment)*.43,0,.32));
     if(part.id==='tail-wobblet')paint=colors[0];
    }
    if(authored&&slot!==5&&part.id!=='tail-wobblet'){
     const shell=part.id==='crest-wobblet', low=wobbletPigment(part.id,rest,k);
     const skin=lilac?mixed(colors[0],rgb(0xcc98e2),clamp(.16+design.pigment*.23,0,1)):coat;
     const cream=shell?colors[4]:part.id==='legs-wobblet'?rgb(0xffeacb):rgb(0xf3deae);
     paint=mixed(skin,cream,low);
     if(spot){
      const ochre=mixed(rgb(0xccab82),rgb(0xeac78e),soft(-.75,.72,.72*Math.cos(rest[0]*32+rest[2]*21)+.45*Math.sin(rest[1]*53-rest[2]*18)));
      paint=mixed(paint,lilac?ochre:colors[7],spot*(.64+.14*k)*(1-low));
     }
     if(design.marks==='Stripe'&&part.id==='torso-3'&&slot===7)paint=mixed(paint,colors[7],.53*(1-low));
    }
    if(lens&&slot===7)paint=mixed(rgb(0x4d364a),rgb(0x98705b),soft(-.065,.035,rest[1]));
    if(lens&&slot===5)paint=mixed(rgb(0x251f2c),rgb(0x4a3442),.35*soft(-.04,.06,rest[1]));
    if(lens&&slot===6&&rest[2]>.105){paint=rgb(0xfff7e7);}
    else if(lens&&slot===6){
     const shade=clamp(.78+rest[1]*.96+.19*Math.max(0,(-n[1]-n[2]*.55)/len),.55,1.10);
     paint=paint.map(v=>v*shade);
    }
    emit(A,B,C,paint.map(v=>clamp(v*l,0,1)),false);
   };
   // Keep leg tessellation fixed as joints flex, so facets don't flicker in and out.
   const [u,v,w]=authored||part.kind==='legs'?[part.vertices[ia],part.vertices[ib],part.vertices[ic]]:[a,b,c];
   if((painted||authored&&part.kind==='crest')&&(material===0||material===7||authored&&material!==5)&&Math.max(Math.hypot(...u.map((x,i)=>x-v[i])),Math.hypot(...v.map((x,i)=>x-w[i])),Math.hypot(...w.map((x,i)=>x-u[i])))>(authored&&part.kind==='legs'?.105:authored&&part.id==='torso-3'?.085:authored&&part.kind==='head'?.088:authored&&part.kind==='crest'?.058:.255)){
    const ab=mixed(a,b,.5),bc=mixed(b,c,.5),ca=mixed(c,a,.5);
    const uv=mixed(U,V,.5),vw=mixed(V,W,.5),wu=mixed(W,U,.5);
    if(authored&&part.kind!=='tail'){
     const quilt=(A,B,C,U,V,W)=>{
      if(Math.max(Math.hypot(...U.map((x,i)=>x-V[i])),Math.hypot(...V.map((x,i)=>x-W[i])),Math.hypot(...W.map((x,i)=>x-U[i])))<(part.kind==='head'?.088:part.kind==='legs'?.105:part.kind==='crest'?.060:.085)){pf(A,B,C,U,V,W);return;}
      const ab=mixed(A,B,.5),bc=mixed(B,C,.5),ca=mixed(C,A,.5),uv=mixed(U,V,.5),vw=mixed(V,W,.5),wu=mixed(W,U,.5);
      quilt(A,ab,ca,U,uv,wu);quilt(ab,B,bc,uv,V,vw);quilt(ca,bc,C,wu,vw,W);quilt(ab,bc,ca,uv,vw,wu);
     };
     quilt(a,ab,ca,U,uv,wu);quilt(ab,b,bc,uv,V,vw);quilt(ca,bc,c,wu,vw,W);quilt(ab,bc,ca,uv,vw,wu);
    }else{pf(a,ab,ca,U,uv,wu);pf(ab,b,bc,uv,V,vw);pf(ca,bc,c,wu,vw,W);pf(ab,bc,ca,uv,vw,wu);}
   }else pf(a,b,c);
  }
 };
 m(torso,shape);
 if(torsoOnly)return;
 const head=pieces.get(design.headPiece), scale=design.head;
 const wedge=concept&&design.headPiece==='head-wedge';
 const headPitch=nod-(wedge?.104:0);
 const origin=shape(s.head), cs=Math.cos(tilt), sn=Math.sin(tilt), cp=Math.cos(headPitch), sp=Math.sin(headPitch);
 const headSpace=([x,y,z])=>{
  const py=y*cp-z*sp,pz=y*sp+z*cp;
  return add(origin,[(x*cs-py*sn)*scale,(x*sn+py*cs)*scale,pz*scale]);
 };
 m(head,(p,i)=>headSpace(head.jaw&&i>=head.jaw.start&&i<head.jaw.end&&(!wedge||mouth>.015)?jawPoint(p,head.jaw,mouth):p));
 if(wedge){
  // A narrow mouth seam, not a painted-open mouth. Fade it away as the actual jaw opens.
  const blend=clamp(1-mouth/.12,0,1);
  const seam=mixed(colors[0],rgb(0x59334f),.72*blend);
  const lips=[
   [-.112,.085,.660],[-.054,.066,.666],[.006,.062,.668],[.058,.069,.666],[.108,.091,.660],
  ];
  for(let i=0;i<lips.length-1;i++){
   const a=lips[i],b=lips[i+1],d=.009*blend;
   const A=headSpace(a),B=headSpace(b),C=headSpace([b[0],b[1]-d,b[2]+.001]),D=headSpace([a[0],a[1]-d,a[2]+.001]);
   emit(A,B,C,seam,false);emit(A,C,D,seam,false);
  }
 }
 const pink=[[.98,.52,.65],[.94,.42,.60],[.91,.32,.53],[.82,.25,.47]];
 tongueMesh(head,mouth,tongue).forEach((face,i)=>emit(...face.map(headSpace),pink[i],false));
 const blink=blinkPose===null&&(time%5.45>5.21&&time%5.45<5.33);
 const inset=concept&&design.headPiece==='head-wedge'&&design.eyes==='Round';
 const eyeId=design.eyes==='Slit'?'eye-slit':design.eyes==='Sleepy'||blink||squint>.68?'eye-sleepy':inset?'eye-wobblet':'eye-round';
 for(const eye of eyePlacements(head.sockets,design.eyes,head)){
  if(eye.stalk)m(eyeStalk(eye.stalk),headSpace);
  const socket=inset?{...eye,yaw:Math.sign(eye.at[0])*.32,pitch:-.071,at:[eye.at[0]*1.025,eye.at[1]-.027,eye.at[2]+.047]}:eye;
  m(eyeId,p=>headSpace(positionEye(p,socket,1-.62*(blinkPose??0))));
 }
 for(const side of [-1,1]){
  const a=head.sockets.antenna, sign=side;
  const sway=breath===null?Math.sin(time*2.9+side)*.023:0;
  const wiggle=crest*(side===1?.66:1), bounce=Math.abs(crest)*.46;
  const crestId=concept&&design.headPiece==='head-wedge'&&design.crest==='Lanterns'?'crest-wobblet':'crest-'+design.crest.toLowerCase();
  m(crestId,([x,y,z])=>headSpace([sign*(a[0]+x+wiggle*y),a[1]+(sign===1?.77:1)*y+(sway+perk+bounce)*y,a[2]+z+(sign===1?.18*y:0)]));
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
 const tailId=concept&&design.tailPiece==='tail-bud'?'tail-wobblet':design.tailPiece;
 m(tailId,([x,y,z])=>shape(xyzAt(s.tail,x*wagCos+z*wagSin,y,z*wagCos-x*wagSin)));
 const hipMid=(kneeFlex||concept)?rig.env.center(.5)[2]:0;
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
   const u=clamp((y-.23)/.67,0,1);
   const flex=l.part.id==='legs-wobblet'?wobbletLegFlex(y,kneeFlex,displacement[1],displacement[2]):kneeFlex*4*u*(1-u);
   return [H[0]+x+displacement[0]*a+kneeX*flex,H[1]*y+displacement[1]*a,H[2]+z+displacement[2]*a+kneeZ*flex];
  });
 }

}
