import {TAU,clamp,length,lerp,mixed,limitToIsland,stepCreature,pickSeed,wrap,dragTurn} from './core.mjs';
import {TRACK,TRACK_END,evolve} from './gait.mjs';
import {drawReferenceWobblet} from './wobblet.mjs';
import {curveInverse,drawCurve} from './crt.mjs';
import {DEFAULT,FORMS,PARTS,readSpecimens,saveSpecimen,shuffleSpecimen,specimen} from './creator.mjs';
const screenCanvas=document.querySelector('#scene');
const frameContext=screenCanvas.getContext('2d');
const noiseTile=document.createElement('canvas');
noiseTile.width=noiseTile.height=43;
{
 const n=noiseTile.getContext('2d');let k=0x4570119;
 for(let y=0;y<43;y++)for(let x=0;x<43;x++){
  k=(Math.imul(k,1664525)+1013904223)>>>0;
  const l=k>>>24;
  n.fillStyle=l%4===0?'rgba(35,18,74,.13)':l%4===1?'rgba(253,173,100,.12)':l%4===2?'rgba(173,122,186,.075)':'rgba(255,243,200,.055)';
  n.fillRect(x,y,1,1);
 }
}
function displayScene(){
 drawCurve(frameContext,canvas,crt);
 frameContext.save();frameContext.globalCompositeOperation='source-atop';frameContext.fillStyle=frameContext.createPattern(noiseTile,'repeat');frameContext.fillRect(0,0,screenCanvas.width,screenCanvas.height);frameContext.restore();
}
const canvas=document.createElement('canvas');
const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
const $=s=>document.querySelector(s);
const ctx=gl?null:canvas.getContext('2d',{alpha:true});
let buffer,program,creaturePaint; const u={};
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
if(gl){
program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
attribute vec3 p; attribute vec3 c; varying vec3 col; varying float depth; varying vec3 point;
uniform vec3 eye,right,up,forward; uniform vec2 scale,pixels;
void main(){vec3 q=p-eye; float z=dot(q,forward); vec2 xy=vec2(dot(q,right),dot(q,up))*scale;
if(z>.2){xy=(floor(xy/z*pixels+.5)/pixels)*z;}
gl_Position=vec4(xy,1.002*z-.19,z);col=c;depth=z;point=p;}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float; varying vec3 col; varying float depth; varying vec3 point;
uniform float painted,marks,bodyLevel;
uniform vec4 pose;
uniform vec2 modelSize;
uniform vec3 marking;
float grain(vec3 q){return fract(sin(dot(q,vec3(17.17,63.35,81.43)))*3637.63);}
void main(){vec2 p=mod(gl_FragCoord.xy,2.0); float d=(p.x+2.0*p.y-1.5)*.009;
vec3 localCol=col;
if(painted>.5){
 vec2 xz=point.xz-pose.xy;
 vec3 v=vec3((xz.x*pose.z-xz.y*pose.w)/modelSize.x,point.y/modelSize.y,(xz.x*pose.w+xz.y*pose.z)/modelSize.x);
 vec3 q=(floor(v*43.)+.50)/43.;
 float n=grain(floor(v*53.));
 float field=sin(q.x*10.+sin(q.z*7.))*0.47+cos(q.z*10.+q.y*11.)*0.40+sin(q.y*12.-q.x*11.+q.z*4.)*.31;
 float top=step(bodyLevel-.24,q.y);
 float back=1.-step(.60,q.z);
 float paint=step(.20,field+.19*(n-.5))*top*mix(.36,1.,back);
 // Small irregular pigment islands, with a two-tone rim. Keep dark pupil pixels clean.
 float rim=step(.12,field+.19*(n-.5))*top*mix(.36,1.,back);
 float skinMask=smoothstep(.30,.59,col.r);
 float shade=clamp(max(col.r,col.g)*1.06,.56,1.04);
 localCol=mix(localCol,marking*shade,(.69*paint+.15*rim)*marks*skinMask);
 localCol+=(n-.52)*.055*skinMask;
}
vec3 fog=vec3(.60,.53,.45);vec3 pix=mix(localCol,fog,smoothstep(10.,28.,depth)*.63);
gl_FragColor=vec4(clamp(pix+d,0.,1.),1.);}`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
const pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'c');
gl.enableVertexAttribArray(pa);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);
gl.enableVertexAttribArray(ca);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);
for(const k of ['eye','right','up','forward','scale','pixels','painted','marks','bodyLevel','pose','modelSize','marking'])u[k]=gl.getUniformLocation(program,k);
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
const sand=[0x8f954e,0x8f9b54,0x7c8947,0xa3a859,0x8f9751].map(rgb),fol=[0x688c43,0x9eb54f,0x466b4d,0xb4aa5c].map(rgb),stone=[0x82779d,0xa390b6,0x655679].map(rgb);
const rings=[0,1.25,2.55,3.55,4.0,4.55]; const island= rings.map((r,i)=>Array.from({length:36},(_,j)=>{
 const t=j*TAU/36,R=(r+(rng()-.5)*Math.min(.26,r/3))*(1+.04*Math.sin(t*3+.7));
 return [Math.cos(t)*R,i===5?-.24:i===4?-.048:i===3?.005:i===0?-.012:(rng()-.5)*.025,Math.sin(t)*R];
}));
const foliage=Array.from({length:50},()=>{let a=rng()*TAU,r=2.3+rng()*1.8;return {x:Math.cos(a)*r,z:Math.sin(a)*r,s:.1+rng()*.24,t:rng(),h:rng()}});
const decor=[[-3.05,-1.5,.31],[-2.8,-1.88,.23],[2.8,1.26,.42],[3.24,1.27,.22],[.9,-3.25,.34],[1.22,-3.3,.16],[-.3,3.56,.23],[-.68,3.39,.31],[-3.6,.2,.18],[2.78,-2,.26]];
const mounds=[[-17,-19,7,4],[-9,-24,6,3.4],[2,-25,7,5],[12,-22,8,3.9],[21,-14,7,3.8],[-22,1,6,3.6],[23,8,7,4.2],[15,18,7,3.1],[-12,19,6,3.4]];
const ripples=Array.from({length:92},()=>{const a=rng()*TAU,r=4.55+rng()*18;return [r*Math.cos(a),r*Math.sin(a),.1+rng()*.7,rng()*TAU]});
const seeds=[{x:-1.6,z:.9},{x:1.75,z:.25},{x:.74,z:-1.78}].map(o=>({...o,found:false}));
const paletteDefs=[
 [0x8db565,0xe7d783,0x536d4a,0xf2a151,'Fern','#8fab64'],
 [0xd78776,0xffd8a1,0x8b535b,0xefe080,'Coral','#e5816b'],
 [0xa691d2,0xe7c3df,0x62618f,0xd9e58d,'Iris','#a26dcc'],
 [0x6db8a3,0xd0df9d,0x4e8c86,0xf2a377,'Lagoon','#6ea99c'],
 [0xefc58f,0xffdc9a,0x7174ab,0xd981a4,'Spore','#ecbf80'],
 [0xd481b6,0xecc8c5,0x895d9d,0xbfe876,'Bloom','#cf749f'],
 [0x8bacdc,0xd7d8ef,0x595688,0xe9a389,'Dusk','#6886c4'],
 [0xe5aa69,0xffd48e,0x765f9f,0xee847d,'Ember','#dfa36b'],
];
const palettes=paletteDefs.map(p=>p.slice(0,4).map(rgb));
for(const sectionId of ['#quick-colours','#full-colours']){
 const field=document.createElement('fieldset'), legend=document.createElement('legend'),row=document.createElement('div');
 legend.textContent='COLOUR';row.className='swatches';field.append(legend,row);
 [4,2,5,1,7,0,3,6].forEach((i)=>{const item=paletteDefs[i];const b=document.createElement('button');b.type='button';b.className='sw';b.dataset.pal=String(i);b.style.setProperty('--sw',i===4?'#9a6bd0':item[5]);b.title=item[4];b.setAttribute('aria-label',item[4]);b.setAttribute('aria-pressed',String(i===4));row.append(b);});$(sectionId).append(field);
}
const LAB_POSE=1.34;
let labHeading=LAB_POSE,labTarget=LAB_POSE,spinPointer=null;
let form=3,pal=4,stretch=.59,wander=false,goal=null,t=0,cycle=0,angle=.28,targetAngle=.28,zoom=1,close=true;
let design=specimen(DEFAULT),screen='lab',crt=true;
let creature={x:0,z:.1,face:.17,power:0};
let walkMeters=0,ridge=false,hudTick=0,bestGen=0,bestScore=0;
let race=null,raceGen=0,raceTime=0,racePhase=0,raceTilt=0,racePaused=false,raceComplete=false,raceReplay=false;
const trackX=x=>x-TRACK_END/2;const keys=new Set();let camera;
const names=FORMS;
const copy=['A curious little amphibian built for a soft landing.','An upright explorer with a little more bounce.','Low to the ground, fast on its little feet.','A big-eyed little quadruped from the Violet Flats.'];
function cameraState(){
 const lab=screen==='lab',play=screen==='play',portrait=matchMedia('(max-width:780px) and (orientation:portrait)').matches;
 const r=lab?(portrait?5.17:4.82):play?5.25:lerp(9.65,4.1,zoom),h=lab?2.17:play?1.98:lerp(6.15,2.50,zoom);
 const follow=play?.79:zoom;
 const origin=lab?[portrait?0:1.26,portrait?.94:1.04,0]:[creature.x*follow,play?(portrait?1.64:1.27):lerp(.28,.8,zoom),creature.z*follow];
 const eye=[(lab?0:origin[0])+Math.sin(angle)*r+(lab&&!portrait?.81:0),h,origin[2]+Math.cos(angle)*r],forward=unit(sub(origin,eye));
 const right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 const aspect=canvas.width/canvas.height;const baseFocal=lab?(portrait?2.27:2.51):play?2.35:lerp(2.53,2.22,zoom);
 const focal=baseFocal*(play?clamp(aspect/.87,.52,1):lab&&portrait?clamp(aspect/1.10,.60,1):1);return {eye,forward,right,up,scale:[focal/aspect,focal]};
}
function environment(){
 const painted=screen==='play'&&document.body.dataset.valley==='on';
 const blue=rgb(0x455788);if(!painted){quad([-60,-.32,-60],[-60,-.32,60],[60,-.32,60],[60,-.32,-60],blue,false);
 if(!painted)for(let j=0;j<mounds.length;j++){const [x,z,r,h]=mounds[j];orb(x,-.85,z,r,h,r*.6,rgb(j%2?0x68568c:0x776495),.3*j,0,6,3)}
 if(!painted)for(let j=0;j<ripples.length;j++){const [x,z,w,p]=ripples[j],a=Math.sin(t*.9+p)*.018;const y=-.308;
  const col=j%5===0?0x8297be:j%3===0?0x697eaa:0x586d97;
  quad([x-w,y,z+a],[x+w,y,z+a],[x+w*.8,y,z+.032+a],[x-w*.65,y,z+.032+a],rgb(col),false);
 }
 for(let i=1;i<island.length;i++)for(let j=0;j<36;j++){
  const k=(j+1)%36,a=island[i-1][j],b=island[i-1][k],c=island[i][k],d=island[i][j];
  const col=i===5?rgb(j%5===0?0xa59c5d:0x777448):sand[(i*3+j)%sand.length];
  tri(a,b,c,col);tri(a,c,d,i<5?sand[(i+j+1)%sand.length]:col);
 }
 for(let j=0;j<36;j++){const a=island[5][j],b=island[5][(j+1)%36];let a2=a.map((v,k)=>k===1?-.31:v*1.012),b2=b.map((v,k)=>k===1?-.31:v*1.012);quad(a,a2,b2,b,rgb(j%3===0?0x837486:0x6b5e7d),false);}
 for(const [x,z,s] of decor){disc(x,.021,z,s*1.35,s*.76,rgb(0x676c42),8);orb(x,.1,z,s,.18+s*.26,s*.76,stone[Math.round(Math.abs(x)*3)%3],x,0,7,4);}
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
 if(screen==='play'&&!painted)drawVista();}
 for(let i=0;i<3;i++){if(race)break;const o=seeds[i];if(o.found)continue;
  const b=.34+.12*Math.sin(t*2.3+i);disc(o.x,.027,o.z,.24,.19,rgb(0x8c8a4d),10);
  orb(o.x,b,o.z,.107,.17,.107,rgb(0xffd765),t*2,0,5,4);orb(o.x,b,o.z,.052,.09,.052,rgb(0xfff8a7),-t,0,5,4);
  for(let k=0;k<3;k++){const a=t*1.8+k*TAU/3;orb(o.x+Math.cos(a)*.23,b-.04+k*.07,o.z+Math.sin(a)*.23,.021,.026,.021,rgb(0xfff0a0),0,0,4,3);}
 }
}
const backTrack=()=>rgb(0x705b45);
function drawVista(){
 const lilac=rgb(0x8873a7), shadow=rgb(0x64557b), wet=rgb(0x748546);
 const cliff=(x,z,sz,high)=>{
  for(let i=0;i<9;i++){
   const a=i/9*TAU,b=(i+1)/9*TAU,r=sz*(.89+.12*Math.sin(i*4+1)),rb=sz*(.89+.12*Math.sin((i+1)*4+1));
   const h=high*(.86+.14*Math.sin(i*2.4)),hy=high*(.86+.14*Math.sin((i+1)*2.4));
   const p=[x+Math.cos(a)*r,-.32,z+Math.sin(a)*r],q=[x+Math.cos(b)*rb,-.32,z+Math.sin(b)*rb];
   const u=[x+Math.cos(a)*r*.85,h,z+Math.sin(a)*r*.85],v=[x+Math.cos(b)*rb*.85,hy,z+Math.sin(b)*rb*.85];
   quad(p,q,v,u,i%2?shadow:lilac);tri(u,v,[x,high+.12,z],wet);
  }
 };
 cliff(-4.55,-6.05,1.78,2.0);cliff(-2.25,-8.05,2.35,2.99);cliff(2.62,-7.8,2.75,2.35);
 cliff(6,-3.55,1.28,1.19);cliff(6.5,3.6,2.05,1.1);
 // Live waterfall and fine foam; all geometry, no baked game screen.
 for(let j=0;j<7;j++){
  const f=Math.sin(t*6+j*1.9),x=-3.20+j*.13,y=2.55+(j%2)*.08,z=-6.01+.025*f;
  quad([x,y,z],[x+.21,y,z],[x+.25,-.24,z+.45],[x-.02,-.24,z+.45],rgb(j%2?0xa5d1f5:0x739fde),false);
  const y2=((t*(2.0+j*.1)+j*.43)%2.65);
  quad([x+.045,y2,z+.11],[x+.088,y2+.03,z+.11],[x+.115,y2-.24,z+.13],[x+.065,y2-.24,z+.13],rgb(0xd0e7ff),false);
 }
 for(let i=0;i<11;i++){const a=i*TAU/11+t;disc(-2.78+.53*Math.cos(a),-.292,-5.53+.22*Math.sin(a),.11,.055,rgb(0x9fc9f1),7);}
 for(const [x,z,sz] of [[-3.08,.67,.63],[2.95,.61,.50],[-2.11,-1.9,.43],[1.97,-1.95,.52],[-1.34,2.82,.55],[2.5,2.48,.34]]){
  const top=[x,.55*sz+.08,z];
  stalk([x,.02,z],top,.032,.024,rgb(0x52743d),5);
  for(let i=0;i<5;i++){const a=i*TAU/5;const e=[x+Math.cos(a)*sz*.48,top[1]+.13*sz,z+Math.sin(a)*sz*.48];const v=[x+Math.cos(a+.29)*sz*.31,top[1]+.16*sz,z+Math.sin(a+.29)*sz*.31];const w=[x+Math.cos(a-.29)*sz*.31,top[1]+.09*sz,z+Math.sin(a-.29)*sz*.31];
   tri(top,v,e,rgb(0xf485c9),false);tri(top,e,w,rgb(0xcd579c),false);}
  orb(...top,.12*sz,.10*sz,.12*sz,rgb(0xffd06c),0,0,6,4);
 }
}
function drawStage(){
 const n=24,R=[2.12,2.05,1.93,1.78],Y=[-.327,-.225,-.036,.012];
 for(let j=0;j<n;j++){
  const a=j*TAU/n,b=(j+1)*TAU/n;
  const p=(i,t)=>[R[i]*Math.cos(t),Y[i],R[i]*Math.sin(t)*.51];
  quad(p(0,a),p(0,b),p(1,b),p(1,a),rgb(j%2?0x513f68:0x3d3154));
  quad(p(1,a),p(1,b),p(2,b),p(2,a),rgb(j%2?0x786087:0x624d72));
  quad(p(2,a),p(2,b),p(3,b),p(3,a),rgb(j%2?0xd291bd:0xb57aa7),false);
  tri([0,.014,0],p(3,b),p(3,a),rgb(j%2?0x726186:0x665779),false);
  if(j>=3&&j<=6){const v=(t,y)=>[2.135*Math.cos(t),y,2.135*Math.sin(t)*.51];quad(v(a+.018,-.245),v(b-.018,-.245),v(b-.018,-.309),v(a+.018,-.309),rgb(j===5?0x82f8e6:0x4bcabb),false);}
 }
 disc(0,.022,0,1.24,.665,rgb(0x776388),48);
 disc(0,.026,0,1.07,.59,rgb(0x685778),48);
}
// A sculpted silhouette, built from continuous lofts rather than stacked primitives.
// Local axes: +Z faces forward, +Y is up. Four body plans share the face and skin.
const bodySculpts=[
 {width:1.12,body:.89,leg:.83,neck:.90,face:1.12,legs:4},
 {width:.84,body:.72,leg:1.16,neck:1.37,face:1.02,legs:2},
 {width:1.14,body:.98,leg:.70,neck:.71,face:.98,legs:6},
 {width:1,body:1,leg:1,neck:1,face:1,legs:4},
];
function drawCreature(){
 if(form===3){
  const workshop=screen==='lab';
  const {x,z,face,power}=workshop?{x:0,z:0,face:labHeading,power:0}:creature;
  const view=workshop?.92:1,sz=design.size*view,ht=design.height*view;
  const transform=([a,b,c])=>position(a*sz,b*ht,c*sz,x,0,z,face,race?raceTilt:0);
  disc(x-(workshop?0:.34*sz),.035,z-(workshop?0:.05*sz),(workshop?.56:.82)*sz,(workshop?.81:.47)*sz,rgb(workshop?0x45394c:0x373422),18);
  // The reference has material painted into its facets; bypass the shared procedural shader.
  creaturePaint=null;
  drawReferenceWobblet({design,palette:palettes[pal],time:t,step:Math.sin(race?racePhase:cycle),power,facing:face,
   emit:(a,b,c,col,lit)=>tri(transform(a),transform(b),transform(c),col,lit),
   line:(a,b,ra,rb,col,n)=>stalk(transform(a),transform(b),ra*sz,rb*sz,col,n),
   bead:(p,[a,b,c],col,n,l)=>orb(...transform(p),a*sz,b*ht,c*sz,col,face,0,n,l)});
  return;
 }
 const inLab=screen==='lab';
 const {x,z,face,power}=inLab?{x:0,z:0,face:labHeading,power:0}:creature;
 const frame=bodySculpts[form];
 const [raw,cream,ink,petal]=palettes[pal], coat=mixed(cream,raw,.31+design.pigment*.66);
 const lantern=design.crest==='Lanterns';
 const opal=pal===4?rgb(lantern?0x8478ac:0x9e56bf):mixed(raw,ink,.56);
 const tip=pal===4?rgb(0xd97479):mixed(petal,ink,.33);
 const warm=pal===4?rgb(0xfaa36b):petal;
 const sz=design.size,ht=design.height,M=design.head*(lantern?.89:1),B=frame.body,W=frame.width;
 const step=Math.sin(race?racePhase:cycle),breath=.012*Math.sin(t*3);
 const leg=(.44+stretch*.43)*frame.leg,bus=leg+.24+Math.abs(step)*power*.055+breath;
 const hy=bus+(lantern?.29:.305)*frame.neck,hz=.72*B;
 const focal=([a,b,c])=>position(a*sz,b*ht,c*sz,x,0,z,face,race?raceTilt:0);
 const squared=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
 creaturePaint={pose:[x,z,Math.cos(face),Math.sin(face)],size:[sz,ht],shade:opal,marks:design.marks==='Freckles'?1:0,bus};
 const bead=(a,b,c,rx,ry,rz,col,tilt=0,n=12,l=7)=>{
  const q=focal([a,b,c]);orb(...q,rx*sz,ry*ht,rz*sz,col,face,tilt,n,l);
 };
 const line=(a,b,ra,rb,col,n=8)=>stalk(focal(a),focal(b),ra*sz,rb*sz,col,n);
 // Watertight rings; alternating quads read as small textured facets, not checkerboards.
 const loft=(rows,n,sample,tint)=>{
  const rings=rows.map((r,j)=>Array.from({length:n},(_,i)=>{
   const p=sample(r,(i+.5)*TAU/n,j),col=tint(p,r,i,j);
   return {p:focal(p),col};
  }));
  const emit=(a,b,c)=>{
   const normal=unit(cross(sub(c.p,a.p),sub(b.p,a.p)));
   const light=dot(normal,sun),shade=.94+Math.max(0,light)*.20+Math.min(0,light)*.37;
   for(const q of [a,b,c])verts.push(...q.p,...q.col.map((v,i)=>clamp(v*shade+(i===2?.018:0),0,1)));
  };
  for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
   const k=(i+1)%n,a=rings[j][i],b=rings[j+1][i],c=rings[j+1][k],d=rings[j][k];
   if((i+j)%2){emit(a,b,d);emit(b,c,d);}else{emit(a,b,c);emit(a,c,d);}
  }
 };
 disc(x,.032,z,.68*sz,.73*sz,rgb(inLab?0x47334d:0x444529),18);
 for(const side of [-1,1])for(let k=0;k<frame.legs/2;k++){
  const l=frame.legs===2?.06:k===0?.31:k===1?-.46:-.10;
  const stride=step*((k%2)?-side:side)*power, lift=Math.max(0,stride)*.155;
  const a=side*W*(k===2?.44:.31),splay=(k===0?.17:.20)*side*W;
  const strideZ=stride*.28, lz=(l-.09)*B;
  const rows=[
   [a,bus+.015,l*B,.011,.011],
   [a,bus-.075,l*B,.155,.190],
   [a+splay*.28,leg*.72+lift*.22,lz-.017+strideZ*.20,.159,.174],
   [a+splay*.76,leg*.46+lift*.64,lz-.112+strideZ*.61,.116,.132],
   [a+splay,.239+lift,lz-.030+strideZ,.118,.140],
   [a+splay,.164+lift,lz-.009+strideZ,.143,.156],
   [a+splay,.052+lift,lz-.009+strideZ,.145,.158],
   [a+splay,.035+lift,lz-.009+strideZ,.141,.153],
   [a+splay,.035+lift,lz-.009+strideZ,.001,.001],
  ];
  loft(rows,8,(r,v,j)=>{
   // Rings at 22.5-degree increments create four planar faces and chamfered edges.
   const bevel=j>=4?.23:.66;
   return [r[0]+squared(Math.cos(v),bevel)*r[3],r[1],r[2]+squared(Math.sin(v),bevel)*r[4]];
  },(p,r,i,j)=>j>=5?mixed(tip,coat,j===5&&i%3===0?.17:0):coat);
 }
 // Tail, pear-shaped torso, upward neck, broad brow and shallow muzzle are one surface.
 const tail=design.tail;
 const tailZ=tail==='None'?-.70:tail==='Bud'?-1.02:tail==='Fin'?-1.15:-1.23;
 const trunk=[
   [tailZ*B,bus+(tail==='Stinger'?.27:tail==='Bud'?.075:-.05),.001,.001],
   [lerp(tailZ,-.67,.32)*B,bus+.016,.132*W,.135],
   [-.62*B,bus,.292*W,.252],
   [-.42*B,bus+.011,.437*W,.345],
   [-.21*B,bus+.012,.478*W,.361],
   [.02*B,bus-.004,.418*W,.312],
   [.22*B,bus+.044,.331*W,.264],
   [.39*B,bus+.132*frame.neck,.288*W,.235],
   [.56*B,hy-.04,.328*M*frame.face,.275*M],
   [hz,hy,.401*M*frame.face,.314*M],
   [hz+.18*M,hy-.018*M,.389*M*frame.face,.271*M],
   [hz+.34*M,hy-.096*M,.354*M*frame.face,.224*M],
   [hz+.49*M,hy-.146*M,.277*M*frame.face,.159*M],
   [hz+.55*M,hy-.162*M,.238*M*frame.face,.120*M],
   [hz+.555*M,hy-.162*M,.002,.002],
 ];
 loft(trunk,16,(r,v,j)=>{
  const faceRing=j>=10;
  const sn=Math.sin(v);
  return [r[2]*squared(Math.cos(v),faceRing?.55:.88),r[1]+r[3]*(faceRing?clamp(squared(sn,.65),-.86,.90):sn),r[0]+(faceRing?-sn*.031*M:0)];
 },(p,r)=>{
  const [a,b,c]=p;
  let col=mixed(coat,cream,clamp((r[1]-b)*1.18+.16,0,.65));
  const top=clamp((b-r[1]+.065)*2.5,0,1);
  if(design.marks==='Stripe'){
   col=mixed(col,opal,top*clamp(1-Math.abs(a+.055)*8,0,1)*.86);
  }
  if(!gl&&design.marks==='Freckles'&&b>bus-.24){
   const f=Math.sin(a*10+Math.sin(c*7))*.47+Math.cos(c*10+b*11)*.40+Math.sin(b*12-a*11+c*4)*.31;
   if(f>.20)col=mixed(col,opal,c>.60?.31:.76);
  }
  if(c>hz+.33*M)col=mixed(col,b<hy-.117*M?mixed(coat,ink,.18):cream,b<hy-.117*M?.42:.40);
  return col;
 });
 if(lantern){
  // Coral plates are a part of this crest, extending down the spine like the reference.
  for(const [k,backZ,rise,span] of [[0,-.71,.17,.30],[1,-.46,.42,.36],[2,-.13,.48,.39]]){
   const a=[-.102,bus+.254,backZ*B-span*.45],c=[.115,bus+.280,backZ*B+span*.52];
   const b=[.015,bus+.33+rise,backZ*B-span*.30],base=[.06,bus+.312,backZ*B-span*.37];
   const left=pal===4?rgb(k===0?0xb96481:0xce7e95):mixed(petal,tip,.5);
   tri(focal(a),focal(b),focal(c),left);tri(focal(c),focal(b),focal(base),mixed(left,cream,.25));
   tri(focal(base),focal(b),focal(a),mixed(left,ink,.22));
  }
 }
 if(tail==='Fin'){
  const start=focal([0,bus-.02,tailZ*B+.23]),end=focal([0,bus+.02,tailZ*B+.01]);
  for(const s of [-1,1]){
   const p=focal([s*.28,bus+.11,tailZ*B-.13]),q=focal([s*.13,bus+.22,tailZ*B-.05]);tri(start,p,q,tip);tri(start,end,p,warm);
  }
 }
 if(tail==='Stinger')bead(0,bus+.265,tailZ*B,.08,.1,.09,tip,0,10,6);
 const hs=(a,b,c,rx,ry,rz,col,n=14,l=8)=>bead(a*M,hy+b*M,hz+c*M,rx*M,ry*M,rz*M,col,0,n,l);
 const blink=(t%5.7)>5.31&&(t%5.7)<5.42, sleepy=design.eyes==='Sleepy';
 const single=design.eyes==='Cyclops',slit=design.eyes==='Slit';
 for(const s of single?[0]:[-1,1]){
  const X=s*.298*frame.face,Y=.123+(single?.015:0),Z=single?.355:.257,K=single?1.22:1;
  // One rounded socket and a dark eye with two crisp catchlights; no separate bulging white ball.
  hs(X,Y-.019,Z-.066,.168*K,.171*K,.132,mixed(coat,cream,.39));
  hs(X,Y,Z+.018,.148*K,(blink?.034:sleepy?.091:.155)*K,.103,mixed(coat,cream,.72));
  hs(X+s*.027,Y-.009,Z+.090,(slit?.050:.119)*K,(blink?.013:sleepy?.065:.132)*K,.067,rgb(0x201526));
  if(!blink){
   hs(X+s*.027-.033,Y+(sleepy?.020:.052),Z+.149,.032*K,.045*K,.023,rgb(0xfff8df),9,5);
   hs(X+s*.027+.041,Y-.055,Z+.151,.017*K,.018*K,.016,rgb(0xb6abc6),8,5);
  }
  if(s!==0&&design.marks==='Freckles')for(let i=0;i<2;i++)hs(s*(.318+i*.026),-.101-i*.058,.367-i*.052,.031-i*.007,.019,.028,mixed(tip,cream,.26),8,5);
 }
 for(const s of [-1,1])hs(s*.079,-.114,.576,.020,.013,.015,mixed(coat,ink,.52),9,5);
 const mouth=[[-.245,-.187,.527],[-.166,-.235,.563],[-.083,-.247,.577],[0,-.247,.578],[.083,-.247,.577],[.166,-.235,.563],[.245,-.187,.527]];
 const hpoint=([a,b,c])=>[a*M,hy+b*M,hz+c*M];
 for(let i=0;i<mouth.length-1;i++)line(hpoint(mouth[i]),hpoint(mouth[i+1]),.012*M,.012*M,mixed(coat,ink,.68),6);
 // Two soft swept fins on the default silhouette, with raised and tinted centre seams.
 const foil=(a,m,b,width)=>{
  const A=focal(a),B=focal(b),C=focal([m[0]-width,m[1]-.055,m[2]+.025]);
  const D=focal([m[0]+width,m[1]+.012,m[2]-.03]),E=focal([m[0],m[1]+width*.39,m[2]+.026]);
  tri(A,C,E,tip);tri(C,B,E,warm);tri(B,D,E,mixed(warm,cream,.23));tri(D,A,E,mixed(tip,opal,.40));
 };
 for(const s of [-1,1]){
  const sway=.017*Math.sin(t*2+s);
  if(design.crest==='Fins'||design.crest==='Leaves'){
   const f=design.crest==='Fins'?1:.71;
   const far=s===1?.038:0;
   const a=hpoint([s*.195,.199,-.130]),m=hpoint([s*.28,.46*f+sway+far,-.52*f]),b=hpoint([s*.32,.63*f+sway+far,-1.02*f]);
   foil(a,m,b,.156*M);
  }else if(lantern){
   const close=s<0,long=close?1:.79;
   const a=hpoint([s*.175,.245,-.08]),m=hpoint([s*.228,.52*long+sway,-.20]);
   const c=hpoint([s*.29,.72*long+sway,-.31]),b=hpoint([s*.42,.83*long+sway,-.37]);
   line(a,m,.047*M,.037*M,rgb(0xc78658),6);
   line(m,c,.037*M,.028*M,rgb(0xe1a16a),6);
   line(c,b,.028*M,.024*M,rgb(0xefb778),6);
   bead(...b,.104*M,.113*M,.092*M,rgb(0xffc578),0,7,5);
   const glint=[b[0]-.023*M,b[1]+.043*M,b[2]+.046*M];
   bead(...glint,.047*M,.045*M,.037*M,rgb(0xffedb4),0,6,4);
  }else if(design.crest==='Sprouts'||design.crest==='Antlers'){
   const a=hpoint([s*.183,.240,-.103]),m=hpoint([s*.28,.47+sway,-.19]),b=hpoint([s*.42,.68+sway,-.22]);
   line(a,m,.052*M,.039*M,tip);line(m,b,.040*M,.024*M,warm);
   if(design.crest==='Sprouts')bead(...b,.087*M,.066*M,.075*M,cream,0,10,6);
   else{
    const c=hpoint([s*.24,.69+sway,-.35]);line(m,c,.031*M,.013*M,cream);
   }
  }
 }
}
function softwareDraw(){
 const w=canvas.width,h=canvas.height,pro=[];
 ctx.clearRect(0,0,w,h);
 const horizon=(1-camera.scale[1]*camera.up[2]/camera.forward[2])*h*.5;
 const painted=screen==='play'&&document.body.dataset.valley==='on';
 if(screen!=='lab'&&!painted){ctx.fillStyle='#455788';ctx.fillRect(0,Math.max(0,horizon),w,h);}
 const a=camera;
 for(let i=(screen==='lab'||painted)?0:36;i<verts.length;i+=18){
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
 verts.length=0;if(screen==='lab')drawStage();else environment();const scenery=verts.length/6;drawCreature();
 if(!gl){softwareDraw();displayScene();return;}
 gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const {eye,right,up,forward,scale}=camera;
 for(const [key,val] of Object.entries({eye,right,up,forward}))gl.uniform3fv(u[key],val);
 gl.uniform2fv(u.scale,scale);gl.uniform2f(u.pixels,canvas.width*.54,canvas.height*.54);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
 gl.uniform1f(u.painted,0);gl.drawArrays(gl.TRIANGLES,0,scenery);
 const p=creaturePaint;
 if(p){gl.uniform1f(u.painted,1);gl.uniform1f(u.marks,p.marks);gl.uniform1f(u.bodyLevel,p.bus);gl.uniform4fv(u.pose,p.pose);gl.uniform2fv(u.modelSize,p.size);gl.uniform3fv(u.marking,p.shade);}
 gl.drawArrays(gl.TRIANGLES,scenery,verts.length/6-scenery);displayScene();
}
function resize(){
 const b=screenCanvas.getBoundingClientRect(),w=Math.round(clamp(b.width*.78,280,650)),h=Math.round(w*b.height/Math.max(1,b.width));
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;screenCanvas.width=w;screenCanvas.height=h;}
}
new ResizeObserver(resize).observe(screenCanvas);
const moves=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'];const has=(a,b)=>keys.has(a)||keys.has(b);
const messages=['Find the three glow seeds.','One seed! Two more to find.','Two seeds! One more to find.','All three seeds found. Nice work!'];
function setClose(v){close=v;$('#view').setAttribute('aria-pressed',String(v));$('#view').textContent=v?'◎ Close-up':'◎ Habitat';}
function wanderMode(value){if(value)setClose(false);wander=value;goal=null;$('#wander').setAttribute('aria-pressed',String(wander));$('#wander').textContent=wander?'Take control':'Auto-walk';$('#mode').textContent=wander?'AUTONOMOUS WALK':'HABITAT 01';}
function refreshHud(){
 const n=seeds.filter(s=>s.found).length;
 $('#hud-food').textContent=n+'/3';$('#hud-check').textContent=n===3?'✓':'□';
 $('#hud-name').textContent=design.name||names[form];$('#hud-lineage').textContent='GEN '+String(bestGen||1).padStart(2,'0');
 $('#hud-walk').textContent=walkMeters>=5?'✓':'□';$('#hud-ridge').textContent=ridge?'✓':'□';
 $('#hud-motion').style.width=(20+creature.power*80)+'%';$('#hud-charge').style.width=(n/3*100)+'%';$('#hud-fit').style.width=(bestScore?Math.min(100,bestScore/6):18)+'%';
 $('#hud-progress').textContent=(bestGen||0)+' / 6';$('#hud-evolution').style.width=(bestGen/6*100)+'%';
 $('#map-dot').style.left=(50+creature.x*10).toFixed(1)+'%';$('#map-dot').style.top=(50+creature.z*10).toFixed(1)+'%';
}
function resetSeeds(){walkMeters=0;ridge=false;seeds.forEach(s=>s.found=false);$('#seeds').textContent='◇ ◇ ◇';$('#status').textContent=messages[0];refreshHud();}
function selectScreen(next){
 if(!['lab','play','trials'].includes(next))return;
 if(race&&next!=='trials')endTrial();
 if(wander)wanderMode(false);
 screen=next;document.body.dataset.screen=screen;
 for(const b of document.querySelectorAll('[data-screen-link]'))b.setAttribute('aria-pressed',String(b.dataset.screenLink===screen));
 if(screen==='lab'){setClose(true);targetAngle=.28;$('#mode').textContent='CREATURE LAB';$('#status').textContent='LIVE SPECIMEN · ROTATE TO INSPECT';}
 if(screen==='play'){setClose(false);targetAngle=.17;if(walkMeters===0)creature.face=.99;$('#mode').textContent='HABITAT 01';$('#status').textContent=messages[seeds.filter(o=>o.found).length];}
 if(screen==='trials'){$('#mode').textContent='TIDEWALK TRIALS';$('#status').textContent='Select Run evolution to begin.';}
 refreshHud();resize();window.scrollTo(0,0);
}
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
 for(const el of document.querySelectorAll('[data-form],[data-part],#head-range,#body-size,#body-height,#pigment-strength,#stride,#wander,#shuffle-specimen,#reset-specimen,#load-specimen'))el.disabled=on;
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
 selectScreen('trials');wanderMode(false);setClose(false);targetAngle=.10;keys.clear();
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
 raceComplete=true;creature.power=0;bestGen=race.winner.gen;bestScore=race.winner.score;refreshHud();setRaceControls(true);showTrialLog();
 $('#mode').textContent='TRIAL COMPLETE';
 $('#status').textContent='Best gait: generation '+race.winner.gen+'.';
 const change=Math.round(race.winner.score)-Math.round(race.trials[0].score);
 $('#trial-note').textContent='Generation '+race.winner.gen+' scored '+Math.round(race.winner.score)+' (+'+change+' vs. the starting gait). '+(race.winner.finish?'It finished the course in '+race.winner.time.toFixed(1)+' s.':'It reached '+race.winner.distance.toFixed(2)+' m.');
}
function update(dt){
 t+=dt;if(screen==='lab'&&!spinPointer)labHeading=wrap(labHeading+wrap(labTarget-labHeading)*Math.min(1,dt*11));zoom=lerp(zoom,close?1:0,Math.min(1,dt*5));angle+=wrap(targetAngle-angle)*Math.min(1,dt*6);
 if(race){updateTrial(dt);return;}
 if(screen!=='play')return;
 const v=Number(has('ArrowRight','d'))-Number(has('ArrowLeft','a')),w=Number(has('ArrowUp','w'))-Number(has('ArrowDown','s'));
 let dx=v*Math.cos(angle)-w*Math.sin(angle),dz=-v*Math.sin(angle)-w*Math.cos(angle);
 if(v||w){if(close)setClose(false);if(wander)wanderMode(false);goal=null;}
 else{
  if(wander&&!goal){const near=seeds.filter(x=>!x.found).sort((a,b)=>length(a.x-creature.x,a.z-creature.z)-length(b.x-creature.x,b.z-creature.z))[0];if(near)goal=[near.x,near.z];}
  if(goal){dx=goal[0]-creature.x;dz=goal[1]-creature.z;if(length(dx,dz)<.075){dx=0;dz=0;goal=null;}}
 }
 const before=creature;creature=stepCreature(creature,dx,dz,dt,(form===2?1.65:1.29)+stretch*.7);
 walkMeters+=length(creature.x-before.x,creature.z-before.z);if(creature.z<-2.15)ridge=true;
 cycle+=dt*(7+stretch*4)*creature.power;if(t-hudTick>.10){refreshHud();hudTick=t;}
 const picked=pickSeed(seeds,creature.x,creature.z);
 if(picked!==-1){seeds[picked].found=true;if(wander)goal=null;const n=seeds.filter(o=>o.found).length;
  $('#seeds').textContent=Array.from({length:3},(_,i)=>i<n?'◆':'◇').join(' ');$('#status').textContent=messages[n];
  refreshHud();if(n===3){if(wander)wanderMode(false);$('#mode').textContent='HABITAT COMPLETE';}
 }
}
window.addEventListener('keydown',e=>{if((e.key==='Escape'||e.key.toLowerCase()==='b')&&screen!=='lab'){selectScreen('lab');return;}if(e.key.toLowerCase()==='r'&&!(e.target instanceof HTMLInputElement)){turnPreview(1);return;}if(e.target instanceof HTMLInputElement||screen!=='play')return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(!moves.includes(k))return;e.preventDefault();keys.add(k);});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{
 const key=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(key));
});
function turnPreview(direction){
 if(screen==='lab')labTarget=wrap(labTarget+direction*Math.PI/4);
 else targetAngle+=direction*Math.PI/4;
}
screenCanvas.addEventListener('pointerdown',e=>{
 if(screen!=='lab'||e.button!==0||!e.isPrimary||spinPointer)return;
 const bounds=screenCanvas.getBoundingClientRect();
 spinPointer={id:e.pointerId,x:e.clientX,angle:labHeading,width:bounds.width};
 screenCanvas.setPointerCapture(e.pointerId);
 screenCanvas.dataset.spinning='true';
 e.preventDefault();
});
screenCanvas.addEventListener('pointermove',e=>{
 if(screen!=='lab'||spinPointer?.id!==e.pointerId)return;
 labTarget=labHeading=dragTurn(spinPointer.angle,e.clientX-spinPointer.x,spinPointer.width);
});
function endSpin(e){
 if(spinPointer?.id!==e.pointerId)return;
 spinPointer=null;delete screenCanvas.dataset.spinning;
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(event,endSpin);
screenCanvas.addEventListener('pointerup',e=>{
 if(race||screen!=='play')return;
 const rect=screenCanvas.getBoundingClientRect();if(!camera)return;
 const px=(e.clientX-rect.left)/rect.width*2-1,py=1-(e.clientY-rect.top)/rect.height*2;
 const [u,v]=crt?curveInverse(px,py):[px,py];
 const xx=u/camera.scale[0],yy=v/camera.scale[1];
 const dir=camera.forward.map((v,i)=>v+camera.right[i]*xx+camera.up[i]*yy);
 if(dir[1]>=-.05)return;const at=-(camera.eye[1]-.02)/dir[1];
 if(wander)wanderMode(false);if(close)setClose(false);goal=limitToIsland(camera.eye[0]+dir[0]*at,camera.eye[2]+dir[2]*at);
});
$('#view').addEventListener('click',()=>setClose(!close));
$('#camera').addEventListener('click',()=>turnPreview(1));
$('#spin-prev').addEventListener('click',()=>turnPreview(-1));
$('#spin-next').addEventListener('click',()=>turnPreview(1));
$('#wander').addEventListener('click',()=>{if(screen!=='play')selectScreen('play');if(!wander&&seeds.every(s=>s.found))resetSeeds();wanderMode(!wander);});
$('#hatch').addEventListener('click',()=>{selectScreen('play');});
for(const b of document.querySelectorAll('[data-screen-link]'))b.addEventListener('click',()=>selectScreen(b.dataset.screenLink));
$('#crt-toggle').addEventListener('click',()=>{crt=!crt;document.body.dataset.crt=crt?'on':'off';$('#crt-toggle').setAttribute('aria-pressed',String(crt));try{window.localStorage.setItem('primordial.crt',String(crt));}catch{}});
$('#fullscreen').addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(screen!=='play')selectScreen('play');}catch{if(screen!=='play')selectScreen('play');}});
document.addEventListener('fullscreenchange',()=>$('#fullscreen').setAttribute('aria-pressed',String(!!document.fullscreenElement)));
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
 for(const [id,k] of [['body-size','size'],['body-height','height'],['pigment-strength','pigment']]){const v=Math.round(design[k]*100);$('#'+id).value=v;$('#'+(k==='pigment'?'pigment':id)+'-val').textContent=v+'%';}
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
for(const [id,k] of [['body-size','size'],['body-height','height'],['pigment-strength','pigment']])$('#'+id).addEventListener('input',e=>updateDesign({[k]:Number(e.target.value)/100}));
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
try{crt=window.localStorage.getItem('primordial.crt')!=='false';}catch{}
document.body.dataset.crt=crt?'on':'off';$('#crt-toggle').setAttribute('aria-pressed',String(crt));
const valleyPlate=new Image();valleyPlate.onload=()=>{document.body.dataset.valley='on';};valleyPlate.src='./violet-flats.webp';
selectScreen('lab');
showEmpty();
$('#trial-start').addEventListener('click',beginTrial);
$('#trial-reset').addEventListener('click',()=>selectScreen('play'));
$('#trial-step').addEventListener('click',()=>{racePaused=!racePaused;$('#trial-step').textContent=racePaused?'Resume':'Pause';});
$('#trial-replay').addEventListener('click',()=>{raceComplete=false;raceReplay=true;setRaceControls(true);setTrial();});
let last=performance.now();function frame(now){const dt=clamp((now-last)/1000,0,.045);last=now;update(dt);render();requestAnimationFrame(frame);}
resize();render();document.body.dataset.ready='true';document.body.dataset.renderer=gl?'webgl':'software';requestAnimationFrame(frame);
