import {BODIES} from './bodies.mjs';
import {creatureRig} from './assembly.mjs';
import {clamp,turnYaw,wrap} from './core.mjs';

export const COURSE=Object.freeze({
 half:3.37, back:4.2,front:-4.55, near:1.52,far:-1.66,height:1.28,width:1.42,
 tunnelX:-2.04,mudX:2.04,tunnelGap:.81,mudEdge:.97, float:.46,
 seed:Object.freeze({x:0,z:-3.68}),
});
export const HABITATS=Object.freeze([
 {name:'Flooded Burrow',left:'tunnel',right:'mud',leftName:'Root Tunnel',rightName:'Mud Crossing',
  brief:'Two routes. One glow seed on the far bank.',
  tips:{high:'Bonk! Lower its Height or bend the spine to fit under the root.',wide:'Too wide between the roots. Try narrower legs or a smaller body.',mud:'Back on dry ground. Try Webbed paddles in the creature editor.'}},
 {name:'Reedwater Causeway',left:'ridge',right:'reeds',leftName:'Narrow Ridge',rightName:'Deep Reeds',
  brief:'A narrow stone ridge or a deep, soft crossing.',
  tips:{wide:'The ridge is narrow. Reduce Size or choose a slimmer stance.',balance:'The ridge needs feet on both sides. Check Mirror legs in Anatomy.',mud:'Too much weight on too few feet. Try Webbed paddles, at least four feet, and a lighter build.'}},
 {name:'Moonroot Pass',left:'crosswind',right:'scree',leftName:'Moonroot Tunnel',rightName:'Scree Steps',
  brief:'A very low arch or a slope of loose stone.',
  tips:{high:'The moonstone is lower. Bring Height and Head size down, or try a low torso.',wide:'Too broad for the moonstone arch. Try a smaller build.',grip:'The stones are too loose. Try Heavy digging claws, or add more grounded feet.'}},
].map(Object.freeze));
export const routeNames=(stage)=>{const h=HABITATS[stage]??HABITATS[0];return {[h.left]:h.leftName,[h.right]:h.rightName};};
export const newBurrow=()=>({x:0,z:3.18,face:.63*Math.PI,power:0,sink:0,found:false,via:null,feedback:null});

const footprints=new WeakMap(),profiles=new WeakMap();
function print(part,floor){
 if(footprints.has(part))return footprints.get(part);
 const points=part.vertices.filter(p=>p[1]<floor+.071);
 const extent=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
 const info={x:extent(0),z:extent(2)};footprints.set(part,info);return info;
}
export function burrowTraits(pieces,d){
 if(!pieces)return {height:1.52,width:1.10,bearing:.24,tunnel:false,mud:false,ridge:false,reeds:false,crosswind:false,scree:false,balanced:false};
 if(profiles.has(d))return profiles.get(d);
 const rig=creatureRig(pieces,d),head=pieces.get(d.headPiece),view=BODIES[d.form].preview??1;
 const rear=rig.torso.vertices.map(rig.move),headY=rig.move(rig.torso.sockets.head)[1];
 const travel=(d.stride-.59)*.31+rig.legLift;
 const armor={'back-shell':.08,'back-armour':.06,'back-spines':.10,'back-frill':.06,'back-wings':.02};
 const height=Math.max(Math.max(...rear.map(p=>p[1]))+(armor[d.backPiece]??0),headY+Math.max(...head.vertices.map(p=>p[1]))*d.head);
 let width=Math.max(...rear.map(p=>Math.abs(p[0])),...head.vertices.map(p=>Math.abs(p[0])*d.head)),area=0,grip=0;
 for(const leg of rig.legs){
  const foot=print(leg.part,leg.floor),span=foot.x*leg.length,depth=foot.z*leg.length;
  const soleArea=span*depth;
  area+=soleArea;
  // Broad soil-spreading feet are not necessarily good at gripping loose stone.
  const traction={'legs-plank':.81,'legs-web':.28,'legs-stilt':.76,'legs-crab':1.68,'legs-gecko':.97,'legs-digger':1.9,'legs-pads':.64,'legs-turtle':.88};
  grip+=Math.sqrt(soleArea)*(traction[leg.part.id]??.7);
  width=Math.max(width,Math.abs(leg.foot[0])+span*.5);
 }
 const bodyW=width*2*d.size*view,bodyH=(height+travel)*d.height*view;
 // More/larger ground contacts spread load; larger creatures and armour add weight.
 const weight=BODIES[d.form].mass*d.height*d.size**2.45+(armor[d.backPiece]??0)*.38;
 const bearing=area*d.size**2/weight;
 const feet=rig.legs.length,balance=rig.legs.reduce((n,l)=>n+l.side,0);
 const balanced=feet>=2&&Math.abs(balance)<=1&&rig.legs.some(l=>l.side<0)&&rig.legs.some(l=>l.side>0);
 const result={
  height:bodyH,width:bodyW,bearing,balanced,feet,grip:grip/(weight*.9),
  tunnel:bodyH<=COURSE.height&&bodyW<=COURSE.width,mud:bearing>=COURSE.float,
  ridge:bodyW<=.99&&balanced,reeds:bearing>=.66&&feet>=4,
  crosswind:bodyH<=1.01&&bodyW<=1.48,scree:grip/(weight*.9)>=1.08&&balanced,
 };
 profiles.set(d,result);return result;
}
export const laneAt=x=>x<=-COURSE.mudEdge?'tunnel':x>=COURSE.mudEdge?'mud':null;
const onCrossing=z=>z<COURSE.near&&z>COURSE.far;
export function advanceBurrow(p,dx,dz,dt,speed,traits,stage=0){
 const level=HABITATS[stage]??HABITATS[0];
 const c=COURSE,b={...p,feedback:null};
 const wet=stage!==2&&onCrossing(p.z)&&laneAt(p.x)==='mud',floats=traits[level.right];
 const d=Math.hypot(dx,dz),moving=d>.005,multiplier=wet?(floats?(stage===1?.59:.68):.55):1;
 if(moving){
  const angle=Math.atan2(dx,dz),turnSpeed=.28+.72*clamp(Math.cos(wrap(angle-p.face))*Math.SQRT2,0,1);
  const dist=Math.min(d,dt*speed*multiplier*turnSpeed);
  const x=clamp(p.x+dx/d*dist,-c.half,c.half),z=clamp(p.z+dz/d*dist,c.front,c.back);
  // Stop diagonal movement from clipping through the central bank or tunnel pillars.
  const valid=(x,z)=>{
   if(!onCrossing(z))return null;
   const lane=laneAt(x);
   if(!lane)return 'bank';
   if(lane==='tunnel'){
    if(!traits[level.left]){
     if(stage===1)return traits.balanced?'wide':'balance';
     return traits.height>(stage===2?1.01:c.height)?'high':'wide';
    }
    const room=stage===1?Math.max(.13,.61-traits.width*.42):Math.max(.11,c.tunnelGap-traits.width/2);
    if(Math.abs(x-c.tunnelX)>room)return 'align';
   }else if(stage===2&&!traits.scree)return 'grip';
   return null;
  };
  const blocked=valid(x,z);b.feedback=blocked;
  if(!blocked){b.x=x;b.z=z;}
  else if(!valid(x,p.z))b.x=x;
  else if(!valid(p.x,z))b.z=z;
  b.face=turnYaw(p.face,angle,dt);
 }else b.power=Math.max(0,p.power-dt*6);
 if(moving)b.power=Math.hypot(b.x-p.x,b.z-p.z)>.001?Math.min(1,p.power+dt*7):Math.max(0,p.power-dt*7);
 const zone=stage!==2&&onCrossing(b.z)&&laneAt(b.x)==='mud';
 b.sink=zone?Math.min(.82,p.sink+dt*(floats?.03:1.50)):Math.max(0,p.sink-dt*2.7);
 if(zone&&floats)b.sink=Math.min(.14,b.sink);
 if(zone&&!floats){
  b.feedback='sinking';
  if(b.sink>=.77){const near=p.z>0;b.x=c.mudX;b.z=near?c.near+.37:c.far-.37;b.sink=0;b.power=0;b.feedback='mud';}
 }
 if(p.z>c.far&&b.z<=c.far)b.via=laneAt(p.x)==='tunnel'?level.left:level.right;
 if(!p.found&&b.z<c.far&&Math.hypot(b.x-c.seed.x,b.z-c.seed.z)<.44)b.found=true;
 return b;
}
export function routePoints(p,route,stage=0){
 const level=HABITATS[stage]??HABITATS[0],side=route===level.left?'tunnel':'mud';
 const c=COURSE,x=side==='tunnel'?c.tunnelX:c.mudX;
 if(p.z<c.far)return [[x,c.far-.42],[c.seed.x,c.seed.z]];
 const points=[];
 if(p.z>=c.near)points.push([x,c.near+.43]);
 else if(laneAt(p.x)!==side)points.push([p.x,c.near+.45],[x,c.near+.43]);
 return points.concat([[x,c.far-.46],[c.seed.x,c.seed.z]]);
}
