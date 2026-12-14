// Styles use the same eye meshes in the workshop, picker, portrait and game.
export const EYE_STYLES=Object.freeze(['Round','Slit','Sleepy','Cyclops','Snail','Puppy','Tiny','Trio']);
const at=([x,y,z],a=0,b=0,c=0)=>[x+a,y+b,z+c];
export function eyePlacements(sockets,style){
 const {eye,mid}=sockets;
 const sideEye=side=>[side*eye[0],eye[1],eye[2]];
 if(style==='Cyclops')return [{at:mid,yaw:0,scale:[1.22,1.22,1.22]}];
 if(style==='Trio')return [
  ...[-1,1].map(side=>({at:at(sideEye(side),0,-.018,.012),yaw:side*.84,scale:[.68,.70,.76]})),
  {at:at(mid,0,.135,.042),yaw:0,scale:[.72,.76,.78]},
 ];
 return [-1,1].map(side=>{
  const base=sideEye(side);
  if(style==='Snail'){
   const root=at(base,-side*.055,.020,-.043),tip=at(base,side*.047,.305,.085);
   return {at:tip,yaw:side*.18,scale:[.85,.90,.88],stalk:{root,tip:at(tip,0,-.027,-.016)}};
  }
  if(style==='Puppy')return {at:at(base,side*.019,.018,.023),yaw:side*.68,scale:[1.28,1.35,1.19]};
  if(style==='Tiny')return {at:at(base,-side*.016,.003,.012),yaw:side*.82,scale:[.48,.53,.72]};
  return {at:base,yaw:side*.91,scale:[1,1,1]};
 });
}
export function positionEye([x,y,z],eye,squeeze=1){
 const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw),[sx,sy,sz]=eye.scale;
 return at(eye.at,x*sx*c+z*sz*s,y*sy*squeeze,z*sz*c-x*sx*s);
}
export function eyeStalk({root,tip}){
 const vertices=[],faces=[],n=6;
 for(const [u,r] of [[0,.058],[.51,.038],[1,.048]]){
  const center=root.map((v,i)=>v+(tip[i]-v)*u);
  for(let j=0;j<n;j++){
   const angle=2*Math.PI*j/n;
   vertices.push(at(center,r*Math.cos(angle),0,r*Math.sin(angle)));
  }
 }
 for(let i=0;i<2;i++)for(let j=0;j<n;j++){
  const a=i*n+j,b=i*n+(j+1)%n,c=b+n,d=a+n;
  faces.push([a,b,c,j%3===0?1:0],[a,c,d,j%3===0?1:0]);
 }
 for(let j=1;j<n-1;j++)faces.push([2*n,2*n+j,2*n+j+1,1]);
 return {id:'eye-stalk',kind:'eye',vertices,faces};
}
