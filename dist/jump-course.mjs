const rail=(id,x,z,half,height)=>Object.freeze({id,x,z,half,height,depth:.095});
export const PRACTICE_LEDGE=rail('practice',.14,-.48,.52,.17);
export const LEAPFEN=Object.freeze([
 rail('root',0,1.19,1.09,.18),rail('ledge',0,-.16,1.09,.30),rail('sill',0,-1.58,1.09,.36),
]);
export const newJumpCourse=()=>({cleared:[],crossing:null,blocked:null});
const safe=(n,min,max)=>Math.max(min,Math.min(max,n));
const includes=(a,x,z)=>Math.abs(x-a.x)<a.half&&Math.abs(z-a.z)<a.depth;
export function traverseJumps(state,from,goal,height,obstacles,{track=false}={}){
 let next=track?{...goal,x:safe(goal.x,-.94,.94),z:safe(goal.z,-2.97,2.97)}:goal;
 let {crossing,cleared}=state,blocked=null;
 // Keep the same side if height drops inside the rail before clearance.
 if(crossing){
  const a=obstacles.find(o=>o.id===crossing.id);
  if(!a)crossing=null;
  else if(includes(a,next.x,next.z)&&height<a.height){
   next={...next,z:a.z+crossing.side*(a.depth+.001),power:0};blocked=a.id;crossing=null;
  }else if(!includes(a,next.x,next.z)){
   if((next.z-a.z)*crossing.side<=-a.depth&&height>=a.height-.025&&Math.abs(next.x-a.x)<a.half&&!cleared.includes(a.id))cleared=[...cleared,a.id];
   crossing=null;
  }
 }
 if(!crossing&&!blocked){
  for(const a of obstacles){
   const side=from.z>=a.z?1:-1,edge=a.z+side*a.depth;
   if((from.z-edge)*side<-.0001||(next.z-edge)*side>=0)continue;
   const denom=next.z-from.z;if(Math.abs(denom)<.00001)continue;
   const x=from.x+(next.x-from.x)*safe((edge-from.z)/denom,0,1);
   if(Math.abs(x-a.x)>=a.half)continue;
   if(height<a.height){
    next={...next,z:edge+side*.001,power:0};blocked=a.id;break;
   }
   if((next.z-a.z)*side<=-a.depth&&Math.abs(next.x-a.x)<a.half){
    if(!cleared.includes(a.id))cleared=[...cleared,a.id];
   }else crossing={id:a.id,side};
   break;
  }
 }
 return {player:next,state:{cleared,crossing,blocked}};
}

const rgb=c=>[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255];
export function drawJumpCourse(obstacles,{disc,quad,orb,stalk},cleared=[]){
 for(const r of obstacles){
  const {x,z,half,height,depth}=r,mark=cleared.includes(r.id)?0x83e1b0:0xffca85;
  const p=(a,b,c)=>[x+a,b,z+c];
  // Broad clay planks keep the collision surface visually clear.
  quad(p(-half,0,depth),p(half,0,depth),p(half,height,depth),p(-half,height,depth),rgb(0x835650),false);
  quad(p(half,0,-depth),p(-half,0,-depth),p(-half,height,-depth),p(half,height,-depth),rgb(0x755051),false);
  quad(p(-half,height,depth),p(half,height,depth),p(half,height,-depth),p(-half,height,-depth),rgb(mark),false);
  for(const end of [-1,1]){
   quad(p(end*half,0,-depth),p(end*half,0,depth),p(end*half,height,depth),p(end*half,height,-depth),rgb(0x64445b),false);
   orb(x+end*half,height+.06,z,.066,.070,.066,rgb(mark),0,0,6,4);
   stalk?.(p(end*half,0,0),p(end*half,height+.044,0),.023,.019,rgb(0xaf8176),5);
  }
  for(const side of [-1,1])disc(x,.035,z+side*.34,.23,.105,rgb(0xc59a63),8);
 }
}
