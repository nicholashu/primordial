import {COURSE,FOOTHOLDS,HABITATS,stockLeftCenter,routePoints} from './burrow.mjs';

export function fireflyTrail(stage){
 const habitat=HABITATS[stage];
 return FOOTHOLDS.flatMap(([offset,depth],index)=>[
  {route:habitat.left,index,x:stockLeftCenter(stage,depth),z:depth,caught:null},
  {route:habitat.right,index,x:COURSE.mudX+offset,z:depth,caught:null},
 ]);
}

export function catchFirefly(trail,position,time){
 const fly=trail.find(point=>point.caught===null&&Math.hypot(point.x-position.x,point.z-position.z)<.28);
 if(!fly)return null;
 fly.caught=time;
 return fly;
}

export function caughtCount(trail,route){
 return trail.filter(point=>point.route===route&&point.caught!==null).length;
}

export function pathToFirefly(position,fly,stage){
 const bends=routePoints(position,fly.route,stage).filter(([,depth])=>depth>fly.z+.05);
 return [...bends,[fly.x,fly.z]];
}

export function drawFireflies(trail,{tri,disc},time,reduced){
 for(const fly of trail){
  const {x,z,index,caught}=fly;
  const age=caught===null?0:time-caught;
  if(caught!==null&&(age>.42||reduced))continue;
  const phase=reduced?0:time*4+index*2;
  const height=.37+.045*Math.sin(phase)+age*1.6;
  const radius=.088*(1-age/.43);
  const wing=radius*(1.4+.4*Math.cos(phase*3));
  const crown=[x,height+radius,z],tip=[x,height-radius,z];
  if(caught===null)disc(x,.079,z,.12,.12,[.86,.92,.49],8);
  for(const side of [-1,1]){
   const edge=[x+side*radius,height,z];
   tri(crown,edge,tip,side<0?[1,1,.77]:[.85,1,.22],false);
   tri([x,height,z], [x+side*wing,height+radius*1.5,z-.03], [x+side*wing,height+.02,z],[.73,.99,.96],false);
  }
 }
}
