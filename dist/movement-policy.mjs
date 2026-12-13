import {COURSE,FOOTHOLDS} from './burrow.mjs';

export const MOVEMENT_POLICIES=Object.freeze({
 ordinary:Object.freeze({label:'Ordinary',description:'Follow the normal course line at the creature’s usual pace.'}),
 cautious:Object.freeze({label:'Cautious footwork',description:'Step across firm footholds in soft ground; slow down on approach.'}),
 'quick-steps':Object.freeze({label:'Short quick steps',description:'Move in brief, quick bursts with short pauses.'}),
});

export function normalizeMovementPolicy(value){
 return value===undefined?'ordinary':typeof value==='string'&&Object.hasOwn(MOVEMENT_POLICIES,value)?value:null;
}

const soft=r=>r==='mud'||r==='reeds';
// Clone the ordinary route. Cautious footwork changes only steering targets;
// the soft ground, collision, clearance and completion checks stay in physics.
export function movementWaypoints(points,{policy,route}={}){
 const path=points.map(p=>p.slice());
 if(policy!=='cautious'||!soft(route)||path.length<3)return path;
 const approach=path.at(-3),farBank=path.at(-2);
 if(approach[1]<=COURSE.near||farBank[1]>=COURSE.far||approach[0]!==farBank[0])return path;
 const x=farBank[0];
 path.splice(path.length-2,0,...FOOTHOLDS.map(([offset,z])=>[x+offset,z]));
 return path;
}

export function movementSpeedMultiplier(policy,{step,route,position}={}){
 if(policy==='quick-steps'){
  const phase=Number.isInteger(step)&&step>=0?step%18:0;
  return phase<15?1.34:0;
 }
 if(policy==='cautious'){
  const onSoft=soft(route)&&position&&position.z<COURSE.near&&position.z>COURSE.far;
  return onSoft?1:.86;
 }
 return 1;
}
