import {clamp,lerp,stepCreature} from './core.mjs';
import {newJumpCourse,traverseJumps} from './jump-course.mjs';
import {WILD_TIMES_KEY} from './game-data.mjs';

// The renderer, picker and movement all use the same cross-sections.
// Distance increases towards the finish (negative world z).
export function section(course,d){
 const {path}=course;
 const i=path.findIndex(([at])=>at>=d);
 if(i<=0)return path[i===0?0:path.length-1].slice(1);
 const [a,x,w]=path[i-1],[b,y,v]=path[i],u=(d-a)/(b-a);
 return [lerp(x,y,u),lerp(w,v,u)];
}
function course(spec){
 const length=spec.path.at(-1)[0];
 const goals=spec.goals.map(([d,x])=>({d,x}));
 const rails=spec.rails.map(([d,height,side],id)=>{
  const [x,half]=section(spec,d);
  const pad=side?{d:d-.87,x:section(spec,d-.87)[0]+side*.95}:null;
  return {id:'log'+id,d,z:-d,x,half:half+.24,depth:.095,height,pad};
 });
 return {...spec,length,goals,rails};
}
export const WILD_COURSES=[
 course({
  id:'bloom',name:'Bloom Run',brief:'Weave through six flowers to chain speed boosts.',
  path:[[0,0,2.65],[3,-.6,2.55],[6,-3.3,2.15],[9,-2.35,2.4],[13,2.45,2.6],[16,3.1,2.1],[20,-.9,2.6],[23,-1.8,2.1],[26,0,2.6]],
  goals:[[3,-1.55],[6.6,-3.85],[10.8,.75],[14.4,3.7],[18.1,.28],[22,-2.4]],rails:[],
  fog:[.76,.73,.70]
 }),
 course({
  id:'caps',name:'Canopy Bounce',brief:'Jump the logs or step on red caps to spring over.',
  path:[[0,0,2.35],[4,0,2.6],[8,2.7,2.3],[10,2.75,2.3],[14,-.35,2.05],[18,-2.8,2.55],[21,-2.8,2.25],[24,.4,2.5],[28,.4,2.5]],
  goals:[],rails:[[3.7,.22,-1],[8.8,.28,1],[13.7,.32,-1],[18.7,.35,1],[21.6,.24,-1],[25.2,.38,1]],
  fog:[.72,.5,.54]
 }),
 course({
  id:'tide',name:'Tideglass Rapids',brief:'Ride the current through moving rings and jump the reefs.',
  path:[[0,0,2.6],[4,1.55,2.7],[7,3.4,2.1],[11,-.25,2.6],[15,-3.7,2.25],[18,-2.4,2.45],[23,3.5,2.25],[26,2.4,2.6],[30,-1.3,2.3],[32,-1.3,2.4]],
  goals:[[3,1.85],[8.6,1.45],[14,-3.05],[19.5,-.12],[24,3.5],[30,-1.5]],
  rails:[[6.2,.22],[16.8,.26],[27.5,.29]],fog:[.24,.36,.59]
 })
];
export const CIRCUIT={id:'circuit',name:'Wild Circuit',length:WILD_COURSES.reduce((sum,c)=>sum+c.length,0)};
export function wildStart(time=0){
 return {player:{x:0,z:0,power:0,face:Math.PI},jumps:newJumpCourse(),time,passed:0,boost:0,finished:false,blocked:false};
}
export const ringX=(course,ring,time)=>ring.x+(course.id==='tide'?.77*Math.sin(time*1.78+ring.d):0);
export const drift=d=>Math.sin((d-1)*.78)*1.42;
export function wildStep(course,state,{dx,dz,dt,speed,lift,bearing}){
 if(state.finished||(!state.time&&!dx&&!dz))return state;
 const time=state.time+dt,old=state.player;
 const current=course.id==='tide'&&!lift?drift(-old.z)*clamp(1.2-bearing,.44,1):0;
 const candidate=stepCreature(old,dx,dz,dt,speed*(state.boost>0?1.52:1),(x,z)=>[x,clamp(z,-course.length,.85)]);
 // Every rail extends past the verge. Sliding along an edge cannot bypass a jump.
 const travel=traverseJumps(state.jumps,old,candidate,lift,course.rails);
 const player=travel.player,jumps=travel.state;
 // Landing on the far edge can end a crossing a frame too low. Return to
 // the takeoff side so the player never leaves a required log behind.
 const next=course.rails[jumps.cleared.length];
 if(next&&player.z<=next.z-next.depth){
  player.z=next.z+next.depth+.001;
  jumps.crossing=null;jumps.blocked=next.id;
 }
 let passed=state.passed,boost=Math.max(0,state.boost-dt),blocked=false;
 const gate=course.goals[passed];
 if(gate&&-player.z>=gate.d-.37){
  if(Math.abs(player.x-ringX(course,gate,time))<.82){
   passed++;
   if(course.id==='bloom')boost=1.65;
  }else if(-player.z>=gate.d){
   player.z=-gate.d;blocked=true;
  }
 }
 const [x,half]=section(course,-player.z),edge=half-.27;
 player.x=clamp(player.x+current*dt,x-edge,x+edge);
 const spring=!!next?.pad&&!lift&&dz<0&&Math.abs(player.x-next.pad.x)<.58&&Math.abs(player.z+next.pad.d)<.22;
 const finished=-player.z>=course.length&&passed===course.goals.length&&jumps.cleared.length===course.rails.length;
 if(finished)player.power=0;
 return {player,jumps,passed,boost,time,blocked,spring,finished};
}

export function readWildTimes(db){
 try{
  const saved=JSON.parse(db.getItem(WILD_TIMES_KEY));
  return Object.fromEntries([...WILD_COURSES,CIRCUIT].flatMap(({id})=>Number.isFinite(saved?.[id])&&saved[id]>0?[[id,saved[id]]]:[]));
 }catch{return {};}
}
export function saveWildTime(db,times,course,seconds){
 const best=times[course.id];
 if(best&&seconds>=best)return 'Finished';
 times[course.id]=seconds;
 try{db.setItem(WILD_TIMES_KEY,JSON.stringify(times));}
 catch{return 'Best this session';}
 return best?'New best':'First clear';
}
