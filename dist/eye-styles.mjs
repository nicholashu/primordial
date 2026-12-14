// Styles use the same eye meshes in the workshop, picker, portrait and game.
export const EYE_STYLES=Object.freeze(['Round','Slit','Sleepy','Cyclops','Snail','Puppy','Tiny','Trio']);
const at=([x,y,z],a=0,b=0,c=0)=>[x+a,y+b,z+c];
// Find the foremost triangle at a forehead point instead of offsetting a socket into the air.
export function frontOfHead(head,x,y){
 let front=-Infinity;
 for(const [i,j,k] of head.faces){
  const [a,b,c]=[head.vertices[i],head.vertices[j],head.vertices[k]];
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],det=ux*vy-uy*vx;
  if(Math.abs(det)<1e-8)continue;
  const u=((x-a[0])*vy-(y-a[1])*vx)/det,v=(ux*(y-a[1])-uy*(x-a[0]))/det;
  if(u>=-1e-6&&v>=-1e-6&&u+v<=1+1e-6)front=Math.max(front,a[2]+u*(b[2]-a[2])+v*(c[2]-a[2]));
 }
 return front;
}
const foreheads=new WeakMap();
function trioAnchor(head,sockets){
 const {mid}=sockets;
 if(!head)return {at:at(mid,0,.135,.042),pitch:0};
 if(foreheads.has(head))return foreheads.get(head);
 const [x,y,z]=mid;
 let result;
 for(let i=0;i<32;i++){
  const yy=y+.11-i*.012,center=frontOfHead(head,x,yy),
   top=frontOfHead(head,x,yy+.033),bottom=frontOfHead(head,x,yy-.033);
  if(![center,top,bottom,frontOfHead(head,x-.045,yy),frontOfHead(head,x+.045,yy)].every(Number.isFinite))continue;
  const angle=Math.atan2(top-bottom,.066),pitch=Math.max(-.86,Math.min(.6,angle));
  result={at:[x,yy,center+.004],pitch};break;
 }
 result??={at:[x,y,z],pitch:0};
 foreheads.set(head,result);return result;
}
const eyeSeats=new WeakMap();
function seatEyes(head){
 if(eyeSeats.has(head))return eyeSeats.get(head);
 const {eye,mid}=head.sockets;
 const seat=([x,y,z])=>{
  const front=frontOfHead(head,x,y);
  return [x,y,Number.isFinite(front)?front+.006:z];
 };
 // Seat the large central eye by its lower rim so a sloping brow can't bury the pupil.
 const anchors={eye:seat(eye),mid:at(seat(at(mid,0,-.055)),0,.055,-.014)};
 eyeSeats.set(head,anchors);
 return anchors;
}
export function eyePlacements(sockets,style,head){
 const {eye,mid}=head?seatEyes(head):sockets;
 const yaw=head?.sockets.gaze??.39;
 const sideEye=side=>[side*eye[0],eye[1],eye[2]];
 if(style==='Cyclops')return [{at:mid,yaw:0,scale:[1.15,1.14,1.06]}];
 if(style==='Trio')return [
  ...[-1,1].map(side=>({at:sideEye(side),yaw:side*yaw,scale:[.68,.70,.76]})),
  {...trioAnchor(head,sockets),yaw:0,scale:[.64,.68,.72]},
 ];
 return [-1,1].map(side=>{
  const base=sideEye(side);
  if(style==='Snail'){
   const root=at(base,-side*.035,-.094,-.083),tip=at(base,side*.05,.254,.054);
   return {at:tip,yaw:side*.18,scale:[.85,.90,.88],stalk:{root,tip:at(tip,0,-.027,-.016)}};
  }
  const scale=style==='Puppy'?[1.17,1.19,1.12]:style==='Tiny'?[.57,.59,.66]:[1,1,1];
  return {at:base,yaw:side*(style==='Puppy'?yaw*.58:yaw*.78),scale};
 });
}
export function positionEye([x,y,z],eye,squeeze=1){
 const c=Math.cos(eye.yaw),s=Math.sin(eye.yaw),[sx,sy,sz]=eye.scale;
 const yy=y*sy*squeeze,zz=z*sz*c-x*sx*s;
 const cp=Math.cos(eye.pitch??0),sp=Math.sin(eye.pitch??0);
 return at(eye.at,x*sx*c+z*sz*s,yy*cp-zz*sp,yy*sp+zz*cp);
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
