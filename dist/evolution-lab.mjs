import {refreshGameSelect} from './game-select.mjs';
import {lineageForest,pinnedLineage,changeLineagePin} from './lineage-tree.mjs';
import {coachCrossing} from './crossing-coach.mjs';
import {makeChallengeCode,parseChallengeCode} from './field-cards.mjs';
import {generateVariants} from './variants.mjs';
import {runHeadlessTrial} from './headless.mjs';
import {runDirector} from './director.mjs';
import {addSpecimen,addTrial,removeTrial,decodeLineage,encodeLineage,LINEAGE_LIMITS,readLineage,writeLineage} from './lineage.mjs';
import {HABITATS} from './burrow.mjs';
import {describeChanges} from './build-history.mjs';
import {specimen} from './creator.mjs';
import {addDirectorEvent,directorReportMessages,readDirectorReport,startDirectorReport,writeDirectorReport} from './director-report.mjs';

const el=(tag,text,cls)=>{
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
const id=()=>crypto.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const same=(a,b)=>JSON.stringify(specimen(a))===JSON.stringify(specimen(b));
export function createEvolutionLab(root,{pieces,storage,getDesign,apply,replay,renderCreature,openGait}){
 const $=s=>root.querySelector(s),status=$('#lab-log'),stageSelect=$('#lab-stage'),routeSelect=$('#lab-route');
 let pins=pinnedLineage(storage);
 let lineage=readLineage(storage),parentId=null,workingParent=null,list=[],last=[],busy=false,task=null,nonce=1,challengeSeed=null;
 const reportArea=$('#lab-director-notes'),journalStage=$('#lab-journal-stage');
 const pages=[...root.querySelectorAll('[data-lab-page]')];
 for(const b of pages)b.addEventListener('click',()=>{
  for(const link of pages)link.setAttribute('aria-pressed',String(link===b));
  for(const section of root.querySelectorAll('[data-lab-section]'))section.hidden=section.dataset.labSection!==b.dataset.labPage;
 });
 let report=readDirectorReport(storage),reportSaved=true;
 function notes(){
  const rows=directorReportMessages(report);
  if(!reportSaved)rows.push('Browser storage is unavailable. This report may disappear on reload.');
  reportArea.replaceChildren(...rows.map(text=>el('li',text)));
 }
 function recordEvent(event){
  const next=addDirectorEvent(report,event);
  if(next===report)return;
  report=next;reportSaved=writeDirectorReport(storage,report);notes();
 }
 notes();
 function statusText(note){status.textContent=note;}
 function persist(next){
  if(next===lineage)return false;
  lineage=next;
  const saved=writeLineage(storage,lineage);
  root.dataset.storage=saved?'saved':'volatile';
  return true;
 }
 function putDesign(d,label,origin=parentId){
  const design=specimen(d);
  const found=lineage.specimens.find(s=>same(s.design,design)&&(s.parentId===origin||s.id===origin));
  if(found)return found.id;
  const next=id();
  return persist(addSpecimen(lineage,{id:next,design,label,parentId:origin}))?next:null;
 }
 function capture(){
  const current=specimen(getDesign());
  const existing=lineage.specimens.find(s=>s.id===parentId);
  if(existing&&same(current,existing.design)){workingParent=existing.design;return existing.id;}
  const exact=lineage.specimens.find(s=>same(current,s.design));
  if(exact){parentId=exact.id;workingParent=exact.design;return parentId;}
  parentId=putDesign(current,current.name||'Workshop parent');
  workingParent=current;
  return parentId;
 }
 function scenario(){
  const stage=Number(stageSelect.value);
  return {stage,route:routeSelect.value,seed:challengeSeed??1,movementPolicy:$('#lab-footwork').value};
 }
 function remakeRoutes(){
  const h=HABITATS[Number(stageSelect.value)];
  routeSelect.replaceChildren(new Option(h.leftName,h.left),new Option(h.rightName,h.right));
 }
 function sync(){
  for(const node of root.querySelectorAll('[data-lab-run], #lab-stage, #lab-route, #lab-director-crouch, #lab-footwork'))node.disabled=busy||!pieces;
  $('#lab-cancel').hidden=!busy;
  $('#lab-save-note').textContent=root.dataset.storage==='volatile'?'Browser storage is unavailable. This session’s results have not been saved.':
   lineage.trials.length+' / '+LINEAGE_LIMITS.trials+' replay slots used. '+(lineage.trials.length>=LINEAGE_LIMITS.trials?'Back up the journal, then use Manage replay to free a slot. ':'')+'Your campaign and collection are separate.';
 }
 function button(text,fn,cls=''){
  const b=el('button',text,cls);b.type='button';b.addEventListener('click',fn);return b;
 }
 function outcome(r){return r.passed?'Passed · '+r.time.toFixed(1)+' s':r.reason||'Did not cross';}
 function details(result){
  return (result.frames?.some(f=>f.crouched)?'Crouched · ':'Standing · ')+(result.movementPolicy&&result.movementPolicy!=='ordinary'?result.movementPolicy+' · ':'')+'Seed '+result.seed+' · Distance '+result.distance.toFixed(1)+' · '+Math.round(result.maxSink*100)+'% peak sink';
 }
 function renderTree(){
  const branches=lineageForest(lineage,parentId,pins),tree=$('#lab-tree');
  tree.replaceChildren(...(branches.length?branches.map(row=>{
   const tile=el('article',null,'lab-branch'),data=el('div',null,'lab-record-main');
   tile.style.setProperty('--branch-depth',String(Math.min(row.depth,4)));
   data.append(el('strong',row.label),el('small',(row.active?'Current parent · ':'')+row.win+' '+(row.win===1?'route':'routes')+' cleared · '+row.trials+' '+(row.trials===1?'trial':'trials')));
   const pin=button(row.pinned?'Unpin':'Pin',()=>{pins=changeLineagePin(storage,pins,row.id);renderTree();tree.querySelector('[data-pin="'+row.id+'"]')?.focus();});
   pin.dataset.pin=row.id;pin.setAttribute('aria-pressed',String(row.pinned));pin.setAttribute('aria-label',(row.pinned?'Unpin ':'Pin ')+row.label);
   const fork=button('Fork',()=>{parentId=row.id;workingParent=row.specimen.design;list=[];last=[];apply(row.specimen.design);root.close();});
   fork.setAttribute('aria-label','Fork '+row.label);tile.append(data,pin,fork);return tile;
  }):[el('p','Run a comparison to start a lineage.','lab-empty')]));
 }
 function archive(){
  renderTree();
  const stage=Number(journalStage.value);
  const records=lineage.trials.filter(t=>t.result.stage===stage).slice().reverse();
  const rows=records.map(t=>{
   const creature=lineage.specimens.find(s=>s.id===t.specimenId),p=lineage.specimens.find(s=>s.id===creature?.parentId);
   if(!creature)return null;
   const row=el('article',null,'lab-record'),head=el('div',null,'lab-record-main');
   head.append(el('strong',creature.label),el('small',p?'Child of '+p.label:'Original specimen'),el('small',details(t.result)));
   const result=el('output',outcome(t.result),t.result.passed?'lab-pass':'lab-fail');
   const parentRun=p?records.find(f=>f.specimenId===p.id&&f.result.route===t.result.route&&f.result.seed===t.result.seed&&(f.result.movementPolicy??'ordinary')===(t.result.movementPolicy??'ordinary')):null;
   const replayBtn=button('Replay',()=>{root.close();replay(t.result,creature.design,parentRun?.result,p?.design);});
   const use=button('Fork',()=>{parentId=creature.id;workingParent=creature.design;list=[];last=[];apply(creature.design);root.close();});
   const manage=el('details',null,'lab-replay-manage'),summary=el('summary','Manage replay');
   const caution=el('p','This removes one saved replay. Its specimen and ancestry are kept.');
   const discard=button('Remove this replay',()=>{
    if(busy)return;
    const next=removeTrial(lineage,t.id);
    if(next===lineage||!writeLineage(storage,next)){statusText('Could not remove this replay. The journal is unchanged.');return;}
    lineage=next;root.dataset.storage='saved';archive();sync();statusText('Replay removed. Its specimen and ancestry are still in the journal.');
   });
   manage.append(summary,caution,discard);row.append(head,result,replayBtn,use,manage);return row;
  }).filter(Boolean);
  $('#lab-archive').replaceChildren(...(rows.length?rows:[el('p','No saved trials for this habitat.','lab-empty')]));
 }
 function showCandidates(){
  const hasVariants=list.some(c=>!c.isParent);
  $('#lab-breed').dataset.tone=hasVariants?'secondary':'primary';
  $('#lab-test').dataset.tone=hasVariants?'primary':'secondary';
  const all=list.length?list:[{label:'Parent',description:'Your current workshop build.',design:workingParent??specimen(getDesign()),isParent:true}];
  $('#lab-candidates').replaceChildren(...all.map(c=>{
   const article=el('article',null,'lab-card'),fig=el('div',null,'lab-thumb');
   renderCreature(fig,c.design);fig.setAttribute('aria-hidden','true');
   const h=el('strong',c.label),info=el('p',c.description),pills=el('p',null,'lab-change');
   if(!c.isParent){
    const edits=describeChanges(workingParent,c.design,{pieces}).slice(0,3);
    pills.textContent=edits.join(' · ')||'No unlocked changes';
   }
   const res=last.find(a=>a.c===c&&a.result.passed)??last.find(a=>a.c===c);
   const controls=el('div',null,'lab-card-actions');
   if(!c.isParent)controls.append(button('Edit this',()=>{const k=putDesign(c.design,c.label);if(k)parentId=k;apply(c.design);root.close();}));
   const baseline=c.isParent?null:last.find(e=>e.c.isParent&&e.result.stage===res?.result.stage&&e.result.route===res?.result.route&&e.result.seed===res?.result.seed&&(e.result.movementPolicy??'ordinary')===(res?.result.movementPolicy??'ordinary'))?.result;
   if(res)controls.append(button('Replay',()=>{root.close();replay(res.result,c.design,baseline,workingParent);}));
   article.append(fig,h,info);
   if(pills.textContent)article.append(pills);
   if(res)article.append(el('output',outcome(res.result),res.result.passed?'lab-pass':'lab-fail'),el('small',details(res.result),'lab-evidence'));
   article.append(controls);
   return article;
  }));
  sync();
 }
 function clearResult(){last=[];showCandidates();archive();}
 function breed(){
  challengeSeed=null;capture();
  const brief=$('#lab-brief').value.trim(),locks=[...root.querySelectorAll('[name=lab-lock]:checked')].map(e=>e.value);
  const variants=generateVariants(workingParent,{brief,locks,seed:nonce++});
  list=[{label:'Parent',description:'The unchanged workshop build.',design:workingParent,isParent:true},...variants];
  clearResult();statusText('Three editable variants. Test them on the same route.');
 }
 function storeTrial(c,result){
  const sid=c.isParent?parentId:putDesign(c.design,c.label);
  if(!sid)return false;
  return persist(addTrial(lineage,{id:id(),specimenId:sid,result}));
 }
 function experiment(){
  if(busy||!pieces)return;
  if(!list.length)breed();
  else capture();
  const fixed=scenario(),results=[];
  let saved=0;
  for(const c of list){
   const result=runHeadlessTrial(pieces,c.design,fixed);
   results.push({c,result});
   if(storeTrial(c,result))saved++;
  }
  last=results;showCandidates();archive();
  const p=last[0].result,c=last.slice(1).find(x=>x.result.passed);
  const note=c&&!p.passed?c.c.label+' crossed. The parent did not.':!c?'None of these variants crossed. Try a different brief.':'The parent also crossed. Compare time and how deep each sank.';
  statusText(note+(saved<results.length?' Some replays could not be added to the journal.':''));
 }
 function coach(){
  if(busy||!pieces)return;
  capture();
  const fixed=scenario(),locks=[...root.querySelectorAll('[name=lab-lock]:checked')].map(e=>e.value);
  const report=coachCrossing(pieces,workingParent,{...fixed,locks});
  const parent={label:'Parent',description:'Your unchanged workshop build.',design:workingParent,isParent:true};
  list=[parent];last=[{c:parent,result:report.standing}];
  if(report.crouched)last.push({c:parent,result:report.crouched});
  for(const {candidate,result} of report.checked??[]){list.push(candidate);last.push({c:candidate,result});}
  statusText(report.advice);showCandidates();
 }
 async function director(){
  if(busy||!pieces)return;
  capture();
  task=new AbortController();busy=true;last=[];sync();
  statusText('Local Director is running trials.');
  let replayMisses=0;
  try{
   const {stage,seed}=scenario(),candidates=new Map();
   report=startDirectorReport({stage,seed,maxTrials:8});reportSaved=writeDirectorReport(storage,report);notes();
   const out=await runDirector({pieces,parent:workingParent,stage,seed,maxTrials:8,allowCrouch:$('#lab-director-crouch').checked,signal:task.signal,onEvent(e){
    recordEvent(e);
    if(e.type==='candidate')candidates.set(e.candidate.id,{
     label:e.candidate.label,description:e.candidate.description,design:e.candidate.design,isParent:same(e.candidate.design,workingParent),
    });
    if(e.type==='trial'){
     const h=HABITATS[e.result.stage],route=e.route===h.left?h.leftName:h.rightName;
     const c=candidates.get(e.candidateId);
     statusText((e.heldOut?'Unseen route · ':e.baseline?'Parent control · ':'')+(c?.label??'Creature')+' on '+route+(e.posture==='crouched'?' (crouched)':'')+': '+outcome(e.result));
     // Persist finished replays immediately. A closed tab cannot wait for runDirector to resolve.
     if(!c||!storeTrial(c,e.result)||root.dataset.storage==='volatile')replayMisses++;
    }
   }});
   list=[...candidates.values()];
   last=(out.trials??[]).map(r=>({c:candidates.get(r.candidateId),result:r.result})).filter(x=>x.c&&x.result);
   if(replayMisses)recordEvent({type:'note',reason:'Some replays could not be saved. Recorded trial summaries remain in this report.'});
   statusText(out.status==='cancelled'||out.status==='deadline'||out.status==='stopped'?'Stopped. Completed evidence is kept.':
    (out.best?'Local director kept '+out.best.label+'. ':'Local director finished. ')+(out.heldOut?'Second route: '+outcome(out.heldOut.result)+'.':''));
  }catch(e){
   recordEvent({type:'end',status:'error',trialsUsed:report?.events.filter(ev=>ev.type==='trial').length??0,bestId:null});
   statusText('The lab stopped: '+String(e.message||'Trial interrupted.').slice(0,150));
  }
  finally{busy=false;task=null;showCandidates();archive();}
 }
 for(const [i,h] of HABITATS.entries()){stageSelect.add(new Option(h.name,i));journalStage.add(new Option(h.name,i));}
 journalStage.addEventListener('change',archive);
 stageSelect.addEventListener('change',()=>{challengeSeed=null;journalStage.value=stageSelect.value;refreshGameSelect(journalStage);remakeRoutes();clearResult();});
 routeSelect.addEventListener('change',clearResult);
 $('#lab-footwork').addEventListener('change',clearResult);
 $('#lab-close').addEventListener('click',()=>root.close());
 $('#lab-gait').addEventListener('click',()=>{root.close();openGait();});
 $('#lab-breed').addEventListener('click',breed);
 $('#lab-test').addEventListener('click',experiment);
 $('#lab-coach').addEventListener('click',coach);
 $('#lab-director').addEventListener('click',director);
 $('#lab-cancel').addEventListener('click',()=>task?.abort());
 $('#lab-code-make').addEventListener('click',()=>{
  capture();
  const options=scenario(),run=last.find(x=>x.c.isParent&&x.result.stage===options.stage&&x.result.route===options.route&&(x.result.movementPolicy??'ordinary')==='ordinary'&&!x.result.frames.some(f=>f.crouched))?.result;
  try{const area=$('#lab-challenge');area.value=makeChallengeCode({design:workingParent,...options,run});area.focus();area.select();statusText('Code ready to copy. It contains this creature and route, not your saves.');}
  catch{statusText('Could not create a challenge code for that route.');}
 });
 $('#lab-code-load').addEventListener('click',()=>{
  const card=parseChallengeCode($('#lab-challenge').value.trim());
  if(!card){statusText('That challenge code is incomplete or not valid.');return;}
  capture();$('#lab-footwork').value='ordinary';challengeSeed=card.seed;stageSelect.value=String(card.stage);remakeRoutes();routeSelect.value=card.route;for(const select of [stageSelect,routeSelect,$('#lab-footwork')])refreshGameSelect(select);
  list=[{label:'Your creature',description:'Your own workshop build.',design:workingParent,isParent:true},
   {label:'Challenge creature',description:'Imported preview. Your saves are unchanged until you test or edit it.',design:card.design}];last=[];
  showCandidates();archive();statusText('Challenge loaded. Run a comparison to verify it yourself.');
 });
 $('#lab-backup-export').addEventListener('click',()=>{
  const raw=encodeLineage(lineage);
  if(raw===null){statusText('The current journal could not be encoded.');return;}
  const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=el('a');
  link.href=url;link.download='primordial-lineage.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
  statusText('Journal exported. It may contain your specimen names.');
 });
 const backup=$('#lab-backup-file'),restore=$('#lab-backup-restore');
 let pending=null;
 backup.addEventListener('change',async()=>{
  const f=backup.files?.[0];pending=null;restore.disabled=true;
  if(!f||f.size>LINEAGE_LIMITS.serializedChars*4){statusText('Choose a Primordial journal within the size limit.');return;}
  let incoming=null;try{incoming=decodeLineage(await f.text());}catch{}
  if(backup.files?.[0]!==f)return;
  pending=incoming;
  if(!pending){statusText('That journal is not a valid Primordial backup. Nothing changed.');return;}
  restore.disabled=false;
  statusText('Backup ready: '+pending.specimens.length+' specimens and '+pending.trials.length+' replays. Restore replaces this journal only.');
 });
 restore.addEventListener('click',()=>{
  if(busy||!pending)return;
  if(!writeLineage(storage,pending)){statusText('Could not save that backup. Your current journal is unchanged.');return;}
  lineage=pending;pending=null;backup.value='';restore.disabled=true;root.dataset.storage='saved';
  parentId=null;workingParent=null;list=[];last=[];showCandidates();archive();
  statusText('Journal restored. Workshop and campaign saves were not changed.');
 });
 remakeRoutes();
 return {open(stage=null){
  if(!pieces)return;
  if(!busy){
   if(!workingParent||!same(workingParent,getDesign())){list=[];last=[];capture();}
   if(stage!==null&&String(stage)!==stageSelect.value){challengeSeed=null;stageSelect.value=String(stage);refreshGameSelect(stageSelect);journalStage.value=stageSelect.value;refreshGameSelect(journalStage);remakeRoutes();}
   showCandidates();archive();
  }
  if(!root.open)root.showModal();
 }};
}
