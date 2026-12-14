// Perspective poses in world units. The renderer derives its basis vectors
// from (target-eye) and uses focal/aspect for the horizontal perspective scale.
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(n,hi));
const finite=(n,d)=>Number.isFinite(n)?n:d;
const ratio=n=>clamp(finite(n,1),.20,4);

export function trialFraming(aspect=1){
 const a=ratio(aspect);
 // Side-by-side comparisons need a fixed screen silhouette: never pan with
 // a candidate. Aim above the track surface to leave sky behind the runner.
 const eye=[0,2.66,6.94],target=[0,.89,-.08];
 // On narrow displays frame by width; on wide displays cap vertical zoom
 // so the whole runner and a little foreground stay in the viewport.
 const focal=Math.min(2.60,a*2.21);
 return {eye,target,focal};
}

export function campaignFraming({x=0,z=0,yaw=0,aspect=1,portrait=false,view='follow'}={}){
 const a=ratio(aspect),look=view==='reset'?0:finite(yaw,0),inspect=view==='inspect';
 const follow=.92,bx=finite(x,0)*follow,bz=finite(z,0)*follow;
 const s=Math.sin(look),c=Math.cos(look);
 if(view==='trail'){
  return {eye:[bx+6.1*s,5.1,bz+6.1*c],target:[bx-1.3*s,.68,bz-1.3*c],focal:2.12*clamp(a/.94,.5,1)};
 }
 const r=(portrait?6.32:6.04)-(inspect?.92:0);
 const h=(portrait?2.86:2.74)-(inspect?.24:0);
 const target=[bx-.38*s,inspect?1.13:1.16,bz-.38*c];
 const eye=[bx+r*s,h,bz+r*c];
 const focal=2.20*clamp(a/.90,.45,1);
 return {eye,target,focal};
}
