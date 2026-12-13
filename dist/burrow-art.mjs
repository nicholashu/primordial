import {COURSE as c,FOOTHOLDS,STOCK_LEFT_LINES,stockLeftCenter,stockTurnRoom,normalizeBurrowLayout} from './burrow.mjs';
import {makeCustomLaneArt} from './custom-course-art.mjs';
const tau=Math.PI*2;
export const BASIN_LIP=6.37;
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const tones=a=>a.map(rgb);
// Cache the set between frames; water glints and the seed are the only moving props.
export function makeBurrowScenery(draw,stageIndex=0,rawLayout,{legacy=false}={}){
 const layout=rawLayout&&normalizeBurrowLayout(rawLayout);
 const marsh=stageIndex===1,moon=stageIndex===2;
 const {tri,quad,stalk,disc,orb}=draw,commands=[];
 const ground=tones(marsh?[0x335d62,0x396b6d,0x437776,0x498279,0x30575e,0x568982]:moon?[0x615065,0x67596e,0x726078,0x7b657e,0x584c63,0x866e81]:[0x6b7755,0x747e57,0x7c8158,0x83865d,0x667250,0x909061]);
 const wet=tones(marsh?[0x31585d,0x477a7c,0x3a6c71,0x456968,0x587a70,0x3b676e]:moon?[0x4d4c62,0x696479,0x5b596f,0x66576d,0x75637b,0x514f64]:[0x3b494f,0x526e63,0x526554,0x594751,0x635753,0x3c5559]);
 const root=tones(marsh?[0x42694d,0x567b55,0x789661,0xa6ae6c,0x365547,0x6d8962]:moon?[0x4b4c64,0x60647a,0x798198,0x9694a7,0x383c53,0x6f748a]:[0x574255,0x624658,0x775461,0x87626d,0x513f55,0x6e5965]);
 const rim=tones(marsh?[0x26515b,0x376c73,0x4a7980,0x64969a,0x315e65]:moon?[0x39394f,0x4d4f67,0x64637c,0x83768d,0x47455f]:[0x3b324c,0x56455d,0x62516c,0x79607a,0x4a405c]);
 const grass=tones(marsh?[0x7ab58a,0x81c1a8,0xbddc91,0x527d73,0x83b8a3]:moon?[0x9d7d8e,0xad8b9d,0xd3a5ac,0x655872,0x986d86]:[0x889c66,0x9aaa68,0xc4b972,0x666e55,0xa38a57]);
 const push=(f,...a)=>commands.push([f,a]);
 let state=89923;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296;
 const jitter=(v,i)=>v+(i===0||i===18?0:(rnd()-.5)*.16);
 const terrain=Array.from({length:23},(_,j)=>Array.from({length:19},(_,i)=>{
  const x=-3.86+i*(7.72/18),z=-4.95+j*(9.89/22);
  const ends=(Math.abs(x)/3.86)**6*.53;
  const edge=(Math.abs(z)/4.95)**5*.22;
  return [jitter(x*(1-edge*.24),i)+(i===0||i===18?(rnd()-.5)*.17:0),-.01+(rnd()-.5)*.019,jitter(z-Math.sign(z)*ends,j)+(j===0||j===22?(rnd()-.5)*.15:0)];
 }));
 const perimeter=[
  ...terrain[0],...terrain.slice(1).map(row=>row[18]),...terrain.at(-1).slice(0,-1).reverse(),...terrain.slice(1,-1).reverse().map(row=>row[0]),
 ];
 const water=tones(marsh?[0x1d4f60,0x225b6e,0x2a6c7e,0x235971,0x368194]:moon?[0x3a3655,0x4b4365,0x584b70,0x514369,0x69587d]:[0x34405c,0x3e4d67,0x4b5c72,0x43526a,0x596e83]);
 // Ring of little shoreline facets connects the course to the surrounding
 // lake without sorting an enormous water plane in front of the creature.
 const shore=(p,t)=>{
  const [x,,z]=p,r=Math.hypot(x,z),scale=1.018+(Math.max(1.018,(BASIN_LIP+.065)/r)-1.018)*t;
  return [x*scale,-.24-.10*t,z*scale];
 };
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length];
  push(quad,a,shore(a,0),shore(b,0),b,rim[i%rim.length],false);
  for(let j=0;j<3;j++){
   const u=j/3,v=(j+1)/3;
   push(quad,shore(a,u),shore(a,v),shore(b,v),shore(b,u),water[(i+2*j)%water.length],false);
  }
 }
 for(let j=0;j<22;j++)for(let i=0;i<18;i++){
  const a=terrain[j][i],b=terrain[j+1][i],h=terrain[j+1][i+1],d=terrain[j][i+1];
  const p=ground[(rnd()*ground.length)|0],q=ground[(rnd()*ground.length)|0];
  // Adjacent faces share a colour on stock maps. Let route landmarks carry
  // the contrast instead of covering every walkable surface with noise.
  push(tri,a,b,h,p,false);
  push(tri,a,h,d,layout?q:p,false);
 }

 // Mossy mud on the east side; irregular surface follows the same crossing bounds.
 if(!layout){
 const pooled=Array.from({length:9},(_,j)=>Array.from({length:7},(_,i)=>{
  const x=.91+i*.425,z=c.far-.09+j*((c.near-c.far+.18)/8);
  return [x+(rnd()-.5)*.10,.024,z+(rnd()-.5)*.11];
 }));
 for(let j=0;j<8;j++)for(let i=0;i<6;i++){
  const a=pooled[j][i],b=pooled[j+1][i],u=pooled[j+1][i+1],v=pooled[j][i+1];
  push(tri,a,b,u,wet[(rnd()*wet.length)|0],false);push(tri,a,u,v,wet[(rnd()*wet.length)|0],false);
 }
 for(let i=0;i<25;i++){
  const x=.98+rnd()*2.48,z=c.far+rnd()*(c.near-c.far),k=.03+rnd()*.15;
  push(disc,x,.029,z,k*1.55,k,wet[i%2?1:3],6);
 }
 }
 // Rock and root mass separates the two lanes. Tall walls lead the eye to the openings.
 const rock=(x,z,sx,sz,h)=>{
  const points=Array.from({length:7},(_,i)=>{
   const a=i*tau/7,r=.82+rnd()*.25,xx=x+Math.cos(a)*sx*r,zz=z+Math.sin(a)*sz*r;
   return [[xx,-.04,zz],[x+(xx-x)*.78,h*(.72+rnd()*.21),z+(zz-z)*.77]];
  });
  for(let i=0;i<7;i++){
   const [a,u]=points[i],[b,v]=points[(i+1)%7];push(quad,a,b,v,u,rim[i%rim.length]);
   push(tri,u,v,[x,h,z],rim[(i+2)%rim.length]);
  }
 };
 for(let i=0;i<10;i++){
  const z=-2.05+i*.39,h=.66+rnd()*.37;
  rock((rnd()-.5)*.27,z,.95+(rnd()-.5)*.21,.43,h);
  rock(-3.49+(rnd()-.5)*.19,z,.38,.44,.43+rnd()*.35);
  if(i%2===0)rock(3.62,z,.51,.48,.29+rnd()*.32);
 }
 if(!layout){
 const x=c.tunnelX;
 // A low hollow root arch. Narrow opening, warm interior and a mossy crown.
 const arched=(z,rise=0)=>[
  [x-1.36,0,z],[x-.84,.06,z],[x-.82,c.height-.10,z],
  [x-.56,c.height+.029,z],[x,c.height+.063,z],[x+.56,c.height+.028,z],
  [x+.82,c.height-.09,z],[x+.83,.06,z],[x+1.35,0,z],[x+1.16,.84+rise,z],
  [x+1.04,1.39+rise,z],[x+.67,1.71+rise,z],[x+.13,1.82+rise,z],
  [x-.47,1.72+rise,z],[x-1.04,1.37+rise,z],[x-1.17,.76+rise,z],
 ].map(([xx,yy,zz],i)=>{
  if(i>=2&&i<=6){
   if(moon)yy-=c.height-1.01;
   // Chin-shaped aperture rather than an entirely shadowed blob.
   xx=x+(xx-x)*(moon?.99:1.01);
  } else if(moon&&i>=9)yy*=.91;
  const extra=moon||legacy?0:stockTurnRoom(0,z);
  return [xx+(moon||legacy?0:stockLeftCenter(0,z)-x)+Math.sign(xx-x)*extra*.5,yy,zz];
 });
 if(!marsh){
 const roots=moon||legacy?[arched(c.near-.035),arched(.42,.12),arched(-.55,.09),arched(c.far+.035,-.04)]:
  STOCK_LEFT_LINES[0].map(([,z],i)=>arched(i===0?z-.035:i===STOCK_LEFT_LINES[0].length-1?z+.035:z,i>0&&i<5?.09:0));
 for(let j=0;j<roots.length-1;j++)for(let i=0;i<roots[j].length;i++){
  const k=(i+1)%roots[j].length,a=roots[j][i],b=roots[j][k],u=roots[j+1][k],v=roots[j+1][i];
  push(quad,a,b,u,v,i>=2&&i<=6?root[4]:root[(i+j)%root.length]);
 }
 const opening=roots[0];
 // Close the ring without drawing a polygon across the doorway.
 for(const [a,b,u,v] of [[0,1,2,15],[2,3,14,15],[3,4,12,13],[3,13,14,14],[4,5,11,12],[5,6,10,11],[6,7,8,9],[6,9,10,10]]){
  if(u===v)push(tri,opening[a],opening[b],opening[u],root[2]);
  else push(quad,opening[a],opening[b],opening[u],opening[v],root[(a+1)%root.length]);
 }
 // Warm root seams / silvery slate blocks outline the mouth; never
 // paint across the opening. Let the interior recede behind the portal.
 const edgeCol=tones(moon?[0x9b99bd,0xaaa1bf,0x807b9d]:[0xa07c81,0xb39387,0x896875]);
 for(let i=1;i<7;i++){
  const p=opening[i],q=opening[i+1],r=(a)=>[x+(a[0]-x)*1.115,a[1]+.07,a[2]+.007];
  push(quad,[p[0],p[1],p[2]+.008],[q[0],q[1],q[2]+.008],r(q),r(p),edgeCol[i%3],false);
 }
 if(!moon)for(let i=0;i<12;i++){
  const t=.13+i*.155,k=.27+rnd()*.2,y=c.height+.39+Math.sin(t*1.55)*.19;
  const rootCenter=legacy?x:stockLeftCenter(0,t-.82);
  push(stalk,[rootCenter-.76,.85,t-.82],[rootCenter-.37,y,t-.79],.045,.018,root[3],4);
  push(disc,rootCenter+(rnd()-.5)*1.25,y-.029,t-.82,k,k*.61,grass[i%grass.length],7);
 }
 if(!moon&&!legacy)for(let i=0;i<15;i++){
  const z=c.near-.08-i*.213,xx=stockLeftCenter(0,z);
  push(disc,xx,.023,z,.19,.086,rgb(i%3===0?0xf2ce87:0xb79662),5);
  if(i%4===2)for(const side of [-1,1]){
   const u=xx+side*.70;
   push(orb,u,.10,z,.06,.092,.06,rgb(0xecc586),0,0,5,3);
  }
 }
 }
 if(marsh){
  // The ridge has a flat, pale limestone cap. All plinths are cosmetic:
  // the character follows the same slalom centre and limits as the cap.
  const cap=tones([0xaecdab,0xd0d9a8,0xacccaa,0xbad3ac,0xa2ba9d]);
  const slab=(z,w,k,i)=>{
   const x=legacy?c.tunnelX:stockLeftCenter(1,z);
   const pts=[[-.91,0],[-.72,-1],[.63,-1],[1,-.36],[.86,.73],[.37,1],[-.72,.88]]
    .map(([a,b])=>[x+a*w,.027,z+b*k]);
   for(let j=0;j<pts.length;j++){
    const a=pts[j],b=pts[(j+1)%pts.length];
    push(quad,[a[0]*1.008,-.075,a[2]],[b[0]*1.008,-.075,b[2]],b,a,rim[j%rim.length]);
    push(tri,a,b,[x,.032,z],cap[(j+i)%cap.length],false);
   }
  };
  for(let i=0;i<10;i++)slab(c.far+.14+i*.319,.51+(legacy?0:stockTurnRoom(1,c.far+.14+i*.319)*.5)+(rnd()-.5)*.085,.142+rnd()*.011,i);
 // The ground under the stone tops reads as a narrow raised spine, with
 // shallow wet channels on either edge rather than a grass runway.
 for(let i=0;i<9;i++){
  const z=c.far+.34*i,b=z+.37;
  for(const side of [-1,1]){
   const x=legacy?c.tunnelX:stockLeftCenter(1,z),u=x+side*.46,v=x+side*.70,h=x+side*.87;
   push(quad,[u,.012,z],[u,.010,b],[v,.005,b],[v,.005,z],rim[3],false);
   push(quad,[v,.005,z],[v,.005,b],[h,.003,b],[h,.003,z],wet[i%2?2:4],false);
  }
 }
  // Keep reed beds at the lane edges so neither route nor the seed is obscured.
  for(let i=0;i<48;i++){
   const xx=[-3.1,-.9,.75,3.32][i%4]+(rnd()-.5)*.25,z=c.far-.24+rnd()*3.66;
   const h=.38+rnd()*.79,dx=(rnd()-.5)*.22,dz=(rnd()-.5)*.11;
   push(stalk,[xx,.02,z],[xx+dx,h,z+dz],.021,.011,grass[i%grass.length],4);
   const bend=i%2?1:-1;
   push(tri,[xx-.028,h*.39,z],[xx+.04,h*.49,z],[xx+dx+.28*bend,h*.66,z+.06],grass[1],false);
   if(i%3!==0)push(tri,[xx-.026,h*.58,z],[xx+.026,h*.66,z],[xx-dx-.18*bend,h*.84,z-.11],grass[2],false);
   if(i%3===0)push(orb,xx+dx,h-.035,z+dz,.027,.081,.026,rgb(0xbb9e64),0,0,5,3);
  }
 }
 if(moon){
  // Broken slate shelves and scree, shallow enough to keep the walk surface readable.
  const stone=tones([0x868294,0x77748b,0xaaa0a8,0x696a83,0x928598]);
  for(let i=0;i<12;i++){
   const xx=c.mudX+(rnd()-.5)*.70,z=c.far+.12+i*.265,w=.29+rnd()*.19,k=.11+rnd()*.045;
   const a=[xx-w,.038,z-k*.48],b=[xx+w*.63,.045,z-k],d=[xx+w,.065,z+k*.41],e=[xx-w*.59,.047,z+k];
   push(quad,a,b,d,e,stone[i%stone.length],false);
   push(quad,[e[0],.012,e[2]],[d[0],.012,d[2]],d,e,rim[1],false);
  }
  for(let i=0;i<29;i++){
   const xx=c.mudX+(i%2?-1:1)*(.47+rnd()*.58),z=c.far+rnd()*(c.near-c.far),r=.026+rnd()*.088;
   const spin=rnd()*tau,d=Math.cos(spin)*r,f=Math.sin(spin)*r;
   const a=[xx+d,.028,z+f],b=[xx-f,.028,z+d],v=[xx-d,.028,z-f],tip=[xx-f*.16,.032+r*.68,z+d*.16];
   push(tri,a,b,tip,stone[i%stone.length]);push(tri,b,v,tip,rim[i%rim.length]);push(tri,v,a,tip,stone[(i+2)%stone.length]);
  }
 }
 }
 const laneEffects=layout?makeCustomLaneArt(draw,layout,push):null;
 const routes=layout??{left:marsh?'ridge':moon?'crosswind':'tunnel',right:marsh?'reeds':moon?'scree':'mud'};
 for(const [center,route] of [[c.tunnelX,routes.left],[c.mudX,routes.right]]){
  if(route!=='mud'&&route!=='reeds')continue;
  const stone=tones(route==='reeds'?[0xa4b7a7,0x9caea4,0xabbcb0,0x6f8b83]:[0xa99e91,0xa19890,0xb2ab9f,0x747675]);
  for(const [dx,z] of FOOTHOLDS){
   const x=center+dx,verts=Array.from({length:8},(_,i)=>{
    const a=i*tau/8-.16,r=[.40,.376,.395,.379,.40,.38,.398,.379][i];
    return [x+Math.cos(a)*r,.058+(i%3)*.002,z+Math.sin(a)*r];
   });
   // Thin slate edges and pale caps clearly read as dry stepping stones.
   for(let i=0;i<8;i++){
    const a=verts[i],b=verts[(i+1)%8];
    push(quad,[a[0],.023,a[2]],[b[0],.023,b[2]],b,a,stone[3],false);
    push(tri,a,b,[x,.066,z],stone[(i%4===0)?1:2],false);
   }
  }
 }
 // Gravel, mushrooms and reed beds make the level feel like a little habitat.
 for(let i=0;i<63;i++){
  const x=-3.58+rnd()*7.16,z=-4.74+rnd()*9.42;
  if((z>c.far-.24&&z<c.near+.23)&&Math.abs(x)>1)continue;
  if(Math.abs(x)<2.75&&(z>1.69&&z<3.85||z<-2.35&&z>-4.45))continue;
  if(layout&&(Math.hypot(x-layout.seed.x,z-layout.seed.z)<.91||Math.hypot(x-layout.spawn.x,z-layout.spawn.z)<.67))continue;
  const h=.10+rnd()*.32;
  if(i%4===0){
   push(stalk,[x,.018,z],[x+.036,h,z],.028,.016,grass[2],4);
   push(orb,x+.04,h,z,h*.40,h*.21,h*.34,rgb(i%8===0?0xcd90a1:0xc2a367),0,0,6,3);
  }else for(let j=0;j<4;j++){
   const t=j*1.5+i,dx=Math.cos(t)*h*.55,dz=Math.sin(t)*h*.55;
   push(tri,[x-dz*.22,.007,z+dx*.22],[x+dz*.22,.007,z-dx*.22],[x+dx,h,z+dz],grass[(i+j)%grass.length],false);
  }
 }
 if(moon){
  // Pale moonstone behind the stage, kept off the traversable section.
  push(orb,-2.94,3.39,-5.67,.34,.34,.30,rgb(0xe5c6cd),0,0,10,5);
  for(let i=0;i<17;i++){
   const xx=-3.58+rnd()*7.16,z=-4.78+rnd()*2.43, h=.14+rnd()*.43;
   if(Math.abs(xx)<2.76)continue;
   push(tri,[xx-.05,.014,z],[xx+.12,.014,z+.13],[xx+.17,h,z-.03],grass[i%grass.length],false);
  }
 }
 for(const [x,z,r] of [[-3.5,3.80,.49],[3.4,3.81,.5],[-2.7,-3.62,.73],[2.8,-3.45,.66],[-3.5,-2.4,.49],[3.52,-1.9,.48],[-2.7,4.71,.47],[2.37,4.62,.38]])rock(x,z,r,r*.76,r*.8);
 if(!layout)for(const [x0,col,spill] of [[c.tunnelX,moon?0xb6bafa:0x9ce9e2,moon?0x786d8d:0x819475],[c.mudX,marsh?0xf3d981:0xefb988,marsh?0x969666:0x898263]]){
  for(const sign of [-1,1]){
   const x=x0+sign*(marsh?.53:.69),z=c.near+.45;
   push(disc,x,.022,z,.27,.22,rgb(spill),8);
   push(disc,x,.024,z,.16,.115,rgb(moon?0xa3889c:0xa7aa77),7);
   push(stalk,[x,.01,z],[x,.39,z],.048,.025,root[1],5);
   push(orb,x,.40,z,.085,.104,.078,rgb(col),0,0,5,3);
  }
  // A cut-stone sill joins each lamp pair into one legible lane entrance.
  // Pale narrow shapes in dry lanes; interrupted reflected bands in pools.
  const wide=x0===c.tunnelX?.48:.55;
  for(let i=0;i<3;i++){
   const z=c.near+.31-i*.111,w=wide*(1-i*.11),y=.018+(i*.001);
   const c0=rgb(x0===c.tunnelX?(marsh?0xa4b995:moon?0x82788f:0x8f8874):(moon?0x8c8394:marsh?0x688886:0x868372));
   push(quad,[x0-w,y,z],[x0+w,y,z],[x0+w*.88,y,z-.066],[x0-w*.92,y,z-.073],c0,false);
  }
 }
 if(!layout&&!legacy){
  if(!marsh&&!moon){
   // An amber canopy silhouettes the mouth and leads into the excavation.
   for(const [side,k] of [[-1,1.13],[1,.91]]){
    const x=c.tunnelX+side*1.10;
    push(stalk,[x,.03,c.near-.21],[x+side*.22,2.15*k,c.near-.46],.22,.15,rgb(0x855b54),6);
    push(stalk,[x+side*.22,2.15*k,c.near-.46],[c.tunnelX,2.50,c.near-.84],.15,.095,rgb(0x94705a),6);
   }
   for(let n=0;n<9;n++){
    const x=c.tunnelX+Math.cos(n*1.72)*.93,z=.9+Math.sin(n*3.1)*.63,y=1.83+.31*Math.sin(n*1.4)**2;
    push(orb,x,y,z,.42,.13,.30,rgb([0xa26b43,0xbb8451,0xcab46c][n%3]),n,0,7,4);
   }
   // Giant reeds and fungus flank the pool instead of obscuring the stones.
   for(let n=0;n<7;n++){
    const x=3.22+(n%2)*.16,z=1.34-n*.43,y=.50+(n%3)*.21;
    push(stalk,[x,.02,z],[x-.13,y,z],.043,.024,rgb(0x60754c),5);
    push(orb,x-.16,y,z,.22,.088,.17,rgb([0xb4a266,0xccb579,0x9c9764][n%3]),n,0,7,4);
   }
   // Large alternating dry stepping stones read from behind the player.
   for(const [offset,z] of FOOTHOLDS){
    const x=c.mudX+offset;
    push(disc,x,.068,z,.27,.27,rgb(0xc9b991),8);
    push(disc,x-.07,.069,z+.056,.102,.052,rgb(0xe1d5a7),5);
   }
  }else if(marsh){
   // Paired marker stones make this read as a built causeway, not a burrow.
   for(let n=0;n<8;n++){
    const z=1.38-n*.406,x=stockLeftCenter(1,z);
    push(disc,x,.038,z,.21,.093,rgb(n%2?0xc1d9c5:0xe0e2b1),5);
    for(const sign of [-1,1])if(n%2===0){
     const u=x+sign*.73,ht= n===0?.61:.39;
     push(stalk,[u,.005,z],[u,ht,z],.13,.095,rgb(0x5d857d),5);
     push(orb,u,ht,z,.10,.083,.09,rgb(0x9fdfcf),0,0,6,3);
    }
   }
  }
 }
 const destination=layout?.seed??c.seed;
 const sx=destination.x,sz=destination.z;
 push(disc,sx,.033,sz,.84,.65,grass[3],11);push(disc,sx,.047,sz,.61,.43,grass[0],10);
 for(let i=0;i<13;i++){
  const a=i/13*tau,k=.69+(rnd()-.5)*.1;
  push(orb,sx+Math.cos(a)*k,.07,sz+Math.sin(a)*k*.79,.102,.10,.087,i%3?rim[2]:rim[3],a,0,5,3);
 }
 const ripples=Array.from({length:24},()=>[1.05+rnd()*2.19,c.far+.12+rnd()*2.93,.09+rnd()*.19,rnd()*tau]);
 const backdrop=()=>{for(const [f,a] of commands)f(...a);};
 const effects=(t,found,stone)=>{
  if(!legacy&&!layout&&stageIndex===0&&Number.isInteger(stone)&&FOOTHOLDS[stone]){
   const [dx,z]=FOOTHOLDS[stone],r=.245+.023*Math.sin(t*3);
   disc(c.mudX+dx,.072,z,r,r,rgb(0xb7d4a0),10);
  }
  if(laneEffects)laneEffects(t);
  else if(!moon)for(const [x,z,k,p] of ripples){const f=Math.sin(t*1.8+p);if(f<.10)continue;const zz=z+.02*f;
   quad([x-k,.033,zz],[x+k,.033,zz],[x+k*.63,.033,zz+.022],[x-k*.66,.033,zz+.022],f>.72?rgb(marsh?0x609190:0x788686):wet[2],false);}
  if(!found){
   const y=.66+.09*Math.sin(t*2.5);
   disc(sx,.049,sz,.38,.32,rgb(0xc2af62),11);
   orb(sx,y,sz,.21,.30,.21,rgb(0xffd475),t,0,5,4);
   orb(sx,y,sz,.11,.16,.11,rgb(0xfff6a5),-t,0,5,4);
   for(let i=0;i<6;i++){const a=t*1.4+i*tau/6;
    orb(sx+Math.cos(a)*.38,y+(i%3-1)*.11,sz+Math.sin(a)*.35,.029,.04,.025,rgb(0xffed9a),0,0,4,3);}
  }
 };
 return {backdrop,effects};
}
