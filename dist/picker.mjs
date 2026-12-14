import {centerThumbnail} from './picker-thumbnail.mjs';
import {eyePlacements,positionEye,eyeStalk} from './eye-styles.mjs';
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
export function bindRail(root,{items,pick}){
 const rail=root.querySelector('.forms'),[prev,next]=root.querySelectorAll('.body-page');
 const caption=root.parentElement.querySelector('.choice-label');
 const buttons=[...rail.querySelectorAll('button')];
 let disabled=false,value=null;
 function arrows(){
  prev.disabled=disabled||rail.scrollLeft<=2;
  next.disabled=disabled||rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2;
 }
 function reveal(){
  if(!rail.clientWidth)return;
  const b=buttons.find((_,i)=>items[i].id===value);
  if(b){
   const r=b.getBoundingClientRect(),bounds=rail.getBoundingClientRect();
   if(r.left<bounds.left-1||r.right>bounds.right+1)rail.scrollBy({left:r.left-bounds.left-(bounds.width-r.width)/2,behavior:'instant'});
  }
  arrows();
 }
 buttons.forEach((b,i)=>{
  b.addEventListener('click',()=>pick(items[i].id));
  b.addEventListener('keydown',e=>{
   const index=e.key==='ArrowLeft'?i-1:e.key==='ArrowRight'?i+1:e.key==='Home'?0:e.key==='End'?buttons.length-1:-1;
   if(buttons[index]){e.preventDefault();buttons[index].focus();}
  });
 });
 for(const [b,d] of [[prev,-1],[next,1]])b.addEventListener('click',()=>{
  rail.scrollBy({left:d*rail.clientWidth*.77,behavior:reduced()?'instant':'smooth'});
 });
 rail.addEventListener('scroll',arrows,{passive:true});
 new ResizeObserver(arrows).observe(rail);
 return {reveal,get value(){return value;},select(id){
  const changed=value!==id;value=id;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(items[i].id===id)));
  const selected=items.find(item=>item.id===id);
  if(caption)caption.textContent=selected?.label??(items.length?'':'Unavailable');
  if(changed)reveal();
 },setDisabled(on){disabled=on;for(const b of buttons)b.disabled=on;arrows();}};
}
export function eyeRailItems(parts,styles){
 return styles.map(label=>{
  const mesh=parts.get('eye-'+(['Slit','Sleepy'].includes(label)?label.toLowerCase():'round'));
  const vertices=[],faces=[];
  const radius=Math.max(...mesh.vertices.map(v=>Math.abs(v[0])));
  const sockets={eye:[radius*1.28,0,0],mid:[0,0,0]};
  const add=(part,place)=>{
   const start=vertices.length;vertices.push(...part.vertices.map(place));
   faces.push(...part.faces.map(([a,b,c,m])=>[a+start,b+start,c+start,m]));
  };
  for(const eye of eyePlacements(sockets,label)){
   if(eye.stalk)add(eyeStalk(eye.stalk),v=>v);
   add(mesh,v=>positionEye(v,eye));
  }
  return {id:label,label,front:true,vertices,faces};
 });
}
function drawPart(node,part){
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=64;
 const g=canvas.getContext('2d');if(!g)return;
 if(!part.faces.length){
  g.strokeStyle='#d4bddf';g.lineWidth=3;g.beginPath();g.arc(48,32,16,0,Math.PI*2);g.moveTo(36.7,43.3);g.lineTo(59.3,20.7);g.stroke();
 }else{
  const points=part.vertices.map(([x,y,z])=>part.front?[x,-y,z]:[z*.85+x*.53,-y+z*.16-x*.16,x*.85-z*.53]);
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]),l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),bottom=Math.max(...y);
  const s=Math.min(81/Math.max(.001,r-l),51/Math.max(.001,bottom-t));
  const inks=['#9e85bb','#e4cdee','#6f567f','#efabbb','#b3e7de','#35233f','#efcb96','#f6eddc','#ff9285','#522c42'];
  const depth=f=>points[f[0]][2]+points[f[1]][2]+points[f[2]][2];
  for(const [a,b,c,m] of [...part.faces].sort((f,h)=>depth(f)-depth(h))){
   g.beginPath();
   [a,b,c].forEach((i,n)=>{const p=points[i];g[n?'lineTo':'moveTo'](48+(p[0]-(l+r)/2)*s,32+(p[1]-(t+bottom)/2)*s);});
   g.closePath();g.fillStyle=g.strokeStyle=inks[m];g.lineWidth=.6;g.fill();g.stroke();
  }
 }
 centerThumbnail(g);
 node.append(canvas);
}
export function partPicker(field,{items,pick}){
 const root=field.querySelector('.body-chooser'),rail=root.querySelector('.forms');
 for(const item of items){
  const b=document.createElement('button');b.type='button';b.dataset.pieceOption=item.id;
  b.title=item.label;b.setAttribute('aria-label',item.label);
  const thumb=document.createElement('span');thumb.className='body-thumbnail';thumb.setAttribute('aria-hidden','true');
  drawPart(thumb,item);b.append(thumb);rail.append(b);
 }
 const picker=bindRail(root,{items,pick});picker.select(null);picker.setDisabled(!items.length);return picker;
}
