// Card art has its own camera and a repeatable, mid-chomp pose. The live
// preview's orbit, aspect ratio, and animation clock never affect the PNG.
export const FIELD_PORTRAIT = Object.freeze({
 width:606,height:468,yaw:.28,mouth:.69,time:.42,
 eye:Object.freeze([0,2.04,5.4]),target:Object.freeze([0,.94,0]),
});
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0);
export function fieldPortraitFraming(points,{eye,right,up,forward}){
 let loX=Infinity,hiX=-Infinity,loY=Infinity,hiY=-Infinity;
 for(const p of points){
  const q=p.map((v,i)=>v-eye[i]),z=dot(q,forward);
  if(z<=.20)continue;
  const x=dot(q,right)/z,y=dot(q,up)/z;
  loX=Math.min(loX,x);hiX=Math.max(hiX,x);loY=Math.min(loY,y);hiY=Math.max(hiY,y);
 }
 const {width,height}=FIELD_PORTRAIT,aspect=width/height;
 const focal=Math.min(1.77*aspect/Math.max(.001,hiX-loX),1.70/Math.max(.001,hiY-loY),5);
 const sx=focal/aspect,sy=focal;
 const cx=(loX+hiX)/2,cy=(loY+hiY)/2;
 return Number.isFinite(cx+cy)?{scale:[sx,sy],offset:[-cx*sx,-cy*sy]}:{scale:[1,1],offset:[0,0]};
}

export const FIELD_CARD_CAMERA = Object.freeze({yaw:FIELD_PORTRAIT.yaw,zoom:1});
export function fieldCardPose({yaw,zoom}={}){
 const angle=Number.isFinite(yaw)?((yaw+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI:FIELD_PORTRAIT.yaw;
 return {yaw:angle,zoom:Number.isFinite(zoom)?Math.max(.72,Math.min(1.32,zoom)):1};
}
export function zoomPortraitFrame(frame,value){
 const zoom=fieldCardPose({zoom:value}).zoom;
 return {scale:frame.scale.map(x=>x*zoom),offset:frame.offset.map(x=>x*zoom)};
}

// Once captured as a drag or scroll, returning to the origin is not a tap.
export function portraitGesture(current,dx,dy){
 if(current!=='pending')return current;
 if(Math.max(Math.abs(dx),Math.abs(dy))<6)return 'pending';
 return Math.abs(dx)>=Math.abs(dy)?'turn':'scroll';
}
