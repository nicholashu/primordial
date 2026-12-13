import {HABITATS,HABITAT_PROFILE,normalizeBurrowLayout,newBurrow,advanceBurrow,burrowTraits,routePoints} from './burrow.mjs';
import {specimen} from './creator.mjs';
import {movementSpeedMultiplier,movementWaypoints,normalizeMovementPolicy} from './movement-policy.mjs';

// Desktop advances by elapsed wall time. Emulate its normal 60 Hz frames
// exactly, without depending on device refresh or browser throttling.
export const HEADLESS_DT=1/60;
const SAMPLE_EVERY=3;
const STOP=new Set(['high','wide','mud','balance','grip','bank','align','bend','stone-reset']);
const NOTE={
 high:'The creature was too tall for this route.',wide:'The creature was too wide for this route.',
 mud:'The creature sank and was returned to dry ground.',balance:'The ridge needs feet on both sides.',
 grip:'The creature could not grip the loose stones.',bank:'The central bank blocked the route.',
 align:'The creature did not line up with the entrance.',bend:'The creature drifted outside the bend.',
 'stone-reset':'The creature sank and returned to its last foothold.',
};
const sample=(at,{x,z,face,sink,crouched})=>({at,x,z,face,sink,...(crouched?{crouched:true}:{})});

export function runHeadlessTrial(pieces,design,options={}){
 const opt=options&&typeof options==='object'?options:{};
 const stage=opt.stage===undefined?0:opt.stage;
 const habitat=Number.isInteger(stage)&&stage>=0&&stage<HABITATS.length?HABITATS[stage]:null;
 const layout=opt.layout===undefined?null:normalizeBurrowLayout(opt.layout);
 const level=layout??habitat;
 const lane=opt.lane==='right'||opt.lane==='left'?opt.lane:null;
 const route=opt.route===undefined?(level?.[lane??'left']??null):typeof opt.route==='string'?opt.route.slice(0,40):null;
 const policy=normalizeMovementPolicy(opt.movementPolicy);
 const activeRule=layout?HABITATS.find(h=>h.left===route||h.right===route):habitat;
 // No RNG is used by the shared physics. Retain the seed for repeatable
 // experiment records and future opt-in experiments, not to perturb this run.
 const seed=Number.isFinite(opt.seed)?Math.trunc(opt.seed)>>>0:1;
 const budget=Number.isFinite(opt.maxSteps)?Math.max(0,Math.min(2400,Math.trunc(opt.maxSteps))):720;
 let p=newBurrow(layout),steps=0,distance=0,maxSink=0,reason=null;
 const frames=[sample(0,p)],events=[];
 const emit=(type,code)=>events.push({at:steps*HEADLESS_DT,type,code,x:p.x,z:p.z});
 const result=(passed=false)=>({stage:habitat?stage:null,route,seed,passed,reason,steps,time:steps*HEADLESS_DT,distance,maxSink,events,frames,
  ...(!layout&&habitat&&stage<2?{courseProfile:HABITAT_PROFILE}:{}),
  ...(opt.movementPolicy!==undefined&&policy?{movementPolicy:policy}:{})});
 if(!level||(opt.layout!==undefined&&!layout)||!(route===level.left||route===level.right)||(lane&&route!==level[lane])){
  reason='Choose a valid route for this habitat.';emit('rejected','route');return result();
 }
 if(!policy){reason='Choose Ordinary, Cautious footwork, or Short quick steps.';emit('rejected','movement-policy');return result();}
 let traits,speed;
 try{
  if(!pieces||typeof pieces.get!=='function')throw new Error('missing parts');
  const d=specimen(design);
  traits=burrowTraits(pieces,d);
  speed=1.95+d.stride*.68;
 }catch{
  reason='The creature parts were unavailable.';emit('rejected','parts');return result();
 }
 const points=movementWaypoints(routePoints(p,route,stage,layout,lane),{policy,route});
 const controls=opt.crouch===true?{crouch:true}:undefined;
 let seenSinking=false;
 for(;steps<budget&&!p.found;){
  let dx=0,dz=0;
  if(points.length){
   dx=points[0][0]-p.x;dz=points[0][1]-p.z;
   if(Math.hypot(dx,dz)<.050){points.shift();dx=0;dz=0;}
  }
  const previous=p;
  const pace=movementSpeedMultiplier(policy,{step:steps,route,position:previous});
  p=advanceBurrow(previous,pace===0?0:dx,pace===0?0:dz,HEADLESS_DT,speed*pace,traits,stage,layout,controls);
  steps++;
  // Report traversed movement, not the automatic teleport back to shore.
  if(p.feedback!=='mud'&&p.feedback!=='stone-reset')distance+=Math.hypot(p.x-previous.x,p.z-previous.z);
  maxSink=Math.max(maxSink,p.sink);
  if(steps%SAMPLE_EVERY===0)frames.push(sample(steps*HEADLESS_DT,p));
  if(p.feedback==='sinking'&&!seenSinking){seenSinking=true;emit('warning','sinking');}
  if(p.via&&p.via!==previous.via)emit('crossed',p.via);
  if(p.found){emit('seed',p.via);break;}
  if(STOP.has(p.feedback)){reason=activeRule?.tips[p.feedback]??NOTE[p.feedback];emit('blocked',p.feedback);break;}
  if(!points.length){reason='The route ended before reaching the glow seed.';emit('blocked','no-seed');break;}
 }
 if(frames.at(-1).at!==steps*HEADLESS_DT)frames.push(sample(steps*HEADLESS_DT,p));
 if(p.found&&p.via===route)return result(true);
 if(!reason){
  if(p.found){reason='The seed was reached via a different route.';emit('blocked','route-mismatch');}
  else{reason='Trial aborted: step budget exhausted.';emit('aborted','budget');}
 }
 return result();
}
