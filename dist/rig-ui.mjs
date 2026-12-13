import {partPicker} from './picker.mjs';
import {clamp} from './core.mjs';
import {normalizeRig} from './rig.mjs';
const ns='http://www.w3.org/2000/svg', sel=id=>document.getElementById(id);
const createId=type=>type+'-'+(crypto.randomUUID?.().slice(0,8)??Date.now().toString(36));
const between=(n,a,b)=>clamp(n,Math.min(a,b),Math.max(a,b));
export function applyRigLegPart(design,part){
 return {legPiece:part,rig:normalizeRig({...design.rig,legs:design.rig.legs?.map(leg=>({...leg,part}))??null})};
}
export function resetAnatomyItemPatch(tool,defaultPart){
 return tool==='legs'?{length:1,angle:0,part:defaultPart}:{dy:0,radius:1};
}
export function createRigEditor({enabled,getDesign,getContext,apply,preview,walk,onExit,legOptions=[]}){
 const panel=sel('rig-panel'),overlay=sel('rig-overlay'),stage=sel('scene'),lines=sel('rig-lines');
 const openButton=sel('rig-toggle'), spine=sel('rig-spine'),legs=sel('rig-leg'), add=sel('rig-add'),remove=sel('rig-delete'),duplicate=sel('rig-duplicate');
 const more=sel('rig-more'),modelField=sel('rig-leg-model'),applyAll=sel('rig-apply-all'),resetOne=sel('rig-reset-one');
 const model=partPicker(modelField,{items:legOptions,pick:id=>{newPart=id;if(!placement&&current)alter({part:id});else model.select(id);}});
 const mirror=sel('rig-mirror'),size=sel('rig-length'),angle=sel('rig-angle'),angleValue=sel('rig-angle-value'),status=sel('rig-status');
 const graphic=document.createElementNS(ns,'path');graphic.setAttribute('fill','none');graphic.setAttribute('stroke','#caff88');graphic.setAttribute('stroke-width','2');graphic.setAttribute('stroke-dasharray','4 4');lines.append(graphic);
 const handles=new Map();
 let active=false,tool='spine',current=null,placement=false,drag=null,origin=null,didDrop=false,newPart=null;
 openButton.disabled=!enabled;
 const exactLegs=(d,c)=>{
  if(d.rig.legs!==null)return d.rig.legs;
  const groups=[];
  for(const l of c.rig.legs){
   // While no edit has occurred, keep the authored sockets. Editable pairs are derived lazily.
   const u=clamp((l.hip[2]-c.rig.env.minZ)/(c.rig.env.maxZ-c.rig.env.minZ),0,1);
   const side=l.hip[0]<0?-1:1;
   const pair=groups.find(item=>Math.abs(item.u-u)<.027&&item.side!==side&&!item.mirror);
   if(pair){pair.mirror=true;continue;}
   groups.push({id:'base-'+groups.length,u,mirror:false,side,part:d.legPiece,length:1,angle:0});
  }
  return groups;
 };
 function rows(d,c){return tool==='spine'?d.rig.spine:exactLegs(d,c);}
 function updateControl(){
  const c=getContext();if(!active||!c)return;
  const d=getDesign(),items=rows(d,c),item=items.find(r=>r.id===current);
  spine.setAttribute('aria-pressed',String(tool==='spine'));legs.setAttribute('aria-pressed',String(tool==='legs'));
  add.textContent=placement?'Tap torso':tool==='legs'?'Add legs':'Add joint';
  add.disabled=items.length>=8&&!placement;remove.disabled=!item||(tool==='spine'&&items.length<=3);
  resetOne.disabled=!item;applyAll.disabled=placement||!items.length;
 duplicate.disabled=!item||items.length>=8;angle.disabled=!item||tool==='spine';
  size.disabled=!item;mirror.disabled=tool==='spine';
  mirror.closest('label').hidden=tool==='spine';sel('rig-leg-angle').hidden=tool==='spine';
  size.max=tool==='spine'?'1.45':'1.35';
  size.value=item?tool==='spine'?item.radius:item.length:1;
  const yaw=item&&tool==='legs'?item.angle:0;
  angle.value=yaw;
  const degrees=Math.round(yaw*180/Math.PI);
  angleValue.textContent=angle.disabled?'—':degrees+'°';
  angle.setAttribute('aria-valuetext',angle.disabled?'Select a leg':degrees+' degrees');
  const revealing=modelField.hidden&&tool==='legs';
  modelField.hidden=tool!=='legs';
  model.select((!placement&&item?.part)||newPart||d.legPiece);
  if(revealing)model.reveal();
  if(item&&tool==='legs')mirror.checked=item.mirror;
  const label=panel.querySelector('label[for="rig-length"]');
  label.textContent=tool==='spine'?'Joint width':'Leg size';
  status.hidden=!placement;
  status.textContent=placement?'Tap the torso to place the new legs.':'';
 }
 function switchTool(next){
  tool=next;more.open=false;
  const c=getContext();current=c?rows(getDesign(),c)[0]?.id??null:null;
  placement=false;drag=null;updateControl();
 }
 function setOpen(on){
  active=!!on&&enabled;more.open=false;document.body.dataset.rigEdit=active?'on':'off';
  openButton.setAttribute('aria-pressed',String(active));placement=false;drag=null;
  if(active){preview();current=getDesign().rig.spine[Math.floor(getDesign().rig.spine.length/2)]?.id;tool='spine';updateControl();}
 }
 function save(list,id=current){
  const d=getDesign();current=id;apply({rig:normalizeRig({...d.rig,[tool]:list})});updateControl();
 }
 function alter(patch){
  const c=getContext();if(!c||!current)return;
  const items=rows(getDesign(),c);
  if(!items.some(r=>r.id===current))return;
  save(items.map(r=>r.id===current?{...r,...patch}:r));
 }
 function append(u){
  const c=getContext(),d=getDesign();if(!c)return;
  const a=rows(d,c);if(a.length>=8)return;
  const id=createId(tool);
  const n=tool==='spine'?{id,u,dy:0,radius:1}:{id,u,mirror:mirror.checked,side:-1,part:newPart||d.legPiece,length:1,angle:0};
  placement=false;save([...a,n],id);
 }
 function addAtScreen(x,y){
  const c=getContext();if(!c)return;
  let best=0,dist=Infinity;
  for(let i=0;i<=50;i++){
   const u=i/50,p=c.project(c.rig.move(c.rig.env.center(u)));
   if(!p)continue;
   const d=(p[0]-x)**2+(p[1]-y)**2;if(d<dist){best=u;dist=d;}
  }
  append(clamp(best,.06,.94));
 }
 function onAdd(){
  if(didDrop){didDrop=false;return;}
  if(tool==='legs'){newPart=model.value||getDesign().legPiece;placement=!placement;updateControl();return;}
  const c=getContext(),a=rows(getDesign(),c);
  let best=0,start=.2;
  for(let i=1;i<a.length;i++){const gap=a[i].u-a[i-1].u;if(gap>best){best=gap;start=(a[i].u+a[i-1].u)/2;}}
  append(start);
 }
 spine.addEventListener('click',()=>switchTool('spine'));legs.addEventListener('click',()=>switchTool('legs'));
 add.addEventListener('click',onAdd);
 add.addEventListener('pointerdown',e=>{if(tool==='legs')origin={x:e.clientX,y:e.clientY,id:e.pointerId};});
 window.addEventListener('pointerup',e=>{
  if(origin?.id!==e.pointerId)return;
  const o=origin;origin=null;
  if(!active||tool!=='legs'||Math.hypot(e.clientX-o.x,e.clientY-o.y)<18)return;
  newPart=model.value||getDesign().legPiece;
  const r=stage.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
  didDrop=e.target===add;addAtScreen(e.clientX-r.left,e.clientY-r.top);
 });
 window.addEventListener('pointercancel',()=>{origin=null;});
 remove.addEventListener('click',()=>{
  const c=getContext();if(!c)return;const a=rows(getDesign(),c);
  if(tool==='spine'&&a.length<=3)return;save(a.filter(r=>r.id!==current),null);
 });
 duplicate.addEventListener('click',()=>{
  const c=getContext(),a=rows(getDesign(),c),item=a.find(x=>x.id===current);if(!item||a.length>=8)return;
  const id=createId(tool),u=clamp(item.u+(item.u>.8?-.16:.16),.03,.97);
  save([...a,{...item,id,u}],id);
 });
 size.addEventListener('input',()=>alter(tool==='spine'?{radius:Number(size.value)}:{length:Number(size.value)}));
 angle.addEventListener('input',()=>alter({angle:Number(angle.value)}));
 mirror.addEventListener('change',()=>{if(tool==='legs'&&!placement&&current)alter({mirror:mirror.checked});});
 applyAll.addEventListener('click',()=>{
  if(!active||tool!=='legs'||placement)return;
  const p=model.value||getDesign().legPiece;newPart=p;
  apply(applyRigLegPart(getDesign(),p));updateControl();
 });
 resetOne.addEventListener('click',()=>{
  if(!active||!current)return;
  alter(resetAnatomyItemPatch(tool,getDesign().legPiece));
 });
 sel('rig-reset').addEventListener('click',()=>{apply({rig:normalizeRig()});current=null;placement=false;updateControl();});
 sel('rig-walk').addEventListener('click',()=>{onExit();walk();});
 const make=(item)=>{
  const b=document.createElement('button');b.type='button';b.className='rig-handle';b.dataset.handleId=item.id;
  b.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;
   const ctx=getContext(),it=rows(getDesign(),ctx).find(x=>x.id===b.dataset.handleId);if(!it)return;
   current=it.id;placement=false;updateControl();
   const p=ctx.rig.env.center(it.u),a=ctx.project(p),q=ctx.project([p[0],p[1]+.1,p[2]]),u=ctx.project([p[0],p[1],p[2]+.10]);
   if(!a||!q||!u)return;
   drag={id:e.pointerId,it,x:e.clientX,y:e.clientY,U:[(u[0]-a[0])*10*(ctx.rig.env.maxZ-ctx.rig.env.minZ),(u[1]-a[1])*10*(ctx.rig.env.maxZ-ctx.rig.env.minZ)],V:[(q[0]-a[0])*10,(q[1]-a[1])*10]};
   b.setPointerCapture(e.pointerId);e.stopPropagation();e.preventDefault();
  });
  b.addEventListener('pointermove',e=>{
   if(drag?.id!==e.pointerId)return;
   const {it,U,V,x,y}=drag,dx=e.clientX-x,dy=e.clientY-y,det=U[0]*V[1]-U[1]*V[0];
   if(Math.hypot(dx,dy)<1.8)return;
   const du=Math.abs(det)>.1?(dx*V[1]-dy*V[0])/det:dx/Math.max(130,overlay.clientWidth*.44);
   const ddy=Math.abs(det)>.1?(U[0]*dy-U[1]*dx)/det:-dy/190;
   const next=clamp(it.u+du,0,1);
   if(tool==='legs')alter({u:next});
   else{
    const others=getDesign().rig.spine.filter(x=>x.id!==it.id).map(x=>x.u);
    const lo=Math.max(0,...others.filter(x=>x<it.u).map(x=>x+.026)),hi=Math.min(1,...others.filter(x=>x>it.u).map(x=>x-.026));
    alter({u:between(next,lo,hi),dy:clamp(it.dy+ddy,-.32,.45)});
   }
  });
  for(const e of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(e,e=>{if(drag?.id===e.pointerId)drag=null;});
  b.addEventListener('click',()=>{current=b.dataset.handleId;placement=false;updateControl();});
  b.addEventListener('keydown',e=>{
   const c=getContext(),item=rows(getDesign(),c).find(x=>x.id===b.dataset.handleId);
   if(!item||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();current=item.id;
   if(e.key==='ArrowLeft'||e.key==='ArrowRight')alter({u:clamp(item.u+(e.key==='ArrowRight'?.027:-.027),0,1)});
   else if(tool==='spine')alter({dy:clamp(item.dy+(e.key==='ArrowUp'?.035:-.035),-.32,.45)});
  });
  overlay.append(b);return b;
 };
 function redraw(){
  if(!active)return;
  const c=getContext();if(!c)return;const d=getDesign(),a=rows(d,c),points=[];
  const removeKeys=new Set(handles.keys());
  for(let i=0;i<a.length;i++){
   const it=a[i],b=handles.get(it.id)??make(it);
   handles.set(it.id,b);removeKeys.delete(it.id);
   const env=c.rig.env, pos=env.center(tool==='spine'?i/(a.length-1):it.u);
   if(tool==='legs'){
    const found=c.rig.legs.find(l=>l.id.startsWith(it.id+':')&&Math.sign(l.hip[0])===(it.side??-1));
    if(found)pos.splice(0,3,...found.hip);
    else{pos[0]=Math.max(.12,env.radius(it.u))*(it.side||-1)*.88;pos[1]-=.14;}
   }
   const p=c.project(tool==='legs'&&c.rig.legs.some(l=>l.id.startsWith(it.id+':')&&Math.sign(l.hip[0])===(it.side??-1))?pos:c.rig.move(pos));
   if(p)points.push(p);
   b.hidden=!p;if(p){b.style.left=p[0]+'px';b.style.top=p[1]+'px';}
   b.setAttribute('aria-label',(tool==='legs'?'Leg attachment ':'Spine joint ')+(i+1));b.setAttribute('aria-pressed',String(current===it.id));
   if(b.textContent!==String(i+1))b.textContent=String(i+1);
  }
  for(const key of removeKeys){handles.get(key).remove();handles.delete(key);}
  let path=tool==='spine'?points.map(([x,y],i)=>(i?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)).join(' '):'';
  if(tool==='legs'&&current){
   const item=a.find(row=>row.id===current);
   let selected=c.rig.legs.filter(l=>l.id.startsWith(current+':'));
   // Until the first edit the default recipe uses authored socket IDs.
   if(!selected.length&&item&&d.rig.legs===null){
    const z=c.rig.env.center(item.u)[2];
    const sides=item.mirror?[-1,1]:[item.side];
    selected=sides.map(side=>c.rig.legs.filter(l=>l.side===side)
     .sort((l,r)=>Math.abs(l.hip[2]-z)-Math.abs(r.hip[2]-z))[0]).filter(Boolean);
   }
   for(const leg of selected){
    const [x,y,z]=leg.foot,dx=leg.side*Math.sin(leg.angle),dz=Math.cos(leg.angle);
    const segments=[leg.hip,leg.foot,[x+dx*.25,y,z+dz*.25]].map(p=>c.project(p));
    if(segments.every(Boolean))path+=segments.map(([a,b],i)=>(i?' L':' M')+a.toFixed(1)+' '+b.toFixed(1)).join('');
   }
  }
  graphic.setAttribute('d',path);
 }
 return {setOpen,redraw,active:()=>active,stagePointer(e){
  if(!active||!placement||tool!=='legs')return false;
  const r=stage.getBoundingClientRect();addAtScreen(e.clientX-r.left,e.clientY-r.top);return true;
 }};
}
