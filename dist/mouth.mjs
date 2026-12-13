import {clamp} from './core.mjs';

export function mouthAmount(time,{age=Infinity,moving=0,reduced=false}={}){
 if(age>=0&&age<1.56){
  if(reduced)return age<.38?.65:0;
  const pulse=(start,end)=>age>start&&age<end?Math.sin(Math.PI*(age-start)/(end-start))**.83:0;
  return Math.max(pulse(0,.98),.68*pulse(.98,1.31),.36*pulse(1.31,1.56));
 }
 if(reduced||moving>.22)return 0;
 const idle=(time+1.08)%7.4;
 return idle<.58?.43*Math.sin(Math.PI*idle/.58)**1.35:0;
}

export function jawPoint(point,hinge,amount){
 const [x,y,z]=point,[py,pz]=hinge.pivot;
 const w=clamp((z-pz)/.17,0,1),d=w*w*(3-2*w);
 const a=hinge.max*(.033+clamp(amount,0,1)*.967)*d;
 if(!a)return point;
 const c=Math.cos(a),s=Math.sin(a);
 return [x,py+(y-py)*c-(z-pz)*s,pz+(y-py)*s+(z-pz)*c];
}
