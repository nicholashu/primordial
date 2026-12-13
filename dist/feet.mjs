import {clamp,lerp,wrap} from './core.mjs';
const clampVec=(x,z,max)=>{const d=Math.hypot(x,z);return d>max?[x*max/d,z*max/d]:[x,z];};
export const newStepState=()=>({feet:new Map(),last:null,v:[0,0],yaw:0,clock:0});
export function worldToCreature([x,y,z],root){
 const c=Math.cos(root.face),s=Math.sin(root.face);
 return [(x-root.x)*c-(z-root.z)*s,y,(x-root.x)*s+(z-root.z)*c];
}
const world=(a,root)=>{
 const [x,,z]=a,c=Math.cos(root.face),s=Math.sin(root.face);
 return [root.x+x*c+z*s,root.z+z*c-x*s];
};
const ease=x=>x*x*(3-2*x);
/** Place a foot in world coordinates for stance; only move it above the ground during swing. */
export function stepFeet(state,anchors,root,elapsed){
 const dt=clamp(Number(elapsed)||0,0,.06),last=state.last;
 state.clock+=dt;
 const reset=!last||Math.hypot(root.x-last.x,root.z-last.z)>.53||Math.abs(root.scale-(last?.scale??root.scale))>.001;
 const speed=reset||dt<=.0001?[0,0]:[(root.x-last.x)/dt,(root.z-last.z)/dt];
 state.v=reset?[0,0]:[lerp(state.v[0],speed[0],clamp(dt*13,0,1)),lerp(state.v[1],speed[1],clamp(dt*13,0,1))];
 const turn=reset||dt<=.0001?0:clamp(wrap(root.face-last.face)/dt,-10,10);
 state.yaw=reset?0:lerp(state.yaw,turn,clamp(dt*22,0,1));
 state.last={...root};if(reset)state.feet.clear();
 const nominal=new Map(anchors.map(a=>[a.id,world(a.foot,root)]));
 for(const id of state.feet.keys())if(!nominal.has(id))state.feet.delete(id);
 for(const a of anchors)if(!state.feet.has(a.id))state.feet.set(a.id,{ground:nominal.get(a.id),swing:null,landed:state.clock});
 for(const f of state.feet.values())if(f.swing&&state.clock-f.swing.start>=f.swing.duration){
  f.ground=f.swing.to;f.swing=null;f.landed=state.clock;
 }
 const moving=Math.hypot(...state.v)>.10,rotating=Math.abs(state.yaw)>.42;
 const lead=clampVec(state.v[0]*.14,state.v[1]*.14,.24*root.scale);
 const landing=(a,p,leadTime=.13)=>{
  if(!rotating)return [p[0]+lead[0],p[1]+lead[1]];
  const rotated=world(a.foot,{...root,face:root.face+clamp(state.yaw*leadTime,-.75,.75)});
  const travel=clampVec(rotated[0]-p[0]+lead[0],rotated[1]-p[1]+lead[1],.29*root.scale);
  return [p[0]+travel[0],p[1]+travel[1]];
 };
 const candidates=[];
 for(const a of anchors){
  const f=state.feet.get(a.id),p=nominal.get(a.id);
  if(f.swing){
   // Ease the landing toward the new stance if the player changes direction mid-step.
   const target=landing(a,p,Math.max(.03,f.swing.duration-(state.clock-f.swing.start))*1.08);
   const adjust=clamp(dt*(rotating?11:6),0,1);
   f.swing.to=f.swing.to.map((v,i)=>lerp(v,target[i],adjust));
   continue;
  }
  const e=Math.hypot(p[0]-f.ground[0],p[1]-f.ground[1]);
  const anticipate=rotating?world(a.foot,{...root,face:root.face+clamp(state.yaw*.08,-.44,.44)}):p;
  const error=Math.hypot(anticipate[0]-f.ground[0],anticipate[1]-f.ground[1]);
  const urgency=rotating?Math.max(e,error*.69):e;
  candidates.push({f,p,e,urgency,a});
 }
 candidates.sort((a,b)=>b.urgency-a.urgency||a.f.landed-b.f.landed);
 let airborne=[...state.feet.values()].filter(x=>x.swing).length;
 const maxSwing=Math.max(1,Math.floor(anchors.length/2));
 for(const {f,p,e,urgency,a} of candidates){
  const canPivot=rotating&&e>.28*root.scale&&airborne<anchors.length-1;
  if((airborne>=maxSwing&&!canPivot)||urgency<(rotating?.10:moving?.15:.105)*root.scale)break;
  const duration=rotating?clamp(.129+a.reach*.035,.135,.177):moving?clamp(.20+a.reach*.065,.20,.30):.23;
  const target=landing(a,p,duration*.83);
  f.swing={from:f.ground,to:target,start:state.clock,duration,height:(rotating?.155:.12)*root.scale};
  airborne++;
 }
 return new Map(anchors.map(a=>{
  const f=state.feet.get(a.id);if(!f.swing)return [a.id,{point:[f.ground[0],0,f.ground[1]],planted:true}];
  const s=f.swing,r=clamp((state.clock-s.start)/s.duration,0,1),u=ease(r);
  return [a.id,{point:[lerp(s.from[0],s.to[0],u),Math.sin(r*Math.PI)*s.height,lerp(s.from[1],s.to[1],u)],planted:false}];
 }));
}
