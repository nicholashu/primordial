import {section} from './wild-courses.mjs';

// Distances increase down -Z. Every bend in the collision corridor gets a
// matching terrain row, including the narrow stretches between waypoints.
const TAU=2*Math.PI;
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const palette=(...values)=>values.map(rgb);
const themes={
 bloom:{
  lane:palette(0xb9af61,0xc4b566,0xb6ab59,0xc2b36b,0xb6ae65),
  bank:palette(0x98ad4b,0x889e44,0x799543,0xaabf52),
  rim:palette(0xc7d661,0xb8cf56,0xa6c55d),
  stone:palette(0x86776c,0x635767,0x9e8267,0x7c6961),
  basin:palette(0x488e90,0x558e87,0x42888d,0x41838b),
  distant:palette(0x788491,0x636b88,0x8a8794,0x697d88),
  debris:palette(0xf4d476,0xff9896,0xffdfbd),glint:rgb(0xb6f6d9)
 },
 caps:{
  lane:palette(0xbe7853,0xb9724c,0xc98152,0xd4975d,0xc48757),
  bank:palette(0x965552,0x9f5743,0xc45c3c,0xa55243),
  rim:palette(0xeb9a43,0xf1b850,0xe29a48),
  stone:palette(0x693e52,0x63364a,0x96545a,0xbb6550),
  basin:palette(0x392d50,0x422f51,0x44304d,0x4a3454),
  distant:palette(0x845367,0x704361,0x855969,0x944f5d),
  debris:palette(0xf7b950,0xd45138,0xffdb86),glint:rgb(0xc27d80)
 },
 tide:{
  lane:palette(0x28899b,0x2694a6,0x339baa,0x268399,0x288ba2),
  bank:palette(0x2ba9b3,0x38bfbe,0x36acbc,0x31acb6),
  rim:palette(0x73ded0,0x9beadc,0x5bd9db),
  stone:palette(0x424381,0x32316b,0x655698,0x505392),
  basin:palette(0x252a60,0x27265d,0x24366e,0x273065),
  distant:palette(0x342956,0x242354,0x3d3973,0x343562),
  debris:palette(0x9eebea,0xa2ebfe,0x74cfdd),glint:rgb(0x698bdb)
 }
};
const interpolate=(a,b,t)=>a+(b-a)*t;
const pick=(colors,rng)=>colors[Math.floor(rng()*colors.length)];

function drawTrail(course,{tri,quad},colors,rng){
 const {path,length,id}=course;
 const rows=[];
 function row([d,x,w]){
  const inset=.065+rng()*.052;
  const pathWidth=id==='tide'?.80:id==='caps'?.74:.65;
  const border=(pathWidth+rng()*.075)*w;
  const columns=[-w,-w+inset,-border,-.35*w,0,.35*w,border,w-inset,w];
  // Break up the tread without moving either of its physical edges.
  rows.push(columns.map((u,i)=>[x+u,0,-d+(d>-2&&d<length+2&&i>1&&i<6?(rng()-.5)*.23:0)]));
 }
 const points=[[-2,...path[0].slice(1)],...path,[length+2,...path.at(-1).slice(1)]];
 row(points[0]);
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],n=Math.ceil((b[0]-a[0])/.66);
  for(let j=1;j<=n;j++)row(a.map((v,k)=>interpolate(v,b[k],j/n)));
 }
 function bank(a,b){
  const lip=v=>[v[0],-.12,v[2]],base=v=>[v[0],-1.32,v[2]];
  quad(a,b,lip(b),lip(a),colors.bank[1]);
  quad(lip(a),lip(b),base(b),base(a),pick(colors.stone,rng));
 }
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i];
  for(let j=0;j<8;j++){
   const band=Math.min(j,7-j),ink=band===0?colors.rim:band===1?colors.bank:colors.lane;
   tri(a[j],a[j+1],b[j],pick(ink,rng),false);
   tri(a[j+1],b[j+1],b[j],pick(ink,rng),false);
  }
  bank(a[0],b[0]);bank(b[8],a[8]);
  for(const edge of [0,8]){
   const side=edge===0?-1:1,x=(a[edge][0]+b[edge][0])/2,z=(a[edge][2]+b[edge][2])/2;
   if(id==='tide'){
    // Bright points where the foam peels away from the lip.
    const v=[x+side*(.08+rng()*.21),-.04,z+.14];
    tri(a[edge],v,b[edge],pick(colors.rim,rng),false);
   }else{
    const lean=side*(rng()*.22+.04);
    for(let f=0;f<4;f++){
     const u=f*.06-.09,h=.055+rng()*.17;
     tri([x-.025,-.008,z+u],[x+lean+u,h,z+u*2],[x+.045,-.008,z+u+.044],pick(f===2?colors.rim:colors.bank,rng),false);
    }
   }
   const debris=pick(colors.debris,rng);
   for(let k=0;k<2;k++){
    const px=x-side*(.28+rng()*.74),pz=z+rng()*.2-.1;
    const w=id==='tide'?.14+rng()*.22:.035+rng()*.057;
    const dx=id==='tide'?0:rng()*.095-.047;
    tri([px-w,.007,pz],[px+w,.007,pz+dx],[px,.007,pz+dx+.033],debris,false);
   }
  }
 }
 for(let j=0;j<8;j++){
  bank(rows[0][j+1],rows[0][j]);bank(rows.at(-1)[j],rows.at(-1)[j+1]);
 }
}

// Irregular shelves, steep sides and a flat top to plant large silhouettes on.
function mesa({tri,quad},x,z,r,h,rock,top,rng,n=7){
 const spin=rng()*TAU;
 const rim=Array.from({length:n},(_,i)=>{
  const a=spin+i*TAU/n,k=r*(.84+rng()*.22);
  return [Math.sin(a)*k,Math.cos(a)*k*.87];
 });
 const ring=(scale,y)=>rim.map(([u,v])=>[x+u*scale,y,z+v*scale]);
 const foot=ring(1.19,-1.26),lip=ring(1,h-.19),crown=ring(.88,h);
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  quad(foot[i],foot[j],lip[j],lip[i],rock[i%rock.length]);
  quad(lip[i],lip[j],crown[j],crown[i],top[i%top.length]);
  tri(crown[i],crown[j],[x,h,z],top[(i+1)%top.length],false);
 }
}

const leaf=palette(0x507739,0x77a23f,0xb2c94d),heart=rgb(0xffc446);
const petals=[palette(0xf36d86,0xfba593,0xb63968),palette(0xffbc46,0xffdf8c,0xe66d34),palette(0xe077d4,0xffb9ef,0xa74394)];
function daisy({stalk,tri,orb},x,y,z,h,type,side){
 const bend=side*.12*h,stem=[x+bend*.27,y+h*.57,z],head=[x+bend,y+h,z+.09*h];
 stalk([x,y,z],stem,.064*h,.043*h,leaf[0]);
 stalk(stem,head,.044*h,.027*h,leaf[1]);
 for(const s of [-1,1]){
  const base=[x+bend*.20,y+h*(s===1?.45:.32),z],tip=[x+.44*s*h,y+.65*h,z+.08*h];
  const v=[x+.21*s*h,y+.50*h,z+.13*h],w=[v[0],v[1]+h*.06,z-.14*h];
  tri(base,v,tip,leaf[1]);tri(base,tip,w,leaf[2]);
 }
 // Cant the flowers toward the track, with petals folded around a central vein.
 const p=(a,r,depth)=>{
  const u=Math.cos(a)*r,v=Math.sin(a)*r;
  return [head[0]+h*(.89*u+side*.46*depth),head[1]+h*(.93*v+.38*depth),head[2]+h*(.85*depth-.35*v-side*.46*u)];
 };
 const colors=petals[type];
 for(let k=0;k<8;k++){
  const a=TAU*k/8+h;
  const root=p(a,.045,0),l=p(a-.43,.276,.01),r=p(a+.43,.276,.01),tip=p(a,k%2?.382:.43,.092),m=p(a,.24,.071);
  tri(root,l,m,colors[2]);tri(l,tip,m,colors[0]);
  tri(m,tip,r,colors[1]);tri(root,m,r,colors[0]);
 }
 orb(...p(0,0,.06),.14*h,.139*h,.105*h,heart,0,0,7,3);
}

const caps=[palette(0xe65535,0xff8653,0xae3943),palette(0xe88a38,0xffbb48,0xc54c39),palette(0x9e4056,0xde5c63,0x843450)];
const stemColor=rgb(0xf2c287),gills=palette(0xeebf81,0xfde3a1),fleck=rgb(0xffedbd);
function toadstool({tri,quad,stalk},x,y,z,h,type,side){
 const cx=x+.12*side*h,cy=y+h*.69,c=caps[type],n=9;
 const ring=(r,high)=>Array.from({length:n},(_,i)=>{
  const a=TAU*i/n+h,dx=r*Math.sin(a);
  return [cx+h*dx,cy+h*(high+side*dx*.13),z+r*h*Math.cos(a)];
 });
 stalk([x,y,z],[cx,cy+h*.06,z],h*.15,h*.071,stemColor,6);
 const brim=ring(.54,0),rim=ring(.546,.052),top=ring(.363,.239),peak=[cx,y+h,z];
 for(let i=0;i<n;i++){
  const j=(i+1)%n;
  tri([cx,cy+h*.048,z],brim[i],brim[j],gills[i%2],false);
  quad(brim[i],brim[j],rim[j],rim[i],c[2]);
  quad(rim[i],rim[j],top[j],top[i],c[i%2]);
  tri(peak,top[i],top[j],c[1]);
  // Cream freckles lie directly on the sloped cap.
  const spot=(u,v)=>rim[i].map((a,k)=>interpolate(interpolate(a,rim[j][k],u),interpolate(top[i][k],top[j][k],u),v)+(k===1?.003*h:0));
  const s=i%3===0?.28:.16;
  quad(spot(.5-s,.53),spot(.5,.53-s),spot(.5+s,.53),spot(.5,.53+s),fleck,false);
 }
}

const quartz=[palette(0x6371d5,0xab8aff,0xe6b7ff,0x735ad2,0x434292),palette(0x367daa,0x4ad2ee,0xbaffee,0x598ee3,0x524da6)];
function geode({tri,quad},x,y,z,h,type,side){
 for(const [u,v,k,slant] of [[0,0,1,.063],[.21,.05,.58,.23],[-.13,.18,.42,-.22]]){
  const colors=quartz[(type+(u===0?0:1))%2];
  const ring=(r,lift)=>Array.from({length:5},(_,i)=>{
   const a=i*TAU/5;
   return [x+(u+slant*lift+k*r*Math.sin(a))*side*h,y+k*h*lift,z+(v+k*r*Math.cos(a))*h];
  });
  const foot=ring(.16,-.04),tip=ring(.128,.78),peak=ring(0,1)[0];
  for(let i=0;i<5;i++){
   const j=(i+1)%5;
   quad(foot[i],foot[j],tip[j],tip[i],colors[i],false);
   tri(tip[i],tip[j],peak,colors[(i+1)%5],false);
  }
 }
}

export function drawWildWorld(course,tools){
 const {length,path,id}=course,colors=themes[id],{quad,orb}=tools;
 let seed=id==='tide'?418:id==='bloom'?29:705;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 drawTrail(course,tools,colors,rng);
 // Tile the water below the causeway so the software renderer can depth sort.
 for(let d=-31;d<length+31;d+=3.5)for(let x=-34;x<34;x+=4){
  quad([x,-1,-d],[x+4,-1,-d],[x+4,-1,-d-3.5],[x,-1,-d-3.5],pick(colors.basin,rng),false);
 }
 for(let i=0;i<26;i++){
  const a=TAU*i/26;
  const x=23*Math.cos(a),z=(length*.5+21)*Math.sin(a)-length*.5;
  mesa(tools,x,z,4+rng()*3,2+rng()*6,colors.distant,colors.distant,rng,6);
 }
 const landmark=id==='bloom'?daisy:id==='caps'?toadstool:geode;
 const peak=side=>Math.max(...path.map(([,x,w])=>side*x+w));
 for(const side of [-1,1]){
  const outer=peak(side);
  // The towering silhouettes stand out beyond the orbit of the chase camera.
  for(const [f,r,h,size,type] of [[-.1,2.6,.4,3.4,2],[.15,3.1,1.1,5.0,0],[.39,2.1,.3,2.4,1],[.61,3.4,1.8,4.6,2],[.8,2.5,.6,3.2,1],[1.11,3.5,1.1,5.3,0]]){
   const d=length*f+(side>0?1.24:-1.24),x=side*(outer+4.8+rng()*1.3);
   mesa(tools,x,-d,r,h,colors.stone,colors.bank,rng);
   landmark(tools,x,h,-d,size,type,-side);
   if(r>3)landmark(tools,x-side*r*.44,h,-d+r*.34,size*.53,(type+1)%3,-side);
  }
  // Short colonies along the inside of bends. Account for the whole
  // adjacent path segment when leaving room for each island's footprint.
  for(let i=0;i<7;i++){
   const d=length*(i+.5+side*.19)/7,r=.60+rng()*.66;
   const nearby=path.filter(([at])=>Math.abs(at-d)<r).map(([,x,w])=>[x,w]);
   nearby.push(section(course,d-r),section(course,d+r));
   const edge=Math.max(...nearby.map(([x,w])=>side*x+w));
   const x=side*(edge+1.34*r+.31),h=-.49+rng()*.34;
   mesa(tools,x,-d,r,h,colors.stone,colors.bank,rng,5);
   landmark(tools,x,h,-d,.69+rng()*.64,i%3,-side);
  }
 }
 // A pair of giant specimens frames the approach to the final gate.
 for(const side of [-1,1]){
  const x=side*3.9,z=-length-9;
  mesa(tools,x,z,3.1,.48,colors.stone,colors.bank,rng);
  landmark(tools,x,.48,z,side>0?4.3:5.7,side>0?1:0,-side);
 }
 const moon=id==='tide'?0xc3fcff:id==='caps'?0xffc186:0xfff1ab;
 orb(-5.2,8.4,-length-18,2.15,2.15,2.15,rgb(moon),0,0,12,6);
}

export function drawWildEffects(course,{tri,quad},t,player){
 const {length,id,path}=course,colors=themes[id];
 for(let i=0;i<84;i++){
  const z=2-((i*.618034)%1)*(length+4);
  if(Math.abs(z-player.z)>12)continue;
  const side=i%2?-1:1,f=Math.sin(i*2.6+t*1.7);
  const x=side*(3.4+5.5*Math.cos(i*1.8)**2);
  const w=.24+.19*f;
  quad([x-w,-.97,z],[x,-.97,z-.056],[x+w,-.97,z],[x,-.97,z+.026],colors.glint,false);
 }
 // Pollen, falling leaves and little flecks of sea spray drift independently.
 for(let i=0;i<32;i++){
  const [d,c,w]=path[i%path.length],phase=t*(id==='caps'?.24:.32)+i*.79;
  const v=phase-Math.floor(phase),z=-d+2*Math.sin(i*1.4)+Math.sin(phase);
  if(Math.abs(z-player.z)>10)continue;
  const x=c+(w+Math.cos(phase*3)*.6)*(i%2?-1:1);
  const y=id==='tide'?.04+.25*Math.sin(v*Math.PI):id==='caps'?2.8*(1-v):1.8*v;
  const r=(id==='caps'?.078:.038)*Math.sin(v*Math.PI);
  if(r<.002)continue;
  tri([x-r,y,z],[x+r,y+r*.7,z],[x,y+r*1.5,z+r],colors.debris[i%3],false);
 }
}
