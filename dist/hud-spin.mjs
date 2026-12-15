import {assemble} from './assembly.mjs';
import {createIdleMotion,idleBob,idleKneeFlex} from './idle-motion.mjs';

// The portrait has its own idle clock so walking never cancels a gesture.
export function turntable(panel,parts,design,palette){
 const canvas=document.createElement('canvas');
 canvas.width=192;canvas.height=160;canvas.setAttribute('aria-hidden','true');
 const g=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 if(!g)return null;
 panel.replaceChildren(canvas);
 const idle=createIdleMotion(),mesh=[];
 const fit=([x,y,z])=>[x,y*design.height/design.size,z];
 const emit=(a,b,c,col)=>mesh.push({points:[fit(a),fit(b),fit(c)],paint:'rgb('+col.map(v=>Math.round(v*255)).join(',')+')'});
 const pose={design,palette,phase:0,power:0,emit};
 assemble(parts,{...pose,time:0,breath:0});
 let low=Infinity,high=-Infinity,radius=0;
 for(const face of mesh)for(const [x,y,z] of face.points){
  low=Math.min(low,y);high=Math.max(high,y);radius=Math.max(radius,Math.hypot(x,z));
 }
 const mid=(low+high)/2,scale=Math.min(82/radius,132/(high-low+.34*radius));
 let last=-Infinity,still=false,elapsed=0;
 return (now,reduced)=>{
  if(reduced&&still)return;
  if(!reduced&&!still&&now-last<1/16)return;
  if(!reduced&&!still&&Number.isFinite(last))elapsed+=Math.min(.1,now-last);
  last=now;still=reduced;
  const time=reduced?0:elapsed,index=(time%6)*16;
  const expression=idle.tick(time,{design,screen:'portrait',reduced});
  const breath=idleBob(time,!reduced);
  mesh.length=0;
  assemble(parts,{...pose,time,...expression,breath,kneeFlex:idleKneeFlex(breath,!reduced)});
  const yaw=.41+index*Math.PI/48,s=Math.sin(yaw),c=Math.cos(yaw);
  const scan=160*Math.max(0,Math.min(1,(index-16)/16,(84-index)/16));
  const project=([x,y,z])=>{
   const d=c*x-s*z;
   return [96+scale*(c*z+s*x),80+scale*(mid-y-.17*d),d];
  };
  const faces=mesh.map(({points,paint})=>{
   const [a,b,c]=points.map(project);
   return {a,b,c,paint,depth:a[2]+b[2]+c[2]};
  }).sort((a,b)=>b.depth-a.depth);
  g.clearRect(0,0,192,160);g.lineJoin='round';
  function draw(wire){
   for(const {a,b,c,paint} of faces){
    g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(b[0],b[1]);g.lineTo(c[0],c[1]);g.closePath();
    g.fillStyle=wire?'#10332e':paint;g.fill();
    g.strokeStyle=wire?'#52f5a2':paint;g.lineWidth=wire?1.15:.65;g.stroke();
   }
  }
  g.fillStyle='#11232e';g.fillRect(0,0,192,160);
  if(scan<160)draw(false);
  if(scan>0){
   g.save();g.beginPath();g.rect(0,160-scan,192,scan);g.clip();
   g.fillStyle='#11232e';g.fillRect(0,0,192,160);
   g.strokeStyle='#244946';g.lineWidth=.65;g.beginPath();
   for(let j=0;j<=192;j+=16){g.moveTo(j,0);g.lineTo(j,160);g.moveTo(0,j);g.lineTo(192,j)}
   g.stroke();draw(true);g.restore();
  }
  g.strokeStyle='#326754';g.lineWidth=1;g.strokeRect(8,8,176,144);
  g.beginPath();
  for(const x of [8,184])for(const y of [8,152]){
   g.moveTo(x<96?2:190,y);g.lineTo(x<96?23:169,y);
   g.moveTo(x,y<80?2:158);g.lineTo(x,y<80?23:137);
  }
  g.lineWidth=2;g.strokeStyle='#66ffb6';g.stroke();
  g.save();g.shadowColor='#40ffab';g.shadowBlur=6;g.fillStyle='#a4ffbc';
  if(scan>0&&scan<160)g.fillRect(0,160-scan,192,2);
  g.restore();
  g.fillStyle='#01102240';for(let k=0;k<160;k+=4)g.fillRect(0,k,192,1);
 };
}
