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
// Order by anatomy, independent of socket order or world heading.
function quadruped(anchors){
 if(anchors.length!==4)return null;
 const side=s=>anchors.filter(a=>(a.side??Math.sign(a.foot[0]))===s)
  .sort((a,b)=>a.foot[2]-b.foot[2]);
 const l=side(-1),r=side(1);
 if(l.length!==2||r.length!==2||[l,r].some(([a,b])=>b.foot[2]-a.foot[2]<.04))return null;
 return [l[0],l[1],r[0],r[1]];
}
// Swing starts for left hind, left fore, right hind, right fore.
const rhythms={
 walk:{beats:[0,.25,.5,.75],swing:.24,lift:.105},
 trot:{beats:[0,.5,.5,0],swing:.45,lift:.145},
 gallop:{beats:[0,.53,.13,.40],swing:.58,lift:.175}
};
function advanceGait(state,legs,root,dt,speed,nominal){
 const g=state.gait;
 const mode=speed>(g?.mode==='gallop'?1.86:1.94)?'gallop':
  speed>(g?.mode==='trot'?1.36:1.46)?'trot':'walk';
 const period=clamp((mode==='walk'?.84:mode==='trot'?.91:1.01)/speed,.39,.92);
 const phase=g?g.phase+dt/period:0;
 // Keep the current rhythm until the next stride boundary.
 const rhythm=!g||phase>=1?mode:g.mode;
 const {beats,swing,lift}=rhythms[rhythm];
 state.gait={mode:rhythm,phase:phase%1};
 for(const [i,a] of legs.entries()){
  const f=state.feet.get(a.id),beat=beats[i];
  const due=phase>=1?beat<=phase-1||beat>g.phase:beat>(g?.phase??-1)&&beat<=phase;
  if(!due||f.swing)continue;
  // Land ahead by half a stance so the body passes over the planted foot.
  const duration=period*swing,lead=duration+(period-duration)*.5;
  const p=nominal.get(a.id);
  f.swing={from:f.ground,to:[p[0]+state.v[0]*lead,p[1]+state.v[1]*lead],
   start:state.clock,duration,height:lift*root.scale};
 }
}
/** Place a foot in world coordinates for stance; only move it above the ground during swing. */
export function stepFeet(state,anchors,root,elapsed){
 const dt=clamp(Number(elapsed)||0,0,.06),last=state.last;
 state.clock+=dt;
 const reset=!last||Math.hypot(root.x-last.x,root.z-last.z)>.53||Math.abs(root.scale-(last?.scale??root.scale))>.001;
 const speed=reset||dt<=.0001?[0,0]:[(root.x-last.x)/dt,(root.z-last.z)/dt];
 state.v=reset?[0,0]:[lerp(state.v[0],speed[0],clamp(dt*13,0,1)),lerp(state.v[1],speed[1],clamp(dt*13,0,1))];
 const turn=reset||dt<=.0001?0:clamp(wrap(root.face-last.face)/dt,-10,10);
 state.yaw=reset?0:lerp(state.yaw,turn,clamp(dt*22,0,1));
 state.last={...root};if(reset){state.feet.clear();state.gait=null;state.lean=0;}
 const nominal=new Map(anchors.map(a=>[a.id,world(a.foot,root)]));
 for(const id of state.feet.keys())if(!nominal.has(id))state.feet.delete(id);
 for(const a of anchors)if(!state.feet.has(a.id))state.feet.set(a.id,{ground:nominal.get(a.id),swing:null,landed:state.clock});
 for(const f of state.feet.values())if(f.swing&&state.clock-f.swing.start>=f.swing.duration){
  f.ground=f.swing.to;f.swing=null;f.landed=state.clock;
 }
 const moving=Math.hypot(...state.v)>.10,rotating=Math.abs(state.yaw)>.42;
 const legs=quadruped(anchors);
 const pace=Math.hypot(...speed)/root.scale;
 if(legs&&!rotating&&pace>.18){
  if(!state.gait)state.v=speed;
  advanceGait(state,legs,root,dt,pace,nominal);
 }else{
  state.gait=null;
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
 }
 // Lean onto supporting legs and ease back to a quiet breathing stance at rest.
 let load=0;
 if(legs)for(const [index,a] of legs.entries()){
  const swing=state.feet.get(a.id).swing;
  if(swing)load-=(index%2?1.18:.82)*Math.sign(a.foot[0])*Math.sin(Math.PI*(state.clock-swing.start)/swing.duration);
 }
 const idle=legs&&!moving&&!rotating?.012*Math.sin(state.clock*1.8):0;
 state.lean=lerp(state.lean??0,clamp(load*.047,-.055,.055)+idle,1-Math.exp(-dt*18));
 return new Map(anchors.map(a=>{
  const f=state.feet.get(a.id);if(!f.swing)return [a.id,{point:[f.ground[0],0,f.ground[1]],planted:true}];
  const s=f.swing,r=clamp((state.clock-s.start)/s.duration,0,1),u=ease(r);
  return [a.id,{point:[lerp(s.from[0],s.to[0],u),Math.sin(r*Math.PI)*s.height,lerp(s.from[1],s.to[1],u)],planted:false}];
 }));
}
