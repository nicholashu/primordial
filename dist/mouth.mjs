import {clamp} from './core.mjs';

function seedMouth(age,reduced){
 if(age>=0&&age<1.56){
  if(reduced)return age<.38?.65:0;
  const pulse=(start,end)=>age>start&&age<end?Math.sin(Math.PI*(age-start)/(end-start))**.83:0;
  return Math.max(pulse(0,.98),.68*pulse(.98,1.31),.36*pulse(1.31,1.56));
 }
 return 0;
}

// Idle expressions are visual only. Collection still owns the seed chomp.
const neutral=Object.freeze({mouth:0,tongue:0,tilt:0,nod:0,squint:0,perk:0,tail:0});
const pulse=(t,a,b)=>t>a&&t<b?Math.sin(Math.PI*(t-a)/(b-a))**1.4:0;
export function expressionPose(time,{age=Infinity,moving=0,reduced=false,idle=true}={}){
 if(age>=0&&age<1.56)return {...neutral,mouth:seedMouth(age,reduced)};
 if(!idle||reduced||moving>.22)return neutral;
 const t=(time%15+15)%15;
 const curious=pulse(t,1.2,2.7), chomp=pulse(t,5.8,6.5), chew=pulse(t,6.51,6.87);
 const blep=pulse(t,9.1,10.3), pleased=pulse(t,12,13.55);
 return {mouth:Math.max(.84*chomp,.48*chew,.58*blep,.27*pleased),
  tongue:blep**1.4,tilt:.14*curious-.075*blep,nod:.085*chomp+.035*blep-.09*pleased,
  squint:Math.max(chomp*.7,pleased),perk:.19*curious+.13*pleased,tail:.12*pleased};
}
export function mouthAmount(time,options){return expressionPose(time,options).mouth;}

const anchors=new WeakMap();
export function tongueMesh(head,opening,amount){
 if(!head.jaw||amount<=.04||opening<=.18)return [];
 const j=head.jaw;
 let anchor=anchors.get(head);
 if(!anchor){
  const lip=head.vertices.slice(j.start,j.end).reduce((a,b)=>a[2]>b[2]?a:b);
  anchor={tip:[0,lip[1],lip[2]],wide:clamp(Math.abs(lip[0])*.48,.033,.088)};
  anchors.set(head,anchor);
 }
 const [,y,z]=jawPoint(anchor.tip,j,opening),w=anchor.wide;
 const tip=z+.17*amount, end=y-.021*amount+.017;
 const a=[-w,y+.029,z-.075],b=[w,y+.029,z-.075],
  c=[w*.73,end,tip-.027],d=[w*.39,end,tip],e=[-w*.39,end,tip],f=[-w*.73,end,tip-.027];
 return [[a,b,c],[a,c,f],[f,c,d],[f,d,e]];
}

export function jawPoint(point,hinge,amount){
 const [x,y,z]=point,[py,pz]=hinge.pivot;
 const w=clamp((z-pz)/.17,0,1),d=w*w*(3-2*w);
 const a=hinge.max*(.033+clamp(amount,0,1)*.967)*d;
 if(!a)return point;
 const c=Math.cos(a),s=Math.sin(a);
 return [x,py+(y-py)*c-(z-pz)*s,pz+(y-py)*s+(z-pz)*c];
}
