export const TAU=Math.PI*2;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const length=Math.hypot;
export const lerp=(a,b,t)=>a+(b-a)*t;
export const wrap=(x)=>Math.atan2(Math.sin(x),Math.cos(x));
export const turnYaw=(from,to,dt)=>from+clamp(wrap(to-from)*Math.min(1,dt*13),-5.9*dt,5.9*dt);
export const cameraMove=(side,forward,yaw)=>[
 side*Math.cos(yaw)-forward*Math.sin(yaw),-side*Math.sin(yaw)-forward*Math.cos(yaw),
];
export const mixed=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
export function limitToIsland(x,z,r=3.5){
  const d=length(x,z);return d>r?[x*r/d,z*r/d]:[x,z];
}
export function stepCreature(p,dx,dz,dt,speed,boundary=limitToIsland){
  const d=length(dx,dz);
  if(d<0.001)return {...p,power:Math.max(0,p.power-dt*6)};
  const face=Math.atan2(dx,dz);
  const turnSpeed=.28+.72*clamp(Math.cos(wrap(face-p.face))*Math.SQRT2,0,1);
  const [x,z]=boundary(p.x+dx/d*speed*dt*turnSpeed,p.z+dz/d*speed*dt*turnSpeed);
  return {x,z,face:turnYaw(p.face,face,dt),power:Math.min(1,p.power+dt*7)};
}
export function pickSeed(seeds,x,z){
  return seeds.findIndex(s=>!s.found&&length(x-s.x,z-s.z)<.38);
}

export function dragTurn(startAngle,offsetX,viewportWidth){
  if(![startAngle,offsetX,viewportWidth].every(Number.isFinite)||viewportWidth<=0)return startAngle;
  return wrap(startAngle+offsetX*TAU/clamp(viewportWidth*.76,210,610));
}
