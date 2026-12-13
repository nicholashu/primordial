import {TAU,clamp,length,lerp,mixed,limitToIsland,stepCreature,pickSeed,wrap} from './core.mjs';
import {TRACK,TRACK_END,evolve} from './gait.mjs';
import {DEFAULT,FORMS,PARTS,readSpecimens,saveSpecimen,shuffleSpecimen,specimen} from './creator.mjs';
const canvas=document.querySelector('#scene');
const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
const $=s=>document.querySelector(s);
const ctx=gl?null:canvas.getContext('2d',{alpha:true});
let buffer,program; const u={};
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
if(gl){
program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
attribute vec3 p; attribute vec3 c; varying vec3 col; varying float depth;
uniform vec3 eye,right,up,forward; uniform vec2 scale,pixels;
void main(){vec3 q=p-eye; float z=dot(q,forward); vec2 xy=vec2(dot(q,right),dot(q,up))*scale;
if(z>.2){xy=(floor(xy/z*pixels+.5)/pixels)*z;}
gl_Position=vec4(xy,1.002*z-.19,z);col=c;depth=z;}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float; varying vec3 col; varying float depth;
void main(){vec2 p=mod(gl_FragCoord.xy,2.0); float d=(p.x+2.0*p.y-1.5)*.010;
vec3 fog=vec3(.60,.53,.45);vec3 pix=mix(col,fog, smoothstep(10.,28.,depth)*.63);
gl_FragColor=vec4(clamp(pix+d,0.,1.),1.);}`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
const pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'c');
gl.enableVertexAttribArray(pa);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);
gl.enableVertexAttribArray(ca);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);
for(const k of ['eye','right','up','forward','scale','pixels'])u[k]=gl.getUniformLocation(program,k);
}
const rgb=(i)=>[(i>>16&255)/255,(i>>8&255)/255,(i&255)/255];
const unit=a=>{let d=length(...a)||1;return a.map(v=>v/d)};
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sun=unit([-.45,1,.55]);
const verts=[];
function tri(a,b,c,color,lit=true){
  const n=unit(cross(sub(b,a),sub(c,a)));const l=lit?.87+Math.max(0,dot(n,sun))*.21-Math.max(0,-dot(n,sun))*.19:1;
  const shade=color.map((v,i)=>clamp(v*l+(i===0?.013:0),0,1));
  verts.push(...a,...shade,...b,...shade,...c,...shade);
}
function quad(a,b,c,d,col,lit=true){tri(a,b,c,col,lit);tri(a,c,d,col,lit)}
function position(x,y,z,ox,oy,oz,yaw,tilt=0){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 const py=y*ct-z*st,pz=y*st+z*ct;
 return [ox+x*c+pz*s,oy+py,oz+pz*c-x*s];
}
function orb(x,y,z,rx,ry,rz,col,yaw=0,tilt=0,n=10,l=6){
 const at=(i,j)=>{const t=TAU*i/n,ph=Math.PI*j/l;
 return position(Math.sin(ph)*Math.cos(t)*rx,Math.cos(ph)*ry,Math.sin(ph)*Math.sin(t)*rz,x,y,z,yaw,tilt)};
 for(let j=0;j<l;j++)for(let i=0;i<n;i++){
  const a=at(i,j),b=at(i,j+1),c=at(i+1,j+1),d=at(i+1,j);
  const shade=col.map(v=>v*(.97+((i+j)%3)*.035));
  if(j<l-1)tri(a,c,b,shade);if(j>0)tri(a,d,c,shade);
 }
}
function disc(x,y,z,r,s,col,n=20){
 for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;tri([x,y,z],[x+r*Math.cos(b),y,z+s*Math.sin(b)],[x+r*Math.cos(a),y,z+s*Math.sin(a)],col,false);}
}
function stalk(a,b,ra,rb,col,n=5){
 const axis=unit(sub(b,a)),v=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,axis);
 const p=(q,r,i)=>q.map((x,j)=>x+r*(v[j]*Math.cos(i/n*TAU)+w[j]*Math.sin(i/n*TAU)));
 for(let i=0;i<n;i++){quad(p(a,ra,i),p(b,rb,i),p(b,rb,i+1),p(a,ra,i+1),col);tri(b,p(b,rb,i+1),p(b,rb,i),col);}
}
let seed=5321;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sand=[0xd8b475,0xe0bf82,0xd2a96c,0xe6c487,0xdab579].map(rgb),fol=[0x708047,0x82934e,0x47653d,0xa3a461].map(rgb),stone=[0x95806c,0xb39b7b,0x796c62].map(rgb);
const rings=[0,1.25,2.55,3.55,4.0,4.55]; const island= rings.map((r,i)=>Array.from({length:36},(_,j)=>{
 const t=j*TAU/36,R=(r+(rng()-.5)*Math.min(.26,r/3))*(1+.04*Math.sin(t*3+.7));
 return [Math.cos(t)*R,i===5?-.24:i===4?-.048:i===3?.005:i===0?-.012:(rng()-.5)*.025,Math.sin(t)*R];
}));
const foliage=Array.from({length:50},()=>{let a=rng()*TAU,r=2.3+rng()*1.8;return {x:Math.cos(a)*r,z:Math.sin(a)*r,s:.1+rng()*.24,t:rng(),h:rng()}});
const decor=[[-3.05,-1.5,.31],[-2.8,-1.88,.23],[2.8,1.26,.42],[3.24,1.27,.22],[.9,-3.25,.34],[1.22,-3.3,.16],[-.3,3.56,.23],[-.68,3.39,.31],[-3.6,.2,.18],[2.78,-2,.26]];
const mounds=[[-17,-19,7,4],[-9,-24,6,3.4],[2,-25,7,5],[12,-22,8,3.9],[21,-14,7,3.8],[-22,1,6,3.6],[23,8,7,4.2],[15,18,7,3.1],[-12,19,6,3.4]];
const ripples=Array.from({length:92},()=>{const a=rng()*TAU,r=4.55+rng()*18;return [r*Math.cos(a),r*Math.sin(a),.1+rng()*.7,rng()*TAU]});
const seeds=[{x:-1.6,z:.9},{x:1.75,z:.25},{x:.74,z:-1.78}].map(o=>({...o,found:false}));
const palettes=[[0x8db565,0xe7d783,0x536d4a,0xf2a151],[0xd78776,0xffd8a1,0x8b535b,0xefe080],[0xa691d2,0xe7c3df,0x62618f,0xd9e58d],[0x6db8a3,0xd0df9d,0x4e8c86,0xf2a377]].map(p=>p.map(rgb));
let form=0,pal=0,stretch=.3,wander=false,goal=null,t=0,cycle=0,angle=.28,targetAngle=.28,zoom=1,close=true;
let design=specimen(DEFAULT);
let creature={x:0,z:.1,face:.17,power:0};
let race=null,raceGen=0,raceTime=0,racePhase=0,raceTilt=0,racePaused=false,raceComplete=false,raceReplay=false;
const trackX=x=>x-TRACK_END/2;const keys=new Set();let camera;
const names=FORMS;
const copy=['A curious little amphibian built for a soft landing.','An upright explorer with a little more bounce.','Low to the ground, fast on its little feet.'];
function cameraState(){
 const r=lerp(9.65,3.40,zoom),h=lerp(6.15,2.22,zoom);
 const origin=[creature.x*zoom,lerp(.28,.80,zoom),creature.z*zoom];
 const eye=[origin[0]+Math.sin(angle)*r,h,origin[2]+Math.cos(angle)*r],forward=unit(sub(origin,eye));
 const right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 const aspect=canvas.width/canvas.height;const focal=lerp(2.53,2.22,zoom);return {eye,forward,right,up,scale:[focal/aspect,focal]};
}
function environment(){
 const blue=rgb(0x546e66);quad([-60,-.32,-60],[-60,-.32,60],[60,-.32,60],[60,-.32,-60],blue,false);
 for(let j=0;j<mounds.length;j++){const [x,z,r,h]=mounds[j];orb(x,-.85,z,r,h,r*.6,rgb(j%2?0x627268:0x6e7763),.3*j,0,6,3)}
 for(let j=0;j<ripples.length;j++){const [x,z,w,p]=ripples[j],a=Math.sin(t*.9+p)*.018;const y=-.308;
  const col=j%5===0?0x718a71:j%3===0?0x638274:0x5d796d;
  quad([x-w,y,z+a],[x+w,y,z+a],[x+w*.8,y,z+.032+a],[x-w*.65,y,z+.032+a],rgb(col),false);
 }
 for(let i=1;i<island.length;i++)for(let j=0;j<36;j++){
  const k=(j+1)%36,a=island[i-1][j],b=island[i-1][k],c=island[i][k],d=island[i][j];
  const col=i===5?rgb(j%5===0?0xe4c886:0xc19f68):sand[(i*3+j)%sand.length];
  tri(a,b,c,col);tri(a,c,d,i<5?sand[(i+j+1)%sand.length]:col);
 }
 for(let j=0;j<36;j++){const a=island[5][j],b=island[5][(j+1)%36];let a2=a.map((v,k)=>k===1?-.31:v*1.012),b2=b.map((v,k)=>k===1?-.31:v*1.012);quad(a,a2,b2,b,rgb(j%3===0?0xc8af72:0xa58b5c),false);}
 for(const [x,z,s] of decor){disc(x,.021,z,s*1.35,s*.76,rgb(0xaa915c),8);orb(x,.1,z,s,.18+s*.26,s*.76,stone[Math.round(Math.abs(x)*3)%3],x,0,7,4);}
 for(const g of foliage){
  const {x,z,s,t:k,h}=g;if(Math.hypot(x,z)>4.1)continue;const c=fol[Math.floor(k*4)];
  if(k<.13){stalk([x,.01,z],[x+s*.1,s*.85,z],s*.1,s*.067,rgb(0xc6af6b));orb(x+s*.1,s*.8,z,s*.52,s*.22,s*.43,rgb(h>.55?0xe6965c:0xe5b467),0,0,6,4);}
  else for(let i=0;i<4;i++){const a=(i+2*k)*1.7,dx=Math.cos(a)*s*.45,dz=Math.sin(a)*s*.45,y=s*(.45+i*.17);tri([x-dz*.26,.018,z+dx*.26],[x+dz*.26,.018,z-dx*.26],[x+dx,y,z+dz],c,false);}
 }
 if(race){
  const colors=[0xbb965d,0x8a8462,0xaa9d87].map(rgb);
  TRACK.forEach((segment,i)=>{const a=trackX(segment.at),b=trackX(segment.end);
   quad([a,.043,-.48],[a,.043,.48],[b,.043,.48],[b,.043,-.48],colors[i],false);
   for(const z of [-.49,.43])quad([a,.047,z],[a,.047,z+.063],[b,.047,z+.063],[b,.047,z],rgb(0xeccd87),false);
   for(let j=1;j<5;j++){const xx=a+(b-a)*j/5,zz=-.31+j%3*.30;disc(xx,.049,zz,.041+i*.01,.027,stone[i],5);}
  });
  for(const at of [0,TRACK_END]){const x=trackX(at);
   stalk([x,.06,-.61],[x,.60,-.61],.035,.026,backTrack());
   stalk([x,.06,.59],[x,.60,.59],.035,.026,backTrack());
   stalk([x,.54,-.61],[x,.54,.59],.031,.031,rgb(0xf8d182));
  }
 }
 for(let i=0;i<3;i++){if(race)break;const o=seeds[i];if(o.found)continue;
  const b=.34+.12*Math.sin(t*2.3+i);disc(o.x,.027,o.z,.24,.19,rgb(0xc9a459),10);
  orb(o.x,b,o.z,.107,.17,.107,rgb(0xffd765),t*2,0,5,4);orb(o.x,b,o.z,.052,.09,.052,rgb(0xfff8a7),-t,0,5,4);
  for(let k=0;k<3;k++){const a=t*1.8+k*TAU/3;orb(o.x+Math.cos(a)*.23,b-.04+k*.07,o.z+Math.sin(a)*.23,.021,.026,.021,rgb(0xfff0a0),0,0,4,3);}
 }
}
const backTrack=()=>rgb(0x705b45);
function drawCreature(){
 const {x,z,face:p,power}=creature;const [coat,belly,back,petal]=palettes[pal];
 const step=Math.sin(race?racePhase:cycle),gait=power>0?.09*power*Math.abs(step):0;
 const tall=form===1?1.26:form===2?.79:1,wide=form===1?.88:form===2?1.13:1;
 const footLen=.10+stretch*.31,base=.66+(stretch-.3)*.35, b=(base+gait+.022*Math.sin(t*2.5))*tall;
 const focal=(u,v,w)=>position(u,v,w,x,0,z,p,race?raceTilt:0);
 const shape=(u,v,w,rx,ry,rz,c,tilt=0,n=10,l=6)=>{const q=focal(u,v,w);orb(...q,rx,ry,rz,c,p,tilt,n,l);};
 disc(x,.035,z,.67*wide,.50,rgb(0xa99760),14);
 for(const side of [-1,1]){
  const w=step*side*power;
  const bend=(i)=>{let hx=side*(.37+i*.06)*wide,hz=.13-i*.49,idx=.17-i*.37;
   const lift=Math.max(0,w*(i?-1:1))*.18;
   const a=focal(hx,b-.16,hz),q=focal(hx+side*footLen*.48,.16+lift,hz+w*.095),f=focal(hx+side*footLen*.65,.115+lift,idx+w*.24);
   stalk(a,q,.114,.087,back,6);stalk(q,f,.087,.062,coat,6);
   orb(...f,.17,.099,.225,coat,p,0,8,4);
   for(let j=-1;j<=1;j++)shape(hx+side*footLen*.65+j*.081,.09+lift,idx+w*.24+.151-(j===0?0:.023),.066,.055,.092,mixed(coat,belly,.29),0,6,4);
  };
  bend(0);if(form!==1)bend(1);
 }
 if(form===2)for(const side of [-1,1]){const a=focal(side*.42,b-.08,-.47),q=focal(side*.65,.17,-.72+step*power*.12);stalk(a,q,.085,.047,back,5);orb(...q,.12,.075,.145,coat,p,0,7,4);}
 shape(0,b,-.13,.58*wide,.44*tall,.67,coat,-.12,12,7);
 shape(0,b-.18,.19,.47*wide,.28*tall,.36,belly,.01,12,6);
 const faceY=b+.14*tall,faceZ=.30,M=design.head;
 const atHead=(u,v,w)=>focal(u*M,faceY+(v-faceY)*M,faceZ+(w-faceZ)*M);
 const H=(u,v,w,rx,ry,rz,c,tilt=0,n=10,l=6)=>{
  const q=atHead(u,v,w);orb(...q,rx*M,ry*M,rz*M,c,p,tilt,n,l);
 };
 H(0,faceY,faceZ,.54*wide,.38*tall,.45,coat,0,12,7);
 H(0,faceY-.167,faceZ+.22,.42*wide,.20,.24,mixed(coat,belly,.62),0,12,6);
 const blink=(t%5.3)>4.97&&t%5.3<5.09;
 const cyclops=design.eyes==='Cyclops',sleepy=design.eyes==='Sleepy';
 for(const s of cyclops?[0]:[-1,1]){
  const ex=s*.274*wide,ey=faceY+.206*tall+(cyclops?.018:0),ez=faceZ+(cyclops?.36:.28),es=cyclops?1.38:1;
  H(ex,ey-.025,ez-.095,.215*es,.222*es,.199,coat,0,10,6);
  H(ex,ey,ez,.177*es,(blink?.037:sleepy?.104:.171)*es,.135,rgb(0xffedaf),s*.15*(sleepy?1:0),11,6);
  H(ex+.013,ey-.008,ez+.1,.101*es,(blink?.015:sleepy?.078:.129)*es,.056,rgb(0x221f29),0,11,7);
  if(!blink){H(ex-.02,ey+(sleepy?.015:.037),ez+.15,.034*es,.036*es,.017,rgb(0xfffaf0),0,7,4);H(ex+.042,ey-.052,ez+.14,.013,.017,.012,rgb(0xafbab3),0,6,4);}
  if(sleepy&&!blink)H(ex,ey+.10,ez+.039,.171,.039,.055,coat,.17*s,9,4);
 }
 for(const s of [-1,1]){
  if(design.marks==='Freckles'){
   H(s*.368*wide,faceY-.093,faceZ+.307,.071,.040,.025,petal,0,8,4);
   for(let i=0;i<2;i++)H(s*(.35+i*.056)*wide,faceY-.15+i*.029,faceZ+.351-i*.06,.020,.016,.023,back,0,6,3);
  }else if(design.marks==='Stripe'){
   H(s*.39*wide,faceY-.072,faceZ+.291,.108,.034,.041,petal,.12*s,8,4);
   H(s*.35*wide,faceY-.131,faceZ+.325,.087,.022,.027,back,.15*s,7,4);
  }
  H(s*.090,faceY-.112,faceZ+.414,.027,.019,.013,back,0,6,4);
  const root=atHead(s*.35*wide,faceY+.24,faceZ-.15);
  if(design.crest==='Sprouts'){
   const end=atHead(s*.49*wide,faceY+.56+(form===1?.22:0)+.027*Math.sin(t*3+s),faceZ-.22);
   stalk(root,end,.068*M,.035*M,back,6);orb(...end,.135*M,.073*M,.109*M,petal,p+s*.35,.36*s,8,5);
   if(form===1){const branch=atHead(s*.30,faceY+.70,faceZ-.26);stalk(end,branch,.028*M,.012*M,coat,5);orb(...branch,.115*M,.055*M,.075*M,belly,p,s*.4,7,4);}
  }else if(design.crest==='Fins'){
   const left=atHead(s*.39*wide,faceY+.10,faceZ-.12);
   const top=atHead(s*.75*wide,faceY+.46,faceZ-.13);
   const mid=atHead(s*.75*wide,faceY+.20,faceZ-.19);
   const bottom=atHead(s*.49*wide,faceY+.05,faceZ-.14);
   quad(left,top,mid,bottom,petal,false);stalk(left,top,.042*M,.018*M,back,5);stalk(left,mid,.029*M,.012*M,coat,5);
  }else if(design.crest==='Antlers'){
   const elbow=atHead(s*.54*wide,faceY+.57,faceZ-.22);
   const tip=atHead(s*.68*wide,faceY+.82,faceZ-.25);
   const branch=atHead(s*.41*wide,faceY+.76,faceZ-.24);
   stalk(root,elbow,.074*M,.050*M,back,6);stalk(elbow,tip,.050*M,.022*M,belly,6);stalk(elbow,branch,.044*M,.018*M,belly,6);
  }
 }
 const my=faceY-.212,mz=faceZ+.414;
 stalk(atHead(-.122,my+.02,mz),atHead(-.054,my-.012,mz+.015),.015*M,.015*M,back,5);
 stalk(atHead(-.055,my-.012,mz+.015),atHead(.055,my-.012,mz+.015),.015*M,.015*M,back,5);
 stalk(atHead(.055,my-.012,mz+.015),atHead(.122,my+.02,mz),.015*M,.015*M,back,5);
 if(design.marks==='Freckles')for(let i=0;i<3;i++)shape((i%2?1:-1)*(.16+i*.025),b+.34-i*.045,-.38-i*.085,.091,.054,.108,back,0,7,4);
 if(design.marks==='Stripe')shape(0,b+.38,-.28,.11,.035,.36,petal,-.26,9,5);
 if(design.tail==='Bud'){const tail=focal(0,b-.11,-.79);orb(...tail,.235,.15,.287,coat,p,-.39,9,6);}
 else if(design.tail==='Fin'){
  const base=focal(0,b-.11,-.64),tip=focal(0,b-.07,-1.18);
  stalk(base,tip,.17,.077,back,7);
  for(const side of [-1,1]){const end=focal(side*.34,b+.12,-1.30),mid=focal(side*.23,b-.18,-1.24);tri(tip,end,mid,petal,false);stalk(tip,end,.05,.022,coat,6);}
 }else if(design.tail==='Stinger'){
  const base=focal(0,b-.06,-.61),elbow=focal(0,b+.22,-.97),tip=focal(0,b+.44,-1.08);
  stalk(base,elbow,.12,.082,back,7);stalk(elbow,tip,.084,.041,coat,7);orb(...tip,.13,.13,.16,petal,p,0,8,5);
 }
}
function softwareDraw(){
 const w=canvas.width,h=canvas.height,pro=[];
 ctx.clearRect(0,0,w,h);
 const horizon=(1-camera.scale[1]*camera.up[2]/camera.forward[2])*h*.5;
 ctx.fillStyle='#546e66';ctx.fillRect(0,Math.max(0,horizon),w,h);
 const a=camera;
 for(let i=36;i<verts.length;i+=18){
  const q=[];let depth=0;
  for(let j=0;j<18;j+=6){const v=[verts[i+j]-a.eye[0],verts[i+j+1]-a.eye[1],verts[i+j+2]-a.eye[2]],z=dot(v,a.forward);
   if(z<=.20)break;
   q.push([Math.round((1+dot(v,a.right)*a.scale[0]/z)*w*.5),Math.round((1-dot(v,a.up)*a.scale[1]/z)*h*.5)]);depth+=z;
  }
  if(q.length<3)continue;
  const area=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);
  if(Math.abs(area)<1)continue;
  const mix=clamp((depth/3-10)/18,0,1)*.62;
  const col=mixed(verts.slice(i+3,i+6),[.60,.53,.45],mix).map(x=>Math.round(255*x));
  pro.push({q,depth,col});
 }
 pro.sort((a,b)=>b.depth-a.depth);
 ctx.lineJoin='round';ctx.lineWidth=.66;
 for(const {q,col} of pro){const style='rgb('+col.join(',')+')';ctx.strokeStyle=ctx.fillStyle=style;ctx.beginPath();ctx.moveTo(...q[0]);ctx.lineTo(...q[1]);ctx.lineTo(...q[2]);ctx.closePath();ctx.fill();ctx.stroke();}
}
function render(){
 camera=cameraState();
 verts.length=0;environment();drawCreature();
 if(!gl){softwareDraw();return;}
 gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const {eye,right,up,forward,scale}=camera;
 for(const [key,val] of Object.entries({eye,right,up,forward}))gl.uniform3fv(u[key],val);
 gl.uniform2fv(u.scale,scale);gl.uniform2f(u.pixels,canvas.width*.54,canvas.height*.54);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
}
function resize(){
 const b=canvas.getBoundingClientRect(),w=Math.round(clamp(b.width*.78,280,650)),h=Math.round(w*b.height/Math.max(1,b.width));
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
}
new ResizeObserver(resize).observe(canvas);
const moves=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'];const has=(a,b)=>keys.has(a)||keys.has(b);
const messages=['Find the three glow seeds.','One seed! Two more to find.','Two seeds! One more to find.','All three seeds found. Nice work!'];
function setClose(v){close=v;$('#view').setAttribute('aria-pressed',String(v));$('#view').textContent=v?'◎ Close-up':'◎ Habitat';}
function wanderMode(value){if(value)setClose(false);wander=value;goal=null;$('#wander').setAttribute('aria-pressed',String(wander));$('#wander').innerHTML=wander?'<span>■</span> Take control':'<span>▶</span> Let it wander';$('#mode').textContent=wander?'AUTONOMOUS WALK':'HABITAT 01';}
function resetSeeds(){seeds.forEach(s=>s.found=false);$('#seeds').textContent='◇ ◇ ◇';$('#status').textContent=messages[0];}
function showTrialLog(){
 const shown=raceComplete?6:raceGen;
 const cells=Array.from({length:6},(_,i)=>{
  const v=i<shown?race.trials[i]:null;
  const d=document.createElement('div');
  d.className='trial-chip'+(v&&v.kept?' best':'')+(i===raceGen&&!raceComplete?' current':'');
  d.textContent='G'+String(i+1).padStart(2,'0')+(v?(v.kept?' ↑':' ·'):'');
  const score=document.createElement('b');score.textContent=v?Math.round(v.score)+(v.finish?' ✓':''):'—';d.append(score);return d;
 });
 $('#trial-log').replaceChildren(...cells);
}
function setRaceControls(on){
 for(const el of document.querySelectorAll('[data-form],[data-part],#head-range,#stride,#wander,#shuffle-specimen,#reset-specimen,#load-specimen'))el.disabled=on;
 if(!on)$('#load-specimen').disabled=!$('#saved-specimens').value;
 $('#trial-step').hidden=!on||raceComplete;$('#trial-reset').hidden=!on;
 $('#trial-replay').disabled=!on||!raceComplete;
}
function setTrial(){
 raceTime=0;racePhase=0;raceTilt=0;racePaused=false;
 const n=(raceReplay?race.winner.gen:raceGen+1);
 $('#trial-index').textContent=String(n).padStart(2,'0')+' / 06';
 $('#trial-step').textContent='Pause';
 $('#mode').textContent=(raceReplay?'REPLAY':'TRIAL')+' / G'+String(n).padStart(2,'0');
 $('#status').textContent=raceReplay?'Replaying the winning gait.':'Testing the next gait on the same course.';
 $('#trial-note').textContent=raceReplay?'Winner replay.':'Generation '+n+' is on the course.';
 showTrialLog();
}
function beginTrial(){
 wanderMode(false);setClose(false);targetAngle=.10;keys.clear();
 race=evolve({form,stride:stretch});raceGen=0;raceComplete=false;raceReplay=false;creature={x:trackX(0),z:0,face:Math.PI/2,power:0};
 setRaceControls(true);setTrial();
 if(window.innerWidth<700)canvas.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
function endTrial(){
 race=null;raceComplete=false;raceReplay=false;raceTilt=0;setRaceControls(false);
 creature={x:0,z:.1,face:.17,power:0};setClose(true);resetSeeds();$('#mode').textContent='HABITAT 01';
 showEmpty();$('#trial-distance').textContent='0.00 m';$('#trial-index').textContent='01 / 06';$('#trial-marker').style.left='0%';$('#trial-best').textContent='—';$('#trial-ground').textContent='Packed sand';
 $('#trial-note').textContent='Try your creature as it is, then change its leg length and run again. Distance, slipping and balance all count.';
}
function showEmpty(){const log=$('#trial-log');log.replaceChildren(...Array.from({length:6},(_,i)=>{const d=document.createElement('div');d.className='trial-chip';d.textContent='G0'+(i+1)+' / —';return d;}));}
function updateTrial(dt){
 if(raceComplete||racePaused)return;
 raceTime+=dt*2.75;
 const run=raceReplay?race.winner:race.trials[raceGen],frames=run.frames;
 const i=Math.min(frames.length-1,Math.floor(raceTime*30)),a=frames[i],b=frames[i+1]||a;
 const progress=clamp((raceTime-a.t)*30,0,1),distance=lerp(a.x,b.x,progress);
 creature.x=trackX(distance);creature.z=lerp(a.tilt,b.tilt,progress)*.22;creature.face=Math.PI/2;creature.power=clamp(lerp(a.v,b.v,progress)*1.7,0,1);
 raceTilt=lerp(a.tilt,b.tilt,progress);racePhase=lerp(a.phase,b.phase,progress);
 $('#trial-distance').textContent=distance.toFixed(2)+' m';
 $('#trial-ground').textContent=a.ground;
 $('#trial-marker').style.left=(100*distance/TRACK_END).toFixed(1)+'%';
 if(raceTime<run.time+.45)return;
 if(!raceReplay)$('#trial-best').textContent=Math.round(run.bestScore);
 if(!raceReplay&&raceGen<5){raceGen++;setTrial();return;}
 raceComplete=true;creature.power=0;setRaceControls(true);showTrialLog();
 $('#mode').textContent='TRIAL COMPLETE';
 $('#status').textContent='Best gait: generation '+race.winner.gen+'.';
 const change=Math.round(race.winner.score)-Math.round(race.trials[0].score);
 $('#trial-note').textContent='Generation '+race.winner.gen+' scored '+Math.round(race.winner.score)+' (+'+change+' vs. the starting gait). '+(race.winner.finish?'It finished the course in '+race.winner.time.toFixed(1)+' s.':'It reached '+race.winner.distance.toFixed(2)+' m.');
}
function update(dt){
 t+=dt;zoom=lerp(zoom,close?1:0,Math.min(1,dt*5));angle+=wrap(targetAngle-angle)*Math.min(1,dt*6);
 if(race){updateTrial(dt);return;}
 const v=Number(has('ArrowRight','d'))-Number(has('ArrowLeft','a')),w=Number(has('ArrowUp','w'))-Number(has('ArrowDown','s'));
 let dx=v*Math.cos(angle)-w*Math.sin(angle),dz=-v*Math.sin(angle)-w*Math.cos(angle);
 if(v||w){if(close)setClose(false);if(wander)wanderMode(false);goal=null;}
 else{
  if(wander&&!goal){const near=seeds.filter(x=>!x.found).sort((a,b)=>length(a.x-creature.x,a.z-creature.z)-length(b.x-creature.x,b.z-creature.z))[0];if(near)goal=[near.x,near.z];}
  if(goal){dx=goal[0]-creature.x;dz=goal[1]-creature.z;if(length(dx,dz)<.075){dx=0;dz=0;goal=null;}}
 }
 creature=stepCreature(creature,dx,dz,dt,(form===2?1.65:1.29)+stretch*.7);
 cycle+=dt*(7+stretch*4)*creature.power;
 const picked=pickSeed(seeds,creature.x,creature.z);
 if(picked!==-1){seeds[picked].found=true;if(wander)goal=null;const n=seeds.filter(o=>o.found).length;
  $('#seeds').textContent=Array.from({length:3},(_,i)=>i<n?'◆':'◇').join(' ');$('#status').textContent=messages[n];
  if(n===3){if(wander)wanderMode(false);$('#mode').textContent='HABITAT COMPLETE';}
 }
}
window.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(!moves.includes(k))return;e.preventDefault();keys.add(k);});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{
 const key=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(key));
});
canvas.addEventListener('pointerup',e=>{
 if(race)return;
 const rect=canvas.getBoundingClientRect();if(!camera)return;
 const xx=((e.clientX-rect.left)/rect.width*2-1)/camera.scale[0],yy=(1-(e.clientY-rect.top)/rect.height*2)/camera.scale[1];
 const dir=camera.forward.map((v,i)=>v+camera.right[i]*xx+camera.up[i]*yy);
 if(dir[1]>=-.05)return;const at=-(camera.eye[1]-.02)/dir[1];
 if(wander)wanderMode(false);if(close)setClose(false);goal=limitToIsland(camera.eye[0]+dir[0]*at,camera.eye[2]+dir[2]*at);
});
$('#view').addEventListener('click',()=>setClose(!close));
$('#camera').addEventListener('click',()=>{targetAngle+=Math.PI/4;});
$('#wander').addEventListener('click',()=>{if(!wander&&seeds.every(s=>s.found))resetSeeds();wanderMode(!wander);});
function choose(attr,value){document.querySelectorAll(`[${attr}]`).forEach(x=>x.setAttribute('aria-pressed',String(Number(x.getAttribute(attr))===value)));}
let db;try{db=window.localStorage;}catch{}let collection=readSpecimens(db),editingId='';
function updateCollection(){
 const sel=$('#saved-specimens');sel.replaceChildren();
 if(!collection.length)sel.add(new Option('No saved creatures',''));
 else for(const item of collection)sel.add(new Option(item.design.name,item.id));
 if(editingId)sel.value=editingId;
 $('#load-specimen').disabled=!sel.value||!!race;
}
function showDesign(raw,inspect=false){
 design=specimen(raw);({form,pal,stride:stretch}=design);
 choose('data-form',form);choose('data-pal',pal);
 for(const b of document.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',String(design[b.dataset.part]===b.dataset.value));
 $('#stride').value=Math.round(stretch*100);$('#strideVal').textContent=stretch<.4?'SHORT':stretch<.7?'MEDIUM':'LONG';
 $('#head-range').value=Math.round(design.head*100);$('#head-val').textContent=Math.round(design.head*100)+'%';
 $('#species').textContent=design.name||names[form];$('#speciesCopy').textContent=copy[form];$('#speciesNo').textContent=String(form+1).padStart(3,'0');
 $('#specimen-name').value=design.name;
 if(inspect&&!race){if(wander)wanderMode(false);setClose(true);}
}
function updateDesign(patch,inspect=true){showDesign({...design,name:$('#specimen-name').value,...patch},inspect);}
function makerTab(value){
 for(const b of document.querySelectorAll('[data-maker-tab]'))b.setAttribute('aria-pressed',String(b.dataset.makerTab===value));
 for(const section of document.querySelectorAll('[data-maker-panel]'))section.hidden=section.dataset.makerPanel!==value;
}
for(const b of document.querySelectorAll('[data-maker-tab]'))b.addEventListener('click',()=>makerTab(b.dataset.makerTab));
$('#stride').addEventListener('input',e=>updateDesign({stride:Number(e.target.value)/100}));
$('#head-range').addEventListener('input',e=>updateDesign({head:Number(e.target.value)/100}));
for(const b of document.querySelectorAll('[data-form]'))b.addEventListener('click',()=>updateDesign({form:Number(b.dataset.form)}));
for(const b of document.querySelectorAll('[data-pal]'))b.addEventListener('click',()=>updateDesign({pal:Number(b.dataset.pal)}));
for(const b of document.querySelectorAll('[data-part]'))b.addEventListener('click',()=>{
 const {part,value}=b.dataset;if(PARTS[part]?.includes(value))updateDesign({[part]:value});
});
$('#specimen-name').addEventListener('input',e=>{$('#species').textContent=specimen({name:e.target.value}).name||names[form];});
$('#saved-specimens').addEventListener('change',e=>{$('#load-specimen').disabled=!e.target.value||!!race;});
$('#load-specimen').addEventListener('click',()=>{
 const item=collection.find(o=>o.id===$('#saved-specimens').value);
 if(!item||race)return;editingId=item.id;showDesign(item.design,true);$('#creator-status').textContent='Loaded '+item.design.name+'.';
});
$('#save-specimen').addEventListener('click',()=>{
 if(!editingId&&collection.length>=8){$('#creator-status').textContent='Collection full. Load a creature to update it.';return;}
 const id=editingId||(crypto.randomUUID?.()||Date.now().toString(36));
 try{
  collection=saveSpecimen(db,collection,{...design,name:$('#specimen-name').value},id);
  editingId=id;showDesign(collection[0].design,false);updateCollection();$('#creator-status').textContent='Saved '+collection[0].design.name+' on this browser.';
 }catch{$('#creator-status').textContent='This browser blocked local saving.';}
});
$('#shuffle-specimen').addEventListener('click',()=>{editingId='';showDesign(shuffleSpecimen(),true);$('#creator-status').textContent='New random creature. Save it if you like it.';});
$('#reset-specimen').addEventListener('click',()=>{editingId='';showDesign(DEFAULT,true);makerTab('shape');$('#creator-status').textContent='Reset. Your saved creatures are unchanged.';});
updateCollection();showDesign(DEFAULT);
showEmpty();
$('#trial-start').addEventListener('click',beginTrial);
$('#trial-reset').addEventListener('click',endTrial);
$('#trial-step').addEventListener('click',()=>{racePaused=!racePaused;$('#trial-step').textContent=racePaused?'Resume':'Pause';});
$('#trial-replay').addEventListener('click',()=>{raceComplete=false;raceReplay=true;setRaceControls(true);setTrial();});
let last=performance.now();function frame(now){const dt=clamp((now-last)/1000,0,.045);last=now;update(dt);render();requestAnimationFrame(frame);}
resize();render();document.body.dataset.ready='true';document.body.dataset.renderer=gl?'webgl':'software';requestAnimationFrame(frame);
