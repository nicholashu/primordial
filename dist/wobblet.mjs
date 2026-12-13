import {BODIES} from './bodies.mjs';
import {clamp,lerp,mixed} from './core.mjs';

const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const mid=(a,b)=>a.map((v,i)=>(v+b[i])/2);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const normal=(a,b,c)=>{const u=sub(b,a),v=sub(c,a);const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const d=Math.hypot(...n)||1;return n.map(x=>x/d);};
const average=(a,b,c)=>a.map((n,i)=>(n+b[i]+c[i])/3);
const noise=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n);};
// The sections are traced as flat planes: long barrel, raised throat, wedge head, and four plank feet.
// These are model-space points, not a billboard. All sides remain editable and render at every angle.
const PROFILE=[
 [-1.125,.69,.78,.046],[-.93,.65,.947,.20],[-.72,.575,1.083,.334],[-.40,.59,1.122,.394],
 [-.115,.616,1.061,.374],[.145,.65,1.022,.303],[.36,.739,1.136,.262],[.60,.932,1.277,.253],
 [.76,1.032,1.468,.303],[.94,1.075,1.509,.345],[1.10,1.083,1.451,.326],
 [1.26,1.079,1.356,.301],[1.405,1.115,1.253,.265],[1.411,1.136,1.211,.218],
];
const RIM=[[-.57,0],[-.90,.18],[-1,.48],[-.82,.79],[-.49,1],[.44,1],[.82,.81],[1,.49],[.92,.17],[.56,0]];
const FOOT=[[-.80,-1],[.80,-1],[1,-.78],[1,.78],[.79,1],[-.79,1],[-1,.78],[-1,-.78]];
const sideFaces=new Set([1,2,3,5,6,7]);
const dark=rgb(0x211a27),shine=rgb(0xfff6dc);
const tones={
 sand:rgb(0xd4a36b), high:rgb(0xf8ce86), under:rgb(0x65513d), side:rgb(0xa88a81),
 lilac:rgb(0x9088aa), shadow:rgb(0x645b79), coral:rgb(0xc9718d), rose:rgb(0xfa9ca0),
 gold:rgb(0xeb9c50),hot:rgb(0xffe3a0),
};
function surface(rows,positions,emit,sectionMaterial,closed=true){
 const rings=rows.map(positions),n=rings[0].length;
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  const k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k],paint=sectionMaterial(j,i);
  if((i+j)%2){emit(a,b,d,paint);emit(b,c,d,paint);}
  else{emit(a,b,c,paint);emit(a,c,d,paint);}
 }
 if(closed)for(const k of [0,rings.length-1]){
  const ring=rings[k],q=ring[0];for(let i=1;i<n-1;i++)emit(q,ring[i],ring[i+1],sectionMaterial(Math.max(0,k-1),0));
 }
}
export function drawReferenceWobblet({design,palette,time,step,power,emit,line,bead}){
 const shape=BODIES[design.form]??BODIES[3],classic=shape.style==='classic';
 const isDefault=design.pal===4, [hue,belly,shadow,accent]=palette;
 const sand=isDefault?tones.sand:hue, high=isDefault?tones.high:belly, under=isDefault?tones.under:mixed(shadow,hue,.18);
 const lilac=isDefault?tones.lilac:mixed(shadow,belly,.34), coral=isDefault?tones.coral:accent;
 const H=design.head, heightShift=(design.stride-.59)*.39, bob=Math.abs(step)*power*.058+Math.sin(time*2.2)*.012;
 const lift=heightShift+bob;
 const turn=([x,y,z])=>{
  const a=clamp((z-.10)/.66,0,1),j=Math.max(0,z-.99);
  const bulk=shape.B;
  return [x*lerp(shape.W,shape.H,a),
   y*lerp(bulk,shape.Y,a)+.73*(bulk-shape.Y)*a
    +Math.max(0,y-.68)*(shape.N-1)*a,
   z*shape.L+j*(shape.J-1)*.80+(classic?-.055*j:0)];
 };
 const head=([x,y,z])=>turn([x*H,1.23+(y-1.23)*H+lift,.83+(z-.83)*H]);
 const base=([x,y,z])=>turn([x,y+lift,z]);
 const paint=(n,p,kind)=>{
  if(Array.isArray(kind))return kind;
  const [x,y,z]=p;
  let c=mixed(sand,high,clamp(.30+Math.abs(n[1])*.34,0,1));
  const feet=kind==='leg', underside=kind==='under';
  if(!isDefault)c=mixed(belly,c,.47+design.pigment*.49);
  else c=mixed(high,c,.64+design.pigment*.35);
  if(underside) c=mixed(under,sand,.31);
  else if(kind==='side')c=mixed(c,isDefault?tones.side:shadow,.25);
  if(feet)c=mixed(c,isDefault?rgb(0xae8795):shadow,.18+clamp((.92-y)*.32,0,.33));
  const k=noise(Math.round(x*15),Math.round(y*15),Math.round(z*15));
  if(!underside&&design.marks!=='Plain'){
   // Patch shapes are sampled in model space, not a colour blend across a body-height axis.
   const rolls=Math.sin(9.7*z+3.9*y)+.72*Math.cos(13.4*x-7.4*z)+.45*Math.sin(18.3*y+2.1*z)+.20*Math.cos(32*x-18*y+23*z);
   const stripe=Math.abs(x)<.105&&y>.93;
   const freckles=rolls+(k-.5)*(classic?1.02:.85);
   if((design.marks==='Stripe'&&stripe)||(design.marks==='Freckles'&&freckles>.89-design.pigment*.4)){
    c=mixed(lilac,isDefault?tones.shadow:shadow,kind==='top'?.07:feet?.21:.12);
   }
  }
  const light=underside?.79:kind==='top'?1.11:kind==='side'?.93:feet?.985:1.02;
  return c.map(x=>clamp(x*(light+.24*(k-.5)),0,1));
 };
 const facet=(a,b,c,kind)=>{
  const n=normal(a,b,c);
  if(Array.isArray(kind)){emit(a,b,c,kind,false);return;}
  const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);
  for(const face of [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]]){
   emit(...face,paint(n,average(...face),kind),false);
  }
 };
 const trunk=PROFILE.map(([z,lo,hi,w])=>({z,lo,hi,w}));
 surface(trunk,(r,i)=>RIM.map(([u,v],j)=>{
  const a=[u*r.w,lerp(r.lo,r.hi,v),r.z-(i>=10?.043*(v-.45):0)];
  const b=i<7?base(a):i>7?head(a):base(a).map((q,k)=>lerp(q,head(a)[k],.5));
  return b;
 }),facet,(_i,j)=>j===0||j===8||j===9?'under':sideFaces.has(j)?'side':'top');
 const legList=shape.legs===2?['mid']:shape.legs===6?['front','rear','extra']:['front','rear'];
 for(const side of [-1,1])for(const at of legList){
  const rear=at==='rear',midLeg=at==='mid'||at==='extra',z=rear?-.66:at==='extra'?-.16:at==='mid'?-.15:.34;
  const t=step*((rear||at==='extra')?-side:side)*power,bend=t*.25,travel=Math.max(0,t)*(shape.style==='reeds'?.26:.20);
  const hipX=side*(rear?.261:.25),out=side*(midLeg?.52:rear?.46:.422)*shape.E;
  const heel=rear?-.22:midLeg?.03:.133;
  const tall=shape.style==='reeds',stub=shape.style==='web'||shape.style==='spade';
  const f=shape.F;
  const rows=[
   [hipX,(rear?.865:.892)+lift,z,.142,.182],
   [lerp(hipX,out,stub?.65:.44),(rear?.60:.632)+lift*.72+travel*.30,z+(rear?-.109:-.04)+bend*.38,(tall?.095:.141)*f,.148],
   [lerp(hipX,out,.76),.34+lift*.37+travel*.73,z+(rear?-.19:.016)+bend*.70,(tall?.061:.114)*f,.122],
   [out,.041+travel,z+heel+bend,.113*f,.145*f],
   [out,.031+travel,z+heel+bend,.110*f,.143*f],
  ];
  surface(rows,([x,y,z,w,d])=>FOOT.map(([u,v])=>turn([x+u*w,y,z+v*d])),facet,()=>'leg');
 }
 if(shape.style==='biped')for(const s of [-1,1]){
  const [a,b,c]=[[s*.21,.86,.42],[s*.35,.72,.56],[s*.40,.71,.69]].map(base);
  line(a,b,.061,.041,sand,5);line(b,c,.041,.025,high,5);
 }
 const petal=(locals,index,colour=coral)=>{
  const [a,b,c,d]=locals.map(base);
  emit(a,b,c,mixed(colour,high,index===0?.40:.21),false);emit(c,b,d,colour,false);
 };
 if(shape.style==='shell'){
  const rib=[[-.94,.91,.23],[-.71,1.15,.44],[-.43,1.25,.49],[-.19,1.16,.45],[.06,1.01,.31]];
  surface(rib,([z,y,w])=>Array.from({length:8},(_,i)=>{
   const a=(i+.5)*Math.PI/4;return base([Math.cos(a)*w,.84+Math.sin(a)*(y-.84),z]);
  }),facet,(_i,j)=>mixed(lilac,j<4?high:under,j%2?.17:.28));
 }else if(shape.style==='frill')for(const s of [-1,1]){
  petal([[s*.21,1.22,.69],[s*.59,1.46,.52],[s*.62,1.03,.49],[s*.33,1.02,.79]],0);
  petal([[s*.22,1.34,.70],[s*.67,1.38,.52],[s*.71,1.23,.45],[s*.63,1.05,.49]],1,lilac);
 }else if(shape.style==='armour'){
  for(let k=0;k<4;k++)for(const s of [-1,1]){
   const z=-.78+k*.21,x=s*.24,y=1.08+(k===1?.04:0);
   petal([[x-s*.14,y-.05,z-.10],[x+s*.05,y+.15,z-.075],[x+s*.17,y-.025,z+.08],[x-s*.09,y+.09,z+.11]],k,lilac);
  }
 }else if(shape.style==='sails')for(const s of [-1,1]){
  const w=.025*Math.sin(time*4+s);
  petal([[s*.19,1,.13],[s*.61,1.48+w,.01],[s*.80,1.59+w,-.46],[s*.31,1.17,-.70]],0);
  petal([[s*.27,.97,-.08],[s*.77,1.36+w,-.28],[s*.68,1.46+w,-.65],[s*.26,1.03,-.80]],1,lilac);
 }else if(shape.style==='reeds')for(const s of [-1,1]){
  petal([[s*.225,1.04,-.27],[s*.475,1.22,-.49],[s*.43,1.18,-.76],[s*.25,1.04,-.58]],1,lilac);
 }else if(shape.style==='spade'){
  petal([[-.21,1.14,1.19],[-.36,1.10,1.45],[.23,1.14,1.22],[.356,1.09,1.45]],1,high);
 }else if(shape.style==='web')for(const s of [-1,1]){
  petal([[s*.33,.50,-.47],[s*.56,.56,-.83],[s*.46,.45,-.90],[s*.31,.47,-.68]],1,lilac);
 }
 // The black eye is shallow, mounted on the side plane and faceted, rather than a separate face-sized eyeball.
 const blink=(time%5.45)>5.24&&(time%5.45)<5.35;
 const cyclops=design.eyes==='Cyclops',sleepy=design.eyes==='Sleepy',slit=design.eyes==='Slit';
 const eyeSides=cyclops?[0]:[-1,1];
 for(const s of eyeSides){
  const v=s===0?[0,1.36,1.24]:[s*.313,1.358,classic?1.021:.986];
  const eye=(d,h,depth)=>{
   if(s===0)return head([v[0]+d,v[1]+h,v[2]+depth]);
   return head([v[0]+s*(depth+.27*d-.32*h),v[1]+h,v[2]+d]);
  };
  const outline=[[-.106,-.027],[-.082,.076],[-.028,.112],[.053,.099],[.104,.038],[.105,-.048],[.059,-.103],[-.045,-.108]];
  const ey=(s===0?1.23:1)*(blink?.13:sleepy?.58:1),ex=slit?.41:1;
  const disc=(mult,depth,color,dx=0,dy=0)=>{
   const center=eye(dx,dy,depth+.015);
   for(let i=0;i<outline.length;i++){
    const [a,b]=outline[i],[c,d]=outline[(i+1)%outline.length];
    emit(center,eye(dx+a*ex*mult,dy+b*ey*mult,depth),eye(dx+c*ex*mult,dy+d*ey*mult,depth),color,false);
   }
  };
  disc(1.17,.007,mixed(sand,high,.49));disc(1.015,.025,dark);
  if(!blink){
   emit(eye(-.061,.045*ey,.046),eye(-.024,.083*ey,.049),eye(.027,.071*ey,.049),shine,false);
   emit(eye(-.061,.045*ey,.046),eye(.027,.071*ey,.049),eye(.011,.026*ey,.050),shine,false);
   emit(eye(.025,-.059*ey,.044),eye(.066,-.046*ey,.046),eye(.065,-.074*ey,.045),rgb(0x776783),false);
  }
 }
 // Thin mouth crease follows the jaw corners; it stays visible on profile and frontal views.
 for(const s of [-1,1]){
  const points=[[s*.268,1.144,1.17],[s*.267,1.150,1.29],[s*.194,1.153,1.409],[0,1.151,1.421]].map(head);
  for(let i=0;i<points.length-1;i++)line(points[i],points[i+1],.009,.008,rgb(0x3d2a29),5);
  const nostril=head([s*.139,1.253,1.332]);bead(nostril,[.018,.012,.014],mixed(under,sand,.35),5,3);
 }
 const lamp=design.crest==='Lanterns';
 if(lamp&&['classic','biped','reeds'].includes(shape.style)){
  for(const [z,rise,w] of [[-.85,.19,.20],[-.59,.39,.25],[-.28,.43,.25]]){
   const y=z<-.75?.956:1.094;
   const a=base([-.081,y-.030,z-w]),c=base([.101,y-.036,z+w*.67]);
   const peak=base([-.009,y+rise,z-w*.46]),ridge=base([.023,y+rise*.49,z+w*.08]);
   facet(a,peak,ridge,coral);facet(peak,c,ridge,mixed(coral,tones.rose,.45));facet(c,a,ridge,mixed(coral,under,.20));
  }
 }
 for(const s of [-1,1]){
  const sw=.018*Math.sin(time*2.7+s*.8),left=s===-1;
  if(lamp||design.crest==='Sprouts'||design.crest==='Antlers'){
   const a=head([s*.159,1.459,.855]),b=head([s*.228,1.66+sw,.785]),c=head([s*.294,left?1.913+sw:1.756+sw,left?.744:1.011]),d=head([s*.395,left?2.041+sw:1.842+sw,left?.658:1.129]);
   const amber=lamp?tones.gold:coral;
   line(a,b,.032,.026,amber,5);line(b,c,.026,.021,amber,5);line(c,d,.021,.023,amber,5);
   if(design.crest!=='Antlers'){
    const q=left?.087:.068;bead(d,[q,q*1.01,q*.86],lamp?tones.hot:coral,6,5);
   }else line(c,head([s*.220,1.94+sw,.574]),.025,.012,high,5);
  }else if(design.crest==='Fins'||design.crest==='Leaves'){
   const a=head([s*.173,1.448,.835]),b=head([s*.302,1.798+sw,.416]),c=head([s*.377,1.926+sw,-.094]),d=head([s*.236,1.594+sw,.435]);
   emit(a,b,d,coral,false);emit(b,c,d,mixed(coral,high,.40),false);
  }
 }
 if(design.tail!=='None'){
  const a=base([0,.748,-.942]),b=base([0,.717,-1.16]),c=base([0,.805,-1.34]);
  line(a,b,.145,.096,sand,5);
  if(shape.style==='armour'&&design.tail==='Bud'){
   bead(c,[.13,.105,.14],lilac,6,4);
  }else if(design.tail==='Fin'){
   for(const s of [-1,1])emit(b,base([s*.232,.825,-1.36]),c,coral,false);
  }else if(design.tail==='Stinger'){
   line(b,c,.079,.030,coral,5);bead(c,[.072,.066,.076],coral,6,4);
  }else line(b,c,.099,.057,mixed(sand,lilac,.32),5);
 }
}
