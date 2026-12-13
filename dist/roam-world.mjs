const TAU=2*Math.PI;
const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const colors=(...hex)=>hex.map(rgb);
const vector=(a,r,y)=>[r*Math.cos(a),y,r*Math.sin(a)];

export function makeRoamWorld({tri,quad,stalk,disc,orb},{shore=4.26,hue=null,rotation=0}={}){
 const raw=colors;
 const shaded=(...hex)=>raw(...hex).map(c=>hue?c.map((v,i)=>v*.72+hue[i]*.28):c);
 const around=(a,r,y)=>vector(a+rotation,r,y);
 const commands=[];
 const add=(draw,...args)=>commands.push([draw,args]);
 const water=shaded(0x343b66,0x38395f,0x3d3d68,0x383c64,0x444168,0x35385c);
 const face=shaded(0x555279,0x454564,0x606086,0x535571,0x666086,0x403e5b);
 const far=shaded(0x534768,0x5a4e71,0x615675,0x655c7c,0x695b80);
 const shelf=shaded(0x63577f,0x825e89,0x665c8b,0x775b7b);
 const reeds=shaded(0x6e707d,0x9f8586,0xb098a6,0x736981);
 const light=shaded(0xd1b3cf,0xe1a8bd,0xb6a6e4,0xe9bdab);
 const glint=shaded(0x625681,0x5b5680,0x514e77,0x76628a,0x79749c);
 let seed=0xbb742fac;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 // Small tiles let the software renderer clip/sort the lake without painting
 // a single far-to-near plane over the landscape.
 const rings=[shore,shore+.36,shore+.80,shore+2.04,shore+3.79,shore+6.24,shore+8.94,shore+12.74,shore+17.24,shore+22.74,shore+28.74,shore+34.74];
 const waterLattice=rings.map((r,i)=>Array.from({length:54},(_,j)=>{
  const a=j/54*TAU;
  return around(a,r+(i>0&&i<rings.length-1?(rng()-.5)*.52:0),-.34);
 }));
 for(let k=0;k<waterLattice.length-1;k++)for(let i=0;i<54;i++){
  const j=(i+1)%54,a=waterLattice[k][i],b=waterLattice[k][j],u=waterLattice[k+1][j],v=waterLattice[k+1][i];
  add(quad,a,b,u,v,water[(Math.floor(rng()*water.length))],false);
 }
 // Stratified cliffs have individually shaped ledges, shoulders and crowns.
 // Building them radially keeps all dry scenery outside the island.
 const rock=(radius,bearing,wide,depth,h,kind=0)=>{
  const a=bearing+rotation;
  const ox=Math.cos(a)*radius,oz=Math.sin(a)*radius;
  const spin=-a+Math.PI*.5+(rng()-.5)*.43,c=Math.cos(spin),s=Math.sin(spin);
  const point=(x,y,z)=>[ox+x*c+z*s,y,oz-x*s+z*c];
  const n=kind===2?5:7;
  const outline=Array.from({length:n},(_,i)=>{
   const q=i/n*TAU,r=.82+rng()*.33;return [Math.cos(q)*wide*r,Math.sin(q)*depth*r];
  });
  const lift=(scale,y,xx=0,zz=0,noise=0)=>outline.map(([x,z])=>point(x*scale+xx,y+(rng()-.5)*noise,z*scale+zz));
  const lo=lift(1,-.40),side=lift(.96,h*.28,0,0,h*.14),lid=lift(.62+rng()*.24,h*.83,.12,-.15,h*.25);
  const top=point((rng()-.5)*wide*.65,h,(rng()-.5)*depth*.59);
  const palette=kind===1?far:face;
  for(let j=0;j<n;j++){
   const k=(j+1)%n;
   add(quad,lo[j],side[j],side[k],lo[k],palette[j%palette.length]);
   add(tri,side[j],lid[j],side[k],palette[(j+2)%palette.length]);
   add(tri,side[k],lid[j],lid[k],palette[(j+3)%palette.length]);
   add(tri,lid[k],lid[j],top,kind===0?shelf[j%shelf.length]:palette[(j+2)%palette.length]);
  }
 };
 // Distinct groups at the horizon: split spires, folded uplands and low
 // terraces. Open water between groups provides sight lines in every direction.
 for(const [a,r,w,d,h] of [
  [-2.92,26,5,4,6.4],[-2.66,25,4.2,3.8,4.2],[-2.25,27,6.2,4.3,5.5],
  [-1.81,28,6.3,4.9,8.4],[-1.53,28,5,4.5,6.3],[-1.24,29,6.3,4.7,7.8],
  [-.79,25,5.8,3.8,3.8],[-.49,26,5.3,4.1,5.8],[-.23,28,5.3,3.8,4.4],
  [.24,25,5.2,4.0,3.3],[.96,26,5.7,4.7,6.35],[1.27,27,5.8,4.6,4.65],
  [1.72,26,5.6,4.4,7.0],[2.19,27,5.7,4.5,4.2],[2.67,27,6.6,4.5,6.75]
 ])rock(r,a,w,d,h,1);
 for(const [a,r,w,d,h] of [
  [-2.98,12.2,2.5,1.7,.78],[-2.77,12.0,2.8,1.9,1.21],[-2.58,12.9,1.3,2,.73],
  [-2.39,16,3.1,2.7,3.3],[-2.18,15,2.45,2.1,2.55],[-2,15.5,1.8,2.8,4.1],
  [-1.71,14.5,2.25,2.52,2.45],[-1.48,13.65,1.37,2.18,1.91],
  [-.72,11.4,2.15,1.6,1.05],[-.55,12,2.72,2.2,1.66],[-.35,12.2,2.19,1.83,.79],
  [.49,13.9,2.4,2.7,1.62],[.69,14,2.95,2.02,2.25],[1.13,12,2.9,1.8,.83],
  [1.34,12,2.63,1.86,1.49],[1.54,12.7,1.6,1.46,.9],
  [2.14,13,2.51,2.18,1.15],[2.39,13,2.35,2.31,1.75],[2.57,13.8,2.51,1.85,1.38]
 ])rock(r,a,w,d,h);
 // Over-water rose rock pools, reflected fireflies and small silver reeds.
 for(let i=0;i<27;i++){
  const a=(i+(rng()-.5)*.62)/27*TAU,r=7.4+rng()*2.3,w=.23+rng()*.58;
  rock(r,a,w,w*.74,.03+rng()*.30,2);
  const [x,,z]=around(a,r,0);
  if(i%4!==0)for(let k=0;k<3;k++){
   const xx=x+(rng()-.5)*w,zz=z+(rng()-.5)*w,h=.12+rng()*.32;
   add(stalk,[xx,-.18,zz],[xx+(rng()-.5)*.17,h,zz+.075],.018,.007,reeds[k%reeds.length],3);
   if(k===0)add(orb,xx,h,zz+.07,.032,.066,.031,light[i%light.length],0,0,4,3);
  }
 }
 // A thin, slightly broken sheet falls toward the island; the viewing angle
 // changes its apparent shape just like real geometry.
 const fallA=-1.89+rotation;
 const fall=(w,y,r)=>{
  const [x,,z]=vector(fallA,r,y);return [x+w*Math.sin(fallA),y,z-w*Math.cos(fallA)];
 };
 const waterfall=shaded(0x6e73ad,0x8a8aba,0x9ea2d0,0x9895c5,0xaab2de,0x7f7eaf);
 for(let i=0;i<9;i++){
  const w=-.64+i*.148,ww=w+.162,h=2.46+Math.sin(i/8*Math.PI)*.25;
  add(quad,fall(w,h,14.05),fall(ww,h+.02,14.05),fall(ww*.94,1.1,13.79),fall(w*.94,1.14,13.76),waterfall[i%6],false);
  add(quad,fall(w*.94,1.14,13.76),fall(ww*.94,1.1,13.79),fall(ww*1.36,-.32,13.03),fall(w*1.36,-.32,13.03),waterfall[(i+3)%6],false);
 }
 const splashes=Array.from({length:18},()=>[rng()-.5,rng()*TAU,12.45+rng()*.8]);
 const wave=Array.from({length:68},(_,i)=>{
  const a=rng()*TAU,r=shore+.55+rng()*15,[x,,z]=around(a,r,0);return [x,z,.11+rng()*.53,rng()*TAU,i%glint.length];
 });
 const firefly=Array.from({length:16},(_,i)=>{
  const a=i/16*TAU+rng()*.24,r=Math.max(5.43,shore+.67)+rng()*4.6,[x,,z]=around(a,r,0);return [x,z,.21+rng()*.54,rng()*TAU];
 });
 // World-space moon on the opposite side of the cascade; not a screen overlay.
 const moon=around(Math.atan2(-25.3,12.3),Math.hypot(12.3,25.3),8.4);
 add(orb,...moon,1.02,1.02,1.02,rgb(0xdbb3d4),0,0,12,7);
 return {
  backdrop(){ for(const [draw,args] of commands)draw(...args); },
  effects(t){
   for(const [x,z,w,p,i] of wave){
    const f=Math.sin(t*1.23+p);
    if(f<.09)continue;
    const k=w*(.66+.34*f),zz=z+.07*f;
    quad([x-k,-.327,zz],[x+k,-.327,zz],[x+k*.7,-.327,zz+.033],[x-k*.67,-.327,zz+.033],glint[i],false);
   }
   for(let i=0;i<splashes.length;i++){
    const [w,p,r]=splashes[i],f=(Math.sin(t*2.47+p)+1)*.5;
    if(f<.21)continue;
    const [x,,z]=fall(w*(1+f*.8),-.31,r-f*.26);
    disc(x,-.321+f*.003,z,.07+.27*f,.018+.11*f,glint[f>.65?4:3],5);
   }
   for(let i=0;i<firefly.length;i++){
    const [x,z,h,p]=firefly[i],f=Math.sin(t*1.31+p);
    if(f<-.31)continue;
    const k=.012+.017*Math.max(0,f),dx=Math.cos(p+t*.35)*.12;
    orb(x+dx,h+.13*f,z+Math.sin(p+t*.46)*.1,k,k*1.24,k,light[i%light.length],0,0,4,2);
   }
  },
 };
}
