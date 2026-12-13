import {CROUCH_SCALE,projectedWidth} from './burrow.mjs';

export const TERRAIN_RANGE=Object.freeze([
 Object.freeze({id:'tunnel',name:'Root tunnel',x:-1.53,z:-1.20,rx:.72,rz:.46,roof:1.28,width:1.52}),
 Object.freeze({id:'mud',name:'Mud bed',x:2.21,z:-.66,rx:.48,rz:.52}),
 Object.freeze({id:'water',name:'Deep water',x:1.28,z:-2.11,rx:.52,rz:.51}),
]);
const inside=(s,x,z)=>Math.abs(x-s.x)<s.rx&&Math.abs(z-s.z)<s.rz;
export function freewalkRoof(x,z,margin=0){
 const s=TERRAIN_RANGE[0];
 return Math.abs(x-s.x)<s.rx+margin&&Math.abs(z-s.z)<s.rz+margin;
}
export const terrainStart=s=>[s.x,s.z+s.rz+.42];
export const terrainEnd=s=>[s.x,s.z-s.rz-.32];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function stepFreewalkTerrain(from,wanted,traits,{dt=0,crouch=false}={}){
 const seconds=clamp(dt,0,.06),roof=TERRAIN_RANGE[0],a={...wanted};
 const wasInside=freewalkRoof(from.x,from.z);
 const underground=freewalkRoof(a.x,a.z);
 const needCrouch=traits.height>roof.roof;
 const low=crouch||(wasInside&&from.crouched&&needCrouch);
 let surface=null,feedback=null;
 if(underground&&(traits.height*(low?CROUCH_SCALE:1)>roof.roof||projectedWidth(traits,a.face)>roof.width)){
  a.x=from.x;a.z=from.z;a.power=0;surface='tunnel';
  feedback=traits.height*(low?CROUCH_SCALE:1)>roof.roof?'Roof is too low. Try Crouch or build shorter.':'Too wide. Try a narrower build.';
 }else if(underground)surface='tunnel';
 const wet=TERRAIN_RANGE.slice(1).find(s=>inside(s,a.x,a.z));
 let sink=from.sink??0,lastDry=from.lastDry??[from.x,from.z],rescued=false,peakSink=null;
 if(wet){
  surface=wet.id;
  const immersion=clamp(1-Math.abs(a.z-wet.z)/wet.rz,.0,1);
  const threshold=wet.id==='water'?.78:.57;
  const support=(traits.bearing??0)/threshold;
  const net=clamp(1-support,-.6,1);
  const drag=wet.id==='water'?.36:.54;
  a.x=from.x+(a.x-from.x)*(drag+Math.min(.35,support*.18));
  a.z=from.z+(a.z-from.z)*(drag+Math.min(.35,support*.18));
  a.power*=.64;
  const target=net>0?clamp(.12+net*.38+immersion*.32,0,.85):wet.id==='water'?.15:.055;
  const gain=(target-sink)*(target>sink?(wet.id==='water'?3.1:2.25):4.5)*seconds;
  sink=clamp(sink+gain,0,.85);
  if(sink>.56&&support<.9){
   [a.x,a.z]=lastDry;a.power=0;peakSink=sink;sink=0;rescued=true;
   feedback=wet.id==='water'?'Too much sink. Back on the bank. Try wider paddles.':'Bogged down. Back on firm ground. Try wider feet.';
  }else if(support>=1){
   feedback=wet.id==='water'?'Floating. Broad feet keep it above the water.':'Good support. Keep moving through the mud.';
  }else feedback=wet.id==='water'?'Sinking in deep water. Head back to the bank.':'Mud is slowing you down. Watch the sink meter.';
 }else{
  lastDry=[a.x,a.z];sink=Math.max(0,sink-seconds*1.8);
  if(surface==='tunnel'&&!feedback)feedback=low?'Crouched under the roots.':'Fits without crouching.';
 }
 return {player:{...a,crouched:!!low,sink,lastDry},surface,feedback,rescued,peakSink};
}

const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];
export function drawFreewalkTerrain({quad,orb,disc,stalk},time){
 const [roof,...wet]=TERRAIN_RANGE;
 const roofY=roof.roof;
 const p=(x,y,z)=>[roof.x+x,y,roof.z+z];
 for(const side of [-1,1]){
  for(const z of [-roof.rz,roof.rz]){
   stalk(p(side*(roof.rx+.12),.016,z),p(side*(roof.rx+.15),roofY+.10,z),.10,.12,rgb(0x69635d),6);
   orb(...p(side*(roof.rx+.14),roofY+.11,z),.16,.17,.15,rgb(0x747556),0,0,6,4);
  }
 }
 quad(p(-.96,roofY,-roof.rz),p(.96,roofY,-roof.rz),p(.96,roofY,roof.rz),p(-.96,roofY,roof.rz),rgb(0x86715f),false);
 quad(p(-.96,roofY+.15,-roof.rz),p(.96,roofY+.15,-roof.rz),p(.96,roofY+.15,roof.rz),p(-.96,roofY+.15,roof.rz),rgb(0x8d9368),false);
 for(const z of [-roof.rz,roof.rz])quad(p(-.96,roofY,z),p(.96,roofY,z),p(.96,roofY+.15,z),p(-.96,roofY+.15,z),rgb(0xa4976c),false);
 disc(roof.x,.04,roof.z,.79,.50,rgb(0x514c48),12);
 for(const s of wet){
  const water=s.id==='water',outer=water?0x497886:0x8c6454,inner=water?0x28628a:0x6d4c48;
  const flat=(x,z)=>[s.x+x,.057,s.z+z];
  quad(flat(-s.rx,-s.rz),flat(s.rx,-s.rz),flat(s.rx,s.rz),flat(-s.rx,s.rz),rgb(outer),false);
  disc(s.x,.061,s.z,s.rx*.95,s.rz*.95,rgb(inner),12);
  for(let i=0;i<4;i++){
   const wave=.5+.5*Math.sin(time*2.2+i*2);
   disc(s.x-.26+i*.17,.062,s.z+(i%2?.15:-.14),.052+wave*.065,.012,rgb(water?0x689db5:0xa9806d),7);
  }
  for(const sign of [-1,1])orb(s.x+sign*s.rx,.065,s.z+s.rz+.04,.075,.06,.077,rgb(water?0x8ad0eb:0xe2a378),0,0,5,3);
 }
}
