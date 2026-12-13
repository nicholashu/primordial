import {loadPieces} from './assembly.mjs';
import {COURSE,HABITATS,newBurrow} from './burrow.mjs';
import {specimen,DEFAULT} from './creator.mjs';
import {runHeadlessTrial} from './headless.mjs';

export const BUILDER_KEY='primordial.sandbox-course.v1';
const spawn=newBurrow();
const names=Object.freeze(Object.fromEntries(HABITATS.flatMap(h=>[[h.left,h.leftName],[h.right,h.rightName]])));
const rules=Object.freeze({
 tunnel:'Low and narrow enough to fit.',
 mud:'Enough supporting foot area to float.',
 ridge:'Narrow body and balanced feet.',
 reeds:'Strong foot support and at least four feet.',
 crosswind:'Very low, with enough room through the arch.',
 scree:'Grippy feet and a balanced stance.',
});
const pointDefault={spawn:{x:spawn.x,z:spawn.z},seed:COURSE.seed};
const allowed=(s)=>typeof s==='string'&&Object.hasOwn(names,s);
const finite=(n,d)=>Number.isFinite(n)?n:d;
const bounded=(n,d,min,max)=>Math.max(min,Math.min(max,finite(n,d)));
const title=s=>typeof s==='string'?(s.trim().slice(0,40)||'Uncharted Crossing'):'Uncharted Crossing';
export function coursePreset(stage=0){
 const h=HABITATS[stage]??HABITATS[0];
 return {version:1,title:h.name,left:h.left,right:h.right,spawn:{...pointDefault.spawn},seed:{...pointDefault.seed}};
}
export function normalizeCourse(raw){
 const safe=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const point=(kind,min,max)=>({
  x:bounded(safe[kind]?.x,pointDefault[kind].x,-COURSE.half+.2,COURSE.half-.2),
  z:bounded(safe[kind]?.z,pointDefault[kind].z,min,max),
 });
 return {version:1,title:title(safe.title),left:allowed(safe.left)?safe.left:'tunnel',right:allowed(safe.right)?safe.right:'mud',
  spawn:point('spawn',COURSE.near+.25,COURSE.back-.2),seed:point('seed',COURSE.front+.3,COURSE.far-.25)};
}
export function readCourse(storage){
 try{return importCourse(storage.getItem(BUILDER_KEY));}catch{return coursePreset();}
}
export function writeCourse(storage,course){
 try{storage.setItem(BUILDER_KEY,JSON.stringify(normalizeCourse(course)));return true;}catch{return false;}
}
export function importCourse(json){
 if(typeof json!=='string'||json.length>10000)throw Error('Invalid course file.');
 const c=JSON.parse(json);
 if(!c||typeof c!=='object'||c.version!==1||!allowed(c.left)||!allowed(c.right))throw Error('This is not a Primordial course (version 1).');
 return normalizeCourse(c);
}
export function exportCourse(course){return JSON.stringify(normalizeCourse(course),null,2)+'\n';}
export function matchingStage(course){
 const c=normalizeCourse(course);
 if(['spawn','seed'].some(k=>c[k].x!==pointDefault[k].x||c[k].z!==pointDefault[k].z))return -1;
 return HABITATS.findIndex(h=>c.left===h.left&&c.right===h.right);
}
const fixtures=[
 {name:'Low Scout',design:specimen({...DEFAULT,height:.75,head:.75,size:.75,stride:0})},
 {name:'Webbed Hauler',design:specimen({...DEFAULT,legPiece:'legs-web'})},
];
export function inspectCourse(pieces,course){
 if(!pieces)throw Error('Creature parts are not loaded.');
 const c=normalizeCourse(course),stage=matchingStage(c);
 const simulatedStage=stage<0?0:stage;
 return {mode:'simulation',custom:stage<0,rows:fixtures.flatMap(({name,design})=>
  ['left','right'].map(side=>{
   const route=c[side],options={stage:simulatedStage,route,lane:side};
   if(stage<0)options.layout=c;
   const run=runHeadlessTrial(pieces,design,options);
   return {name,side,route,passed:run.passed,note:run.reason??`Reached the seed in ${run.time.toFixed(1)}s.`};
  })
 )};
}

if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id),svg=$('chart');
 const inputs={spawn:['spawn-x','spawn-z'],seed:['seed-x','seed-z']};
 let db;try{db=localStorage;}catch{}
 let draft=readCourse(db),drag=null,parts=null;
 const persist=()=>{$('save-state').textContent=writeCourse(db,draft)?'SAVED ON THIS DEVICE':'STORAGE UNAVAILABLE';};
 const view=(x,z)=>[50+(x/COURSE.half)*42,12+((z-COURSE.front)/(COURSE.back-COURSE.front))*76];
 const update=(change,full=true)=>{
  draft=normalizeCourse({...draft,...change});persist();render(full);
 };
 const options=(source)=>Object.entries(source).map(([value,label])=>new Option(label,value));
 $('left').replaceChildren(...options(names));
 $('right').replaceChildren(...options(names));
 $('preset').replaceChildren(new Option('Load habitat layout…',''),...HABITATS.map((h,i)=>new Option(h.name,String(i))));
 function render(full=true){
  if(full){
   $('title').value=draft.title;$('left').value=draft.left;$('right').value=draft.right;
   $('label-left').textContent=names[draft.left];$('label-right').textContent=names[draft.right];
   $('label-left').setAttribute('data-kind',draft.left);$('label-right').setAttribute('data-kind',draft.right);
   $('left-caption').textContent=rules[draft.left];$('right-caption').textContent=rules[draft.right];
  }
  for(const k of ['spawn','seed']){
   const [x,y]=view(draft[k].x,draft[k].z);
   $(k+'-marker').setAttribute('transform',`translate(${x} ${y})`);
   $(inputs[k][0]).value=Number(draft[k].x.toFixed(2));$(inputs[k][1]).value=Number(draft[k].z.toFixed(2));
  }
  $('result-label').textContent=matchingStage(draft)<0?
   'Custom layout · Run real movement physics at 60 Hz. 3D preview is not available here.':
   'Standard layout · Run actual movement physics at 60 Hz.';
  $('results').replaceChildren();
 }
 $('title').addEventListener('change',e=>update({title:e.target.value}));
 for(const side of ['left','right'])$(side).addEventListener('change',e=>update({[side]:e.target.value}));
 $('preset').addEventListener('change',e=>{
  if(e.target.value==='')return;
  update(coursePreset(Number(e.target.value)));e.target.value='';
 });
 for(const k of ['spawn','seed'])for(const [i,id] of inputs[k].entries())$(id).addEventListener('change',e=>{
  update({[k]:{...draft[k],[i===0?'x':'z']:e.target.valueAsNumber}},false);
 });
 svg.addEventListener('pointerdown',e=>{
  const k=e.target.closest('[data-marker]')?.dataset.marker;
  if(!k)return;
  drag=k;svg.setPointerCapture(e.pointerId);
 });
 svg.addEventListener('pointermove',e=>{
  if(!drag)return;
  const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const q=p.matrixTransform(svg.getScreenCTM().inverse());
  update({[drag]:{x:(q.x-50)/42*COURSE.half,z:COURSE.front+(q.y-12)/76*(COURSE.back-COURSE.front)}},false);
 });
 for(const event of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(event,()=>drag=null);
 $('check').addEventListener('click',async()=>{
  const btn=$('check');btn.disabled=true;
  try{
   if(!parts)parts=await loadPieces();
   const result=inspectCourse(parts,draft);
   $('results').replaceChildren(...result.rows.map(row=>{
    const item=document.createElement('li'),badge=document.createElement('strong'),label=document.createElement('span');
    badge.textContent=row.passed?'PASSED':'BLOCKED';
    badge.dataset.pass=String(row.passed);
    label.textContent=`${row.name} · ${names[row.route]} — ${row.note}`;item.append(badge,label);return item;
   }));
  }catch{$('result-label').textContent='Could not load the creature meshes. Try again.';}
  finally{btn.disabled=false;}
 });
 $('export').addEventListener('click',()=>{
  const url=URL.createObjectURL(new Blob([exportCourse(draft)],{type:'application/json'}));
  const link=document.createElement('a');link.href=url;link.download='primordial-course.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),800);
 });
 $('import').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try{
   if(file.size>10000)throw Error();
   update(importCourse(await file.text()));
  }catch{$('save-state').textContent='IMPORT FAILED · COURSE UNCHANGED';}
  finally{e.target.value='';}
 });
 render();
}
