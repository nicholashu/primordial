import {seedMouth} from './mouth.mjs';

const quiet=Object.freeze({mouth:0,tongue:0,tilt:0,nod:0,squint:0,perk:0,tail:0,wing:0,crest:0,breath:0,blinkPose:0});
const nextPause=i=>[1.9,2.7,3.3,2.3,3.8][i%5];
const eased=x=>Math.sin(Math.PI*x)**2;
const gestures=[
 {name:'blink',label:'Blink',portraitAt:0.5,duration:.28,pose:p=>({blinkPose:.83*eased(p)})},
 {name:'antennae',label:'Antennae twitch',portraitAt:0.33,duration:.83,when:d=>d.crest!=='None',pose:p=>({crest:.09*eased(p)*Math.sin(p*2*Math.PI)})},
 {name:'tilt',label:'Curious tilt',portraitAt:0.5,duration:1.20,pose:p=>({tilt:.073*eased(p),nod:.026*eased(p)})},
 {name:'tail',label:'Tail swish',portraitAt:0.33,duration:1.09,when:d=>d.tailPiece!=='tail-none',pose:p=>({tail:.16*eased(p)*Math.sin(p*2*Math.PI)})},
 {name:'chomp',label:'Chomp',portraitAt:0.5,duration:.85,pose:p=>({mouth:.52*eased(p),nod:.035*eased(p)})},
 {name:'wings',label:'Wing flick',portraitAt:0.33,duration:.94,when:d=>d.backPiece==='back-wings',pose:p=>({wing:.114*eased(p)*Math.sin(p*2*Math.PI)})},
 {name:'blep',label:'Tongue out',portraitAt:0.5,duration:.89,pose:p=>({mouth:.44*eased(p),tongue:.70*eased(p),nod:.025*eased(p)})},
];

// Capture a fixed frame of the same gestures used by the live idle state machine.
export function idlePortraitChoices(design={}){
 return [{id:'rest',label:'Rest'},...gestures.filter(g=>!g.when||g.when(design)).map(g=>({id:g.name,label:g.label}))];
}
export function idlePortraitPose(id,design={}){
 const g=gestures.find(g=>g.name===id&&(!g.when||g.when(design)));
 return g?{...quiet,...g.pose(g.portraitAt)}:quiet;
}

// More of a breath than a bounce. The rig lifts the torso, not the soles.
export function idleBob(time,enabled=true){
 return enabled&&Number.isFinite(time)?.010*Math.sin(time*(2*Math.PI/3.8)):0;
}

export function idleKneeFlex(breath,enabled=true){
 return enabled&&Number.isFinite(breath)?Math.max(0,Math.min(1,(.01-breath)/.02))*.032:0;
}

export function createIdleMotion(){
 let state='rest',elapsed=0,pause=1.9,index=0,cycle=0,gesture=null,last=null,owner=null,scene=null;
 function reset(){
  state='rest';elapsed=0;pause=owner?nextPause(cycle):1.9;gesture=null;
 }
 function tick(now,{design=null,screen=null,active=true,reduced=false,seedAge=Infinity}={}){
  const dt=last===null?0:Math.max(0,Math.min(.10,now-last));
  last=now;
  if(owner!==design||scene!==screen){owner=design;scene=screen;reset();}
  if(seedAge>=0&&seedAge<1.56){
   reset();return {...quiet,mouth:seedMouth(seedAge,reduced)};
  }
  if(!active||reduced){reset();return quiet;}
  elapsed+=dt;
  if(state==='rest'){
   if(elapsed<pause)return quiet;
   do {gesture=gestures[index++%gestures.length];} while(gesture.when&&!gesture.when(design??{}));
   elapsed-=pause;state=gesture.name;
  }
  if(elapsed>=gesture.duration){cycle++;reset();return quiet;}
  return {...quiet,...gesture.pose(elapsed/gesture.duration)};
 }
 return {tick,state:()=>state};
}
