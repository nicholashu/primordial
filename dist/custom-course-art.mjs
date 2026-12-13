import {COURSE as c} from './burrow.mjs';

const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const tones=colors=>colors.map(rgb);
const tau=Math.PI*2;
const palette={
 tunnel:tones([0x665062,0x8d6c72,0x3c304a,0x879964,0xafb27b]),
 crosswind:tones([0x54526f,0x767a97,0x36384e,0xa2a8cb,0xcfb9cf]),
 ridge:tones([0xc7d8ac,0xa1bb97,0x73878a,0x6c9b91]),
 mud:tones([0x526067,0x66596b,0x6f6d77,0x4d5966]),
 reeds:tones([0x35605f,0x486e65,0x558776,0x42696d,0x80a47e]),
 scree:tones([0x8f7a85,0xa695a2,0x61576e,0xc0a8a4]),
};
const lamps={tunnel:0x90dfe7,crosswind:0xa7a7f8,ridge:0xd5e7af,mud:0xebc18b,reeds:0xa8dbab,scree:0xf1a59d};

// Only renders the selected rules. The shared terrain and campaign seed are
// drawn by makeBurrowScenery, so moving either marker needs no new world mesh.
export function makeCustomLaneArt({tri,quad,stalk,disc,orb},layout,push){
 const effects=[];
 for(const [side,route] of [[-1,layout.left],[1,layout.right]]){
  const center=side===-1?c.tunnelX:c.mudX,col=palette[route];
  let seed=(side<0?19781:39929)+Object.keys(palette).indexOf(route)*359;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const x=(d=0)=>center+side*d;
  const z=(t)=>c.far+(c.near-c.far)*t;
  const lamp=rgb(lamps[route]);
  for(const j of [-1,1]){
   const lx=x(j*.60),lz=c.near+.43;
   push(stalk,[lx,.012,lz],[lx,.43,lz],.039,.022,col[1],5);
   push(orb,lx,.45,lz,.075,.095,.069,lamp,0,0,5,3);
  }
  if(route==='tunnel'||route==='crosswind'){
   const moon=route==='crosswind',h=moon?1.01:c.height;
   const ring=(t,crown)=>{
    const w=c.tunnelGap;
    return [[-1.20,0],[-w,0],[-w,h-.03],[-.52,h+.05],[0,h+.08],[.50,h+.05],[w,h-.03],[w,0],[1.20,0],
     [1.10,h*.72],[.91,h+.23],[.54,h+.45+crown],[0,h+.49+crown],[-.53,h+.40+crown],[-.94,h+.21],[-1.10,h*.66]]
     .map(([u,y])=>[x(u),y,z(t)]);
   };
   const slices=[ring(1,0),ring(.62,.074),ring(.32,.10),ring(0,0)];
   for(let i=0;i<slices.length-1;i++)for(let k=0;k<16;k++){
    if(k===0||k===7)continue;
    const j=(k+1)%16,a=slices[i],b=slices[i+1];
    const tone=k>=1&&k<=6?col[2]:col[(k+i)%col.length],pts=[a[k],a[j],b[j],b[k]];
    push(quad,...(side===1?pts:pts.slice().reverse()),tone);
   }
   for(const f of [slices[0],slices.at(-1)]){
    for(const [a,b,d,e] of [[0,1,2,15],[2,3,14,15],[3,4,12,13],[4,5,11,12],[5,6,10,11],[6,7,8,9],[6,9,10,10],[3,13,14,14]]){
     if(d===e)push(tri,f[a],f[b],f[d],col[0],false);
     else push(quad,f[a],f[b],f[d],f[e],col[(a%3)+1],false);
    }
   }
   for(let i=0;i<(moon?5:11);i++){
    const q=z(.14+rnd()*.71),dx=(rnd()-.5)*.95,y=h+.41+(rnd()-.5)*.12;
    if(moon)push(orb,x(dx),y,q,.08,.12,.072,col[4],0,.2,5,3);
    else push(disc,x(dx),y,q,.17+rnd()*.17,.13,col[3+i%2],6);
   }
  }else if(route==='ridge'){
   for(let i=0;i<11;i++){
    const zz=z(i/10),w=.51+(rnd()-.5)*.11,k=.18+rnd()*.066;
    const pts=[[-.88,-.57],[-.31,-1],[.72,-.86],[1,-.21],[.82,.81],[-.37,1],[-1,.35]]
      .map(([a,b])=>[x(a*w),.033,zz+b*k]);
    for(let j=0;j<pts.length;j++){
     const a=pts[j],b=pts[(j+1)%pts.length];
     push(quad,[a[0],-.015,a[2]],[b[0],-.015,b[2]],b,a,col[2],false);
     push(tri,a,b,[x(),.035,zz],col[(j+i)%2],false);
    }
   }
   for(const j of [-1,1])for(let i=0;i<7;i++){
    const tx=x(j*(.68+rnd()*.1)),tz=z(.06+i*.145);
    push(disc,tx,.022,tz,.08+rnd()*.05,.16,col[3],5);
   }
  }else if(route==='reeds'||route==='mud'){
   const reeds=route==='reeds',n=8,m=6;
   const grid=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>
    [x(-1.01+j*2.21/m+(rnd()-.5)*.11),.021,z(i/n)+(rnd()-.5)*.09]));
   for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=grid[i][j],b=grid[i][j+1],d=grid[i+1][j+1],e=grid[i+1][j];
    push(tri,a,b,d,col[(i+j)%4],false);push(tri,a,d,e,col[(3*i+j+1)%4],false);
   }
   for(let i=0;i<(reeds?27:15);i++){
    const dx=(reeds?(i%2?1:-1)*(.72+rnd()*.24):(rnd()-.5)*1.7),zz=z(.03+rnd()*.94),xx=x(dx);
    if(reeds){
     const height=.37+rnd()*.50,lean=(rnd()-.5)*.16;
     push(stalk,[xx,.019,zz],[x(dx+lean),height,zz+.02],.018,.009,col[4],4);
     push(tri,[xx-.02,height*.39,zz],[xx+.032,height*.53,zz],[x(dx+lean+.17),height*.67,zz+.045],col[2],false);
     if(i%3===0)push(orb,x(dx+lean),height,zz+.012,.019,.054,.021,lamp,0,0,5,2);
    }else push(disc,xx,.025,zz,.06+rnd()*.12,.057,col[i%2?1:3],6);
   }
   for(let i=0;i<12;i++){
    const xx=x((rnd()-.5)*1.54),zz=z(.08+rnd()*.85),phase=rnd()*tau,w=.06+rnd()*.13;
    effects.push(t=>{
     const f=Math.sin(t*1.9+phase);if(f<.24)return;
     const q=zz+.019*f;
     quad([xx-w,.029,q],[xx+w,.029,q],[xx+w*.73,.03,q+.028],[xx-w*.89,.03,q+.028],col[f>.72?2:1],false);
    });
   }
  }else{
   for(let i=0;i<12;i++){
    const zz=z((i+.4)/12),xx=(rnd()-.5)*.45,w=.33+rnd()*.18;
    push(quad,[x(xx-w),.029,zz-.11],[x(xx+w*.55),.057,zz-.131],
     [x(xx+w),.077,zz+.061],[x(xx-w*.59),.034,zz+.108],col[i%col.length],false);
    push(tri,[x(xx-w*.59),.034,zz+.108],[x(xx+w),.077,zz+.061],[x(xx+w*.63),.018,zz+.091],col[2],false);
   }
   for(let i=0;i<22;i++){
    const q=.55+rnd()*.52,k=.029+rnd()*.075;
    push(orb,x((i%2?-1:1)*q),.034,z(rnd()),k,k*.59,k*.8,col[i%col.length],rnd()*tau,0,5,3);
   }
  }
 }
 return t=>{for(const effect of effects)effect(t);};
}
