import {BODIES} from './bodies.mjs';
import {creatureRig} from './assembly.mjs';
import {clamp,wrap} from './core.mjs';

export const COURSE=Object.freeze({
 half:3.37, back:4.2,front:-4.55, near:1.52,far:-1.66,height:1.28,width:1.42,
 tunnelX:-2.04,mudX:2.04,tunnelGap:.81,mudEdge:.97, float:.46,
 seed:Object.freeze({x:0,z:-3.68}),
});
export const newBurrow=()=>({x:0,z:3.18,face:.63*Math.PI,power:0,sink:0,found:false,via:null,feedback:null});

const footprints=new WeakMap(),profiles=new WeakMap();
function print(part,floor){
 if(footprints.has(part))return footprints.get(part);
 const points=part.vertices.filter(p=>p[1]<floor+.071);
 const extent=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
 const info={x:extent(0),z:extent(2)};footprints.set(part,info);return info;
}
export function burrowTraits(pieces,d){
 if(!pieces)return {height:1.52,width:1.10,bearing:.24,tunnel:false,mud:false};
 if(profiles.has(d))return profiles.get(d);
 const rig=creatureRig(pieces,d),head=pieces.get(d.headPiece),view=BODIES[d.form].preview??1;
 const rear=rig.torso.vertices.map(rig.move),headY=rig.move(rig.torso.sockets.head)[1];
 const travel=(d.stride-.59)*.31+rig.legLift;
 const armor={'back-shell':.08,'back-armour':.06,'back-spines':.10,'back-frill':.06,'back-wings':.02};
 const height=Math.max(Math.max(...rear.map(p=>p[1]))+(armor[d.backPiece]??0),headY+Math.max(...head.vertices.map(p=>p[1]))*d.head);
 let width=Math.max(...rear.map(p=>Math.abs(p[0])),...head.vertices.map(p=>Math.abs(p[0])*d.head)),area=0;
 for(const leg of rig.legs){
  const foot=print(leg.part,leg.floor),span=foot.x*leg.length,depth=foot.z*leg.length;
  area+=span*depth;width=Math.max(width,Math.abs(leg.foot[0])+span*.5);
 }
 const bodyW=width*2*d.size*view,bodyH=(height+travel)*d.height*view;
 // More/larger ground contacts spread load; larger creatures and armour add weight.
 const weight=BODIES[d.form].mass*d.height*d.size**2.45+(armor[d.backPiece]??0)*.38;
 const bearing=area*d.size**2/weight;
 const result={height:bodyH,width:bodyW,bearing,tunnel:bodyH<=COURSE.height&&bodyW<=COURSE.width,mud:bearing>=COURSE.float};
 profiles.set(d,result);return result;
}
export const laneAt=x=>x<=-COURSE.mudEdge?'tunnel':x>=COURSE.mudEdge?'mud':null;
const onCrossing=z=>z<COURSE.near&&z>COURSE.far;
export function advanceBurrow(p,dx,dz,dt,speed,traits){
 const c=COURSE,b={...p,feedback:null};
 const wet=onCrossing(p.z)&&laneAt(p.x)==='mud';
 const d=Math.hypot(dx,dz),moving=d>.005,multiplier=wet?(traits.mud?.68:.55):1;
 if(moving){
  const dist=Math.min(d,dt*speed*multiplier);
  const x=clamp(p.x+dx/d*dist,-c.half,c.half),z=clamp(p.z+dz/d*dist,c.front,c.back);
  // Stop diagonal movement from clipping through the central bank or tunnel pillars.
  const valid=(x,z)=>{
   if(!onCrossing(z))return null;
   const lane=laneAt(x);
   if(!lane)return 'bank';
   if(lane==='tunnel'){
    if(!traits.tunnel)return traits.height>c.height?'high':'wide';
    const room=Math.max(.11,c.tunnelGap-traits.width/2);
    if(Math.abs(x-c.tunnelX)>room)return 'align';
   }
   return null;
  };
  const blocked=valid(x,z);b.feedback=blocked;
  if(!blocked){b.x=x;b.z=z;}
  else if(!valid(x,p.z))b.x=x;
  else if(!valid(p.x,z))b.z=z;
  b.face=p.face+wrap(Math.atan2(dx,dz)-p.face)*Math.min(1,dt*12);
 }else b.power=Math.max(0,p.power-dt*6);
 if(moving)b.power=Math.hypot(b.x-p.x,b.z-p.z)>.001?Math.min(1,p.power+dt*7):Math.max(0,p.power-dt*7);
 const zone=onCrossing(b.z)&&laneAt(b.x)==='mud';
 b.sink=zone?Math.min(.82,p.sink+dt*(traits.mud?.03:1.50)):Math.max(0,p.sink-dt*2.7);
 if(zone&&traits.mud)b.sink=Math.min(.14,b.sink);
 if(zone&&!traits.mud){
  b.feedback='sinking';
  if(b.sink>=.77){const near=p.z>0;b.x=c.mudX;b.z=near?c.near+.37:c.far-.37;b.sink=0;b.power=0;b.feedback='mud';}
 }
 if(p.z>c.far&&b.z<=c.far)b.via=laneAt(p.x);
 if(!p.found&&b.z<c.far&&Math.hypot(b.x-c.seed.x,b.z-c.seed.z)<.44)b.found=true;
 return b;
}
export function routePoints(p,route){
 const c=COURSE,x=route==='tunnel'?c.tunnelX:c.mudX;
 if(p.z<c.far)return [[x,c.far-.42],[c.seed.x,c.seed.z]];
 const points=[];
 if(p.z>=c.near)points.push([x,c.near+.43]);
 else if(laneAt(p.x)!==route)points.push([p.x,c.near+.45],[x,c.near+.43]);
 return points.concat([[x,c.far-.46],[c.seed.x,c.seed.z]]);
}
