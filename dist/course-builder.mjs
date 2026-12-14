import {RESET_SIGNAL} from './game-data.mjs';
import {installGameSelects,refreshGameSelect} from './game-select.mjs';
import {loadPieces} from './assembly.mjs';
import {COURSE,HABITATS} from './burrow.mjs';
import {specimen,DEFAULT} from './creator.mjs';
import {runHeadlessTrial} from './headless.mjs';

import {coursePreset,normalizeCourse,readCourse,writeCourse,importCourse,exportCourse,matchingStage,courseNames as names,courseHints as rules,courseLaunchHash} from './course-data.mjs';
export {BUILDER_KEY,coursePreset,normalizeCourse,readCourse,writeCourse,importCourse,exportCourse,matchingStage} from './course-data.mjs';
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
 window.addEventListener('storage',event=>{if(event.storageArea===db&&event.key===RESET_SIGNAL&&event.newValue)location.reload();});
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
   $('title').value=draft.title;$('left').value=draft.left;$('right').value=draft.right;refreshGameSelect($('left'));refreshGameSelect($('right'));
   $('label-left').textContent=names[draft.left];$('label-right').textContent=names[draft.right];
   $('label-left').setAttribute('data-kind',draft.left);$('label-right').setAttribute('data-kind',draft.right);
   $('left-caption').textContent=rules[draft.left];$('right-caption').textContent=rules[draft.right];
  }
  for(const k of ['spawn','seed']){
   const [x,y]=view(draft[k].x,draft[k].z);
   $(k+'-marker').setAttribute('transform',`translate(${x} ${y})`);
   $(inputs[k][0]).value=Number(draft[k].x.toFixed(2));$(inputs[k][1]).value=Number(draft[k].z.toFixed(2));
  }
  $('result-label').textContent=(matchingStage(draft)<0?'Custom layout':'Standard layout')+' · Check two test creatures, or play it with your own.';
  $('results').replaceChildren();
 }
 $('title').addEventListener('input',e=>{
  draft=normalizeCourse({...draft,title:e.target.value});persist();
 });
 $('title').addEventListener('blur',()=>{$('title').value=draft.title;});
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
 $('play-3d').addEventListener('click',()=>{persist();location.assign('./'+courseLaunchHash(draft));});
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

if(typeof document!=="undefined")installGameSelects(document);
