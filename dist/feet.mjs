import {clamp,lerp} from './core.mjs';
const clampVec=(x,z,max)=>{const d=Math.hypot(x,z);return d>max?[x*max/d,z*max/d]:[x,z];};
export const newStepState=()=>({feet:new Map(),last:null,v:[0,0],clock:0});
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
 state.last={...root};if(reset)state.feet.clear();
 const nominal=new Map(anchors.map(a=>[a.id,world(a.foot,root)]));
 for(const id of state.feet.keys())if(!nominal.has(id))state.feet.delete(id);
 for(const a of anchors)if(!state.feet.has(a.id))state.feet.set(a.id,{ground:nominal.get(a.id),swing:null,landed:state.clock});
 for(const f of state.feet.values())if(f.swing&&state.clock-f.swing.start>=f.swing.duration){
  f.ground=f.swing.to;f.swing=null;f.landed=state.clock;
 }
 const moving=Math.hypot(...state.v)>.10, lead=clampVec(state.v[0]*.17,state.v[1]*.17,.29*root.scale);
 const candidates=[];
 for(const a of anchors){
  const f=state.feet.get(a.id),p=nominal.get(a.id);
  if(!f.swing)candidates.push({f,p,e:Math.hypot(p[0]-f.ground[0],p[1]-f.ground[1]),a});
 }
 candidates.sort((a,b)=>b.e-a.e||a.f.landed-b.f.landed);
 let airborne=[...state.feet.values()].filter(x=>x.swing).length;
 const maxSwing=Math.max(1,Math.floor(anchors.length/2));
 for(const {f,p,e,a} of candidates){
  if(airborne>=maxSwing||e<(moving?.16:.105)*root.scale)break;
  const target=[p[0]+lead[0],p[1]+lead[1]];
  f.swing={from:f.ground,to:target,start:state.clock,duration:moving?clamp(.20+a.reach*.075,.20,.33):.23,height:.12*root.scale};
  airborne++;
 }
 return new Map(anchors.map(a=>{
  const f=state.feet.get(a.id);if(!f.swing)return [a.id,{point:[f.ground[0],0,f.ground[1]],planted:true}];
  const s=f.swing,r=clamp((state.clock-s.start)/s.duration,0,1),u=ease(r);
  return [a.id,{point:[lerp(s.from[0],s.to[0],u),Math.sin(r*Math.PI)*s.height,lerp(s.from[1],s.to[1],u)],planted:false}];
 }));
}
