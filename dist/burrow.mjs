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
const ROUTES=new Set(HABITATS.flatMap(h=>[h.left,h.right]));
const spawnPoint=Object.freeze({x:0,z:3.18});
const normalizedLayouts=new WeakSet();
export function normalizeBurrowLayout(raw){
 if(raw&&normalizedLayouts.has(raw))return raw;
 if(!raw||typeof raw!=='object'||!ROUTES.has(raw.left)||!ROUTES.has(raw.right))return null;
 const coord=(v,d,a,b)=>clamp(Number.isFinite(v)?v:d,a,b);
 const point=(k,fallback,minZ,maxZ)=>Object.freeze({
  x:coord(raw[k]?.x,fallback.x,-COURSE.half+.2,COURSE.half-.2),
  z:coord(raw[k]?.z,fallback.z,minZ,maxZ),
 });
 const layout=Object.freeze({left:raw.left,right:raw.right,
  spawn:point('spawn',spawnPoint,COURSE.near+.25,COURSE.back-.2),
  seed:point('seed',COURSE.seed,COURSE.front+.3,COURSE.far-.25),
 });
 normalizedLayouts.add(layout);
 return layout;
}
export const newBurrow=(layout)=>({...((layout&&normalizeBurrowLayout(layout)?.spawn)||spawnPoint),face:.63*Math.PI,power:0,sink:0,found:false,via:null,feedback:null});

const footprints=new WeakMap(),profiles=new WeakMap();
function print(part,floor){
 if(footprints.has(part))return footprints.get(part);
 const points=part.vertices.filter(p=>p[1]<floor+.071);
 const extent=i=>Math.max(...points.map(p=>p[i]))-Math.min(...points.map(p=>p[i]));
 const info={x:extent(0),z:extent(2)};
 if(part.id==='legs-wobblet'){
  // Its six lowest points are the actual contact polygon. The bounding box
  // overestimates the contact along all four clipped corners.
  const pad=points.filter(p=>p[1]<floor+.001);
  info.area=Math.abs(pad.reduce((sum,p,i)=>{
   const q=pad[(i+1)%pad.length];
   return sum+p[0]*q[2]-q[0]*p[2];
  },0))*.5;
 }
footprints.set(part,info);return info;
}
export function burrowTraits(pieces,d){
 if(!pieces)return {height:1.52,width:1.10,bearing:.24,tunnel:false,mud:false,ridge:false,reeds:false,crosswind:false,scree:false,balanced:false};
 if(profiles.has(d))return profiles.get(d);
 const rig=creatureRig(pieces,d),head=pieces.get(d.headPiece),view=BODIES[d.form].preview??1;
 const rear=rig.torso.vertices.map(rig.move),headY=rig.move(rig.torso.sockets.head)[1];
 const travel=(d.stride-.59)*.31+rig.legLift;
 const armor={'back-shell':.08,'back-armour':.06,'back-spines':.10,'back-frill':.06,'back-wings':.02};
 const height=Math.max(Math.max(...rear.map(p=>p[1]))+(armor[d.backPiece]??0),headY+Math.max(...head.vertices.map(p=>p[1]))*d.head);
 let axial=Math.max(...rear.map(p=>Math.abs(p[2]))),width=Math.max(...rear.map(p=>Math.abs(p[0])),...head.vertices.map(p=>Math.abs(p[0])*d.head)),area=0,grip=0;
 for(const leg of rig.legs){
  const foot=print(leg.part,leg.floor),span=foot.x*leg.length,depth=foot.z*leg.length;
  const soleArea=foot.area==null?span*depth:foot.area*leg.length**2;
  area+=soleArea;
  // Broad soil-spreading feet are not necessarily good at gripping loose stone.
  const traction={'legs-plank':.81,'legs-wobblet':.81,'legs-web':.28,'legs-stilt':.76,'legs-crab':1.68,'legs-gecko':.97,'legs-digger':1.9,'legs-pads':.64,'legs-turtle':.88};
  grip+=Math.sqrt(soleArea)*(traction[leg.part.id]??.7);
  width=Math.max(width,Math.abs(leg.foot[0])+span*.5);
  axial=Math.max(axial,Math.abs(leg.foot[2])+depth*.5);
 }
 const bodyW=width*2*d.size*view,bodyH=(height+travel)*d.height*view;
 // More/larger ground contacts spread load; larger creatures and armour add weight.
 const weight=BODIES[d.form].mass*d.height*d.size**2.45+(armor[d.backPiece]??0)*.38;
 const bearing=area*d.size**2/weight;
 const feet=rig.legs.length,balance=rig.legs.reduce((n,l)=>n+l.side,0);
 const balanced=feet>=2&&Math.abs(balance)<=1&&rig.legs.some(l=>l.side<0)&&rig.legs.some(l=>l.side>0);
 const result={
  height:bodyH,width:bodyW,length:Math.max(bodyW,axial*2*d.size*view),bearing,balanced,feet,grip:grip/(weight*.9),
  tunnel:bodyH<=COURSE.height&&bodyW<=COURSE.width,mud:bearing>=COURSE.float,
  ridge:bodyW<=.99&&balanced,reeds:bearing>=.66&&feet>=4,
  crosswind:bodyH<=1.01&&bodyW<=1.48,scree:grip/(weight*.9)>=1.08&&balanced,
 };
 profiles.set(d,result);return result;
}
export const laneAt=x=>x<=-COURSE.mudEdge?'tunnel':x>=COURSE.mudEdge?'mud':null;
const onCrossing=z=>z<COURSE.near&&z>COURSE.far;
const wetRoute=route=>route==='mud'||route==='reeds';
const tunnelRoute=route=>route==='tunnel'||route==='ridge'||route==='crosswind';
export const CROUCH_SCALE=.83;
const CENTER=Object.freeze({tunnel:COURSE.tunnelX,mud:COURSE.mudX});
export const FOOTHOLDS=Object.freeze([[.38,.75],[-.38,0],[.38,-.75]].map(Object.freeze));
// Stock profiles are shared by rendered scenery, physics and guided trials.
export const HABITAT_PROFILE='winding-lanes-v1';
export const STOCK_LEFT_LINES=Object.freeze([
 [[0,1.52],[0,.87],[.48,.34],[.48,-.29],[-.11,-1.05],[0,-1.66]],
 [[0,1.52],[0,1.30],[-.34,.83],[-.34,.25],[.39,-.44],[.39,-1.05],[0,-1.66]],
 null,
].map(path=>path&&Object.freeze(path.map(Object.freeze))));
export function stockLeftCenter(stage,z){
 const path=STOCK_LEFT_LINES[stage];
 if(!path)return COURSE.tunnelX;
 for(let i=1;i<path.length;i++){
  const [a,za]=path[i-1],[b,zb]=path[i];
  if(z>=zb)return COURSE.tunnelX+a+(b-a)*clamp((za-z)/(za-zb),0,1);
 }
 return COURSE.tunnelX;
}
export function stockTurnRoom(stage,z){
 return (stage===1?.18:.23)*smoothstep(.0,.62,Math.min(z-COURSE.far,COURSE.near-z));
}
export function softGroundFirmness(x,z){
 const lane=laneAt(x);if(!lane||!onCrossing(z))return 1;
 const edge=smoothstep(1.04,1.63,Math.abs(z))*.74;
 const stone=Math.max(...FOOTHOLDS.map(([offset,at])=>1-smoothstep(.16,.44,Math.hypot(x-CENTER[lane]-offset,z-at))));
 return Math.max(edge,stone);
}
function smoothstep(lo,hi,point){const t=clamp((point-lo)/(hi-lo),0,1);return t*t*(3-2*t);}
export function projectedWidth(traits,face){
 const length=Number.isFinite(traits.length)?traits.length:traits.width;
 return Math.hypot(traits.width*Math.cos(face),length*Math.sin(face));
}
function wetSupport(traits,route){
 const threshold=route==='reeds'?.66:COURSE.float;
 const penalty=route==='reeds'?Math.min(1,(traits.feet??4)/4):1;
 return Math.max(0,(traits.bearing??0)*penalty/threshold);
}
const lowRoof=route=>route==='tunnel'||route==='crosswind';
export function crossingSurface(x,z,stage=0,rawLayout){
 if(!Number.isFinite(x)||!Number.isFinite(z)||!onCrossing(z))return null;
 const lane=laneAt(x),level=(rawLayout&&normalizeBurrowLayout(rawLayout))||HABITATS[stage]||HABITATS[0];
 return lane==='tunnel'?level.left:lane==='mud'?level.right:null;
}
export function advanceBurrow(p,dx,dz,dt,speed,traits,stage=0,rawLayout,controls){
 const layout=rawLayout&&normalizeBurrowLayout(rawLayout);
 const level=layout||HABITATS[stage]||HABITATS[0];
 const c=COURSE,b={...p,feedback:null};
 const routeAt=x=>{const lane=laneAt(x);return lane==='tunnel'?level.left:lane==='mud'?level.right:null;};
 const startRoute=routeAt(p.x),wet=onCrossing(p.z)&&wetRoute(startRoute);
 const lifted=(controls?.lift??0)>.16;
 const support=wet?wetSupport(traits,startRoute):0,firmness=wet?softGroundFirmness(p.x,p.z):0;
 // Keep a lowered creature down while directly underneath a low roof.
 // Toggling back to stand takes effect on the bank, never inside solid rock.
 const crouched=controls?.crouch===true||(p.crouched===true&&onCrossing(p.z)&&lowRoof(startRoute)&&!traits[startRoute]);
 const height=traits.height*(crouched?CROUCH_SCALE:1);
 if(crouched)b.crouched=true;else delete b.crouched;
 const d=Math.hypot(dx,dz),moving=d>.005;
 const swimSpeed=.42+(startRoute==='reeds'?.17:.27)*Math.min(1,support);
 const multiplier=wet&&!lifted?swimSpeed+(1-swimSpeed)*firmness:1;
 if(moving){
  const angle=Math.atan2(dx,dz),turnSpeed=.28+.72*clamp(Math.cos(wrap(angle-p.face))*Math.SQRT2,0,1);
  const face=turnYaw(p.face,angle,dt);
  const loose=onCrossing(p.z)&&startRoute==='scree';
  const screePace=loose?.65+.35*clamp((traits.grip-1.08)/.65,0,1):1;
  const dist=Math.min(d,dt*speed*multiplier*turnSpeed*screePace*(crouched?.72:1));
  const x=clamp(p.x+dx/d*dist,-c.half,c.half),z=clamp(p.z+dz/d*dist,c.front,c.back);
  // Stop diagonal movement from clipping through the central bank or supports.
  const valid=(x,z)=>{
   if(!onCrossing(z))return null;
   const lane=laneAt(x),route=routeAt(x);
   if(!route)return 'bank';
   if(tunnelRoute(route)){
    const ceiling=route==='crosswind'?1.01:c.height;
    const shaped=!layout&&lane==='tunnel'&&!!STOCK_LEFT_LINES[stage];
    const yaw=shaped?Math.atan2(stockLeftCenter(stage,z-.46)-stockLeftCenter(stage,z+.46),.92):0;
    const extra=shaped?stockTurnRoom(stage,z):0;
    const span=projectedWidth(traits,face+yaw);
    const fits=route==='ridge'?traits.balanced&&span<=.99+extra:height<=ceiling&&span<=(route==='crosswind'?1.48:c.width+extra);
    if(!fits){
     if(route==='ridge')return traits.balanced?'wide':'balance';
     return height>ceiling?'high':'wide';
    }
    const room=route==='ridge'?Math.max(.13,.61+(extra*.5)-span*.42):Math.max(.11,c.tunnelGap+(extra*.5)-span/2);
    const center=shaped?stockLeftCenter(stage,z):CENTER[lane];
    if(Math.abs(x-center)>room)return shaped&&z<c.near-.34?'bend':'align';
   }else if(route==='scree'&&!traits.scree)return 'grip';
   return null;
  };
  const blocked=valid(x,z);b.feedback=blocked;
  if(!blocked){b.x=x;b.z=z;}
  else if(!valid(x,p.z))b.x=x;
  else if(!valid(p.x,z))b.z=z;
  b.face=face;
 }else b.power=Math.max(0,p.power-dt*6);
 if(moving)b.power=Math.hypot(b.x-p.x,b.z-p.z)>.001?Math.min(1,p.power+dt*7):Math.max(0,p.power-dt*7);
 const exitRoute=routeAt(b.x),zone=onCrossing(b.z)&&wetRoute(exitRoute);
 const supportHere=zone?wetSupport(traits,exitRoute):0,firmHere=zone?softGroundFirmness(b.x,b.z):1;
 const softRate=supportHere>=1?.03:Math.min(2.5,.13+3.1*(1-supportHere));
 const sinkRate=softRate*(1-firmHere)-2.2*firmHere;
 b.sink=zone&&!lifted?clamp(p.sink+dt*sinkRate,0,.82):Math.max(0,p.sink-dt*2.7);
 if(zone&&supportHere>=1)b.sink=Math.min(.14,b.sink);
 // Reset to a firm foothold only if the player actually reached it.
 if(!layout&&stage===0&&exitRoute==='mud'&&zone){
  const stone=FOOTHOLDS.findIndex(([offset,z])=>Math.hypot(b.x-c.mudX-offset,b.z-z)<.16);
  if(stone>=0&&b.sink<.075)b.restStone=stone;
 }else delete b.restStone;
 if(zone&&!lifted&&supportHere<1&&sinkRate>.12&&b.sink>.08){
  b.feedback='sinking';
  if(b.sink>=.77){
   const last=Number.isInteger(b.restStone)&&FOOTHOLDS[b.restStone];
   if(last){b.x=c.mudX+last[0];b.z=last[1];b.feedback='stone-reset';}
   else{const near=p.z>0;b.x=CENTER[laneAt(b.x)];b.z=near?c.near+.37:c.far-.37;b.feedback='mud';}
   b.sink=0;b.power=0;
  }
 }
 if(p.z>c.far&&b.z<=c.far)b.via=routeAt(p.x)??level.right;
 const goal=layout?.seed??c.seed;
 if(!p.found&&b.z<c.far&&Math.hypot(b.x-goal.x,b.z-goal.z)<.44)b.found=true;
 return b;
}
export function routePoints(p,route,stage=0,rawLayout,laneOverride){
 const layout=rawLayout&&normalizeBurrowLayout(rawLayout);
 const level=layout||HABITATS[stage]||HABITATS[0];
 const side=(laneOverride==='left'||(laneOverride!=='right'&&route===level.left))?'tunnel':'mud';
 const c=COURSE,x=side==='tunnel'?c.tunnelX:c.mudX,goal=layout?.seed??c.seed;
 if(p.z<c.far)return [[x,c.far-.42],[goal.x,goal.z]];
 const points=[];
 if(p.z>=c.near){
  if(!(!layout&&side==='tunnel'&&STOCK_LEFT_LINES[stage]&&p.z<c.near+.44&&Math.abs(p.x-x)<.09))points.push([x,c.near+.43]);
 }
 else if(laneAt(p.x)!==side)points.push([p.x,c.near+.45],[x,c.near+.43]);
 if(!layout&&side==='tunnel'&&STOCK_LEFT_LINES[stage]){
  points.push(...STOCK_LEFT_LINES[stage].filter(([,z])=>z<p.z-.05||p.z>=c.near).map(([offset,z])=>[x+offset,z]));
 }
 return points.concat([[x,c.far-.46],[goal.x,goal.z]]);
}

// Route selection alone guides to the entrance; a full run is separately opt-in.
export function routeApproachPoints(p,lane){
 if(lane!=='left'&&lane!=='right')return [];
 const side=lane==='left'?'tunnel':'mud',x=CENTER[side];
 if(p.z<=COURSE.far)return [[x,COURSE.far-.43]];
 if(p.z<COURSE.near)return laneAt(p.x)===side?[]:[[p.x,COURSE.near+.43],[x,COURSE.near+.43]];
 return [[x,COURSE.near+.40]];
}
