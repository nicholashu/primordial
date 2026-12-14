import {CIRCUIT,WILD_COURSES,wildStart,wildStep,ringX,readWildTimes,saveWildTime} from './wild-courses.mjs';
import {createCoursePicker} from './wild-picker.mjs';
import {drawWildWorld,drawWildEffects} from './wild-world.mjs';
import {drawWildFinish,drawWildMarkers} from './wild-markers.mjs';

const $=id=>document.getElementById('wild-'+id);
const display=seconds=>seconds.toFixed(2)+' s';
function hint(course,s){
 const gate=course.goals[s.passed],rail=course.rails[s.jumps.cleared.length];
 if(s.finished)return 'Course clear!';
 if(s.blocked)return ringX(course,gate,s.time)<s.player.x?'Steer left to reach the ring':'Steer right to reach the ring';
 if(s.jumps.blocked)return 'Keep moving and jump!';
 if(!s.time)return course.brief;
 if(rail&&(!gate||rail.d<gate.d)){
  if(rail.d+s.player.z<1.28)return 'Jump now!';
  return rail.pad?'Aim for the red cap or jump':'Jump the reef';
 }
 if(!gate)return 'Cross the finish line!';
 if(s.boost>0)return 'Speed boost!  ·  '+s.passed+' / '+course.goals.length;
 return (course.id==='tide'?'Ride through the rings':'Follow the flowers')+'  ·  '+s.passed+' / '+course.goals.length;
}
export function wildPlay({db,start,exit,fx}){
 const times=readWildTimes(db);
 const bar=$('hud').querySelector('.wild-progress i');
 let course,state,index,circuit=false,covered=0;
 function enter(i,time=0){
  index=i;course=WILD_COURSES[i];state=wildStart(time);
  $('name').textContent=course.name;
  $('result').hidden=true;
  start(time>0);sync();
 }
 function begin(selection){
  circuit=selection===CIRCUIT;
  covered=0;
  enter(circuit?0:selection);
 }
 const pick=createCoursePicker(WILD_COURSES,CIRCUIT,begin);
 const open=()=>pick(times);
 $('open').onclick=$('switch').onclick=open;
 $('exit').onclick=exit;
 $('retry').onclick=$('again').onclick=()=>begin(circuit?CIRCUIT:index);
 $('next').onclick=()=>circuit?open():begin((index+1)%WILD_COURSES.length);
 function sync(){
  const event=circuit?CIRCUIT:course;
  const dist=covered+Math.max(0,-state.player.z);
  $('clock').textContent=display(state.time);
  bar.style.transform='scaleX('+dist/event.length+')';
  const message=hint(course,state);
  $('action').classList.toggle('urgent',message==='Jump now!'||state.blocked||!!state.jumps.blocked);
  if($('action').textContent!==message)$('action').textContent=message;
  const distance=Math.floor(dist)+' / '+event.length+' m';
  if($('distance').textContent!==distance)$('distance').textContent=distance;
  if(state.finished){
   $('verdict').textContent=saveWildTime(db,times,event,state.time);
   $('time').textContent=display(state.time);
   $('best').textContent=event.name+'  ·  Best '+display(times[event.id]);
   $('next').textContent=circuit?'Courses':'Next course';
   $('result').hidden=false;$('next').focus({preventScroll:true});
  }
 }
 return {
  open,get course(){return course;},get state(){return state;},
  target(distance){
   const ring=course.goals[state.passed];
   if(ring){
    const x=ringX(course,ring,state.time);
    if(distance({x,z:-ring.d},.9)<38)return [x,-ring.d-.14];
   }
   const pad=course.rails[state.jumps.cleared.length]?.pad;
   if(pad&&distance({x:pad.x,z:-pad.d},.14)<34)return [pad.x,-pad.d-1.65];
   return null;
  },
  step(input){
   const prev=state;
   state=wildStep(course,prev,input);
   if(state===prev)return;
   if(state.finished){
    fx.play('seed');
    if(circuit&&index+1<WILD_COURSES.length){
     covered+=course.length;
     enter(index+1,state.time);return;
    }
   }else if(state.passed!==prev.passed)fx.play('fly'+(1+prev.passed%3));
   else if(state.jumps.cleared.length>prev.jumps.cleared.length)fx.play('fly3');
   else if(!prev.jumps.blocked&&state.jumps.blocked)fx.play('bonk');
   sync();
  },
  draw(bake,tools,time,reduced){
   bake(course.id,()=>{drawWildWorld(course,tools);drawWildFinish(course,tools);});
   if(!reduced)drawWildEffects(course,tools,time,state.player);
   drawWildMarkers(course,state,tools,reduced?0:time);
  }
 };
}
