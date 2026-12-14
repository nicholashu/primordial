import {section,ringX,drift} from './wild-courses.mjs';
import {TAU} from './core.mjs';

const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];
const gold=rgb(0xffd65b),cream=rgb(0xfff1b6),dark=rgb(0x37274f),mint=rgb(0x8effd0);

export function drawWildFinish(course,{quad,stalk,orb}){
 const [x,w]=section(course,course.length),z=-course.length;
 for(const dir of [-1,1]){
  const xx=x+dir*w;
  stalk([xx,0,z],[xx,2.92,z],.09,.075,dark);
  orb(xx,2.98,z,.15,.18,.15,gold,0,0,6,4);
 }
 const n=16;
 for(let j=0;j<2;j++)for(let i=0;i<n;i++){
  const p=(k,l)=>[x-w+2*w*k/n,2.29+l*.23+.2*((k-8)/8)**2,z];
  const s=(k,l)=>[p(k,0)[0],.021,z+.2*l];
  const color=(i+j)%2?dark:cream;
  for(const point of [p,s])quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),color,false);
 }
}

function hoop({quad,orb,disc},x,z,bloom,active,time){
 const n=24;
 const point=(i,r,depth=0)=>[x+Math.cos(i*TAU/n)*r,1.11+Math.sin(i*TAU/n)*r,z+depth];
 const rim=bloom?gold:mint,outer=bloom?rgb(0xec5862):rgb(0x377edd);
 disc(x,.022,z,1.12,.22,bloom?rgb(0x80594e):rgb(0x375683),14);
 for(let i=0;i<n;i++){
  quad(point(i,.98),point(i+1,.98),point(i+1,1.075,.06),point(i,1.075,.06),active?cream:rim,false);
  const radius=j=>bloom?(j%3===0?1.11:1.38):(j%6===0?1.33:1.16);
  quad(point(i,1.075,.06),point(i+1,1.075,.06),point(i+1,radius(i+1)),point(i,radius(i)),i%3===0?outer:bloom?rgb(0xff9154):rgb(0x54cee9),false);
 }
 if(!active)return;
 const y=.9+.085*Math.sin(time*4);
 orb(x,y,z,.167,.238,.16,rim,time,0,6,4);
 orb(x-.044,y+.075,z+.129,.058,.076,.047,cream,0,0,5,3);
 for(let j=0;j<5;j++){
  const a=TAU*j/5+time;
  orb(x+.45*Math.cos(a),y+.39*Math.sin(a),z+.03,.035,.055,.035,cream,0,0,4,2);
 }
}

function obstacle({quad,orb,disc,stalk},rail,tide){
 const {x,z,half:w,height:h,pad}=rail;
 const wood=rgb(0x723e42),cap=rgb(0xff5340);
 const ledge=tide?rgb(0x73609a):wood;
 for(const side of [-1,1]){
  const p=[x+side*w,h*.5,z];
  stalk(p,[p[0],h+.24,z],.083,.066,ledge);
  orb(p[0],h+.25,z,.105,.12,.105,tide?mint:gold,0,0,6,3);
 }
 stalk([x-w,h*.46,z],[x+w,h*.46,z],h*.54,h*.54,ledge,8);
 for(let j=-3;j<=3;j++){
  const u=x+w*j/4;
  stalk([u-.047,h*.46,z],[u+.047,h*.46,z],h*.56,h*.56,tide?mint:gold,8);
 }
 // Small chevrons mark where a running jump will clear the obstacle.
 for(const side of [-1,1]){
  const a=x+side*.26;
  quad([x,.021,z+1.05],[a,.021,z+1.24],[a,.021,z+1.40],[x,.021,z+1.21],cream,false);
 }
 if(!pad)return;
 disc(pad.x,.021,-pad.d,.62,.49,wood,12);
 orb(pad.x,.042,-pad.d,.59,.14,.43,cap,0,0,10,5);
 disc(pad.x,.18,-pad.d,.125,.108,cream,8);
 for(let k=0;k<6;k++)disc(pad.x+.36*Math.cos(k*TAU/6),.155,-pad.d+.24*Math.sin(k*TAU/6),.07,.066,cream,6);
}

export function drawWildMarkers(course,state,tools,time){
 const tide=course.id==='tide',d=-state.player.z;
 for(const gate of course.goals.slice(state.passed)){
  if(gate.d>d+13)break;
  hoop(tools,ringX(course,gate,state.time),-gate.d,!tide,gate===course.goals[state.passed],time);
 }
 for(const rail of course.rails){
  if(rail.d<d-2||rail.d>d+14||state.jumps.cleared.includes(rail.id))continue;
  obstacle(tools,rail,tide);
 }
 if(tide){
  for(let i=Math.max(Math.floor(d)-2,0);i<Math.min(course.length,d+12);i++){
   const [x,w]=section(course,i),v=drift(i);
   if(Math.abs(v)<.45)continue;
   for(let k=0;k<3;k++){
    const u=x+(((k+time*v*.56)%3+3)%3/3-.5)*w*1.64,a=.22*Math.sign(v);
    for(const side of [-1,1]){
     const z=-i+side*.115;
     tools.quad([u,.028,-i],[u-a,.028,z],[u-a-.072,.028,z],[u-.072,.028,-i],mint,false);
    }
   }
  }
 }
 if(state.boost>0||state.finished){
  const {x,z}=state.player;
  for(let k=0;k<14;k++){
   const age=(k/14+time*1.6)%1,a=k*2.4;
   const pop=state.finished,spread=pop?1.9:.65;
   tools.orb(x+spread*Math.cos(a),pop?1.3+Math.sin(age*Math.PI)*1.8:.2+age*.54,z+(pop?Math.sin(a):age*1.9),.035,.056,.04,k%2?cream:gold,0,0,4,2);
  }
 }
}
