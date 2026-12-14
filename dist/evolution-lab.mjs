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
import {specimen,FORMS} from './creator.mjs';
import {addDirectorEvent,directorReportMessages,readDirectorReport,startDirectorReport,writeDirectorReport} from './director-report.mjs';

const el=(tag,text,cls)=>{
 const node=document.createElement(tag);
 if(text!=null)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
const id=()=>crypto.randomUUID?.()??Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const same=(a,b)=>JSON.stringify(specimen(a))===JSON.stringify(specimen(b));
export function createEvolutionLab(root,{pieces,storage,getDesign,apply,replay,renderCreature,openGait,getTarget}){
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
 function comparisonResult(result){
  const blocked=result.events?.find(event=>event.type==='blocked');
  const advice={high:'Too tall. Lower height.',wide:'Too wide. Reduce size.',mud:'Sank. Try webbed feet.',balance:'Balance the legs.',grip:'Slipped. Try claws.'};
  return advice[blocked?.code]??outcome(result);
 }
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
 function fastestBuild(results){
  const finishers=results.filter(entry=>entry.result.passed).sort((a,b)=>a.result.time-b.result.time);
  return finishers[0]?.c;
 }
 function showCandidates(){
  const fastest=last.length===list.length?fastestBuild(last):null;
  const hasVariants=list.some(c=>!c.isParent);
  $('#lab-breed').dataset.tone=hasVariants?'secondary':'primary';
  $('#lab-test').dataset.tone=hasVariants?'primary':'secondary';
  const all=list.length?list:[{label:'Parent',description:'Your current workshop build.',design:workingParent??specimen(getDesign()),isParent:true}];
  let variant=0;
  $('#lab-candidates').replaceChildren(...all.map(c=>{
   const article=el('article',null,'lab-card '+(c.isParent?'lab-card-parent':'lab-card-variant')),fig=el('div',null,'lab-thumb');
   renderCreature(fig,c.design);fig.setAttribute('aria-hidden','true');
   const name=c.isParent?c.design.name||FORMS[c.design.form]:c.label;
   const title=el('strong',name),changes=el('p',null,'lab-change');
   if(c.isParent){
    const tips={tunnel:'Try a lower, smaller body to slip under the roots.',mud:'Wide feet spread your weight on the mud.',ridge:'Keep your legs close together and balanced.',reeds:'Four broad feet help you float above the reeds.',crosswind:'A small head helps you duck under the arch.',scree:'Digging claws grip the loose stones.'};
    changes.textContent=hasVariants?'':tips[routeSelect.value];
   }else{
    const edits=describeChanges(workingParent,c.design,{pieces});
    const physical=edits.filter(edit=>/^(Legs|Body height|Body size|Stride|Torso|Spine|Leg rig)/.test(edit));
    const summary=(physical.length?physical:edits.filter(edit=>!edit.startsWith('Name:'))).slice(0,2);
    changes.textContent=summary.map(edit=>edit.replace(/: .* → /,' ').replace(/^Body /,'')).join(' · ')||'Same build';
    changes.title=edits.join('\n');
   }
   const res=last.find(a=>a.c===c&&a.result.passed)??last.find(a=>a.c===c);
   const controls=el('div',null,'lab-card-actions');
   if(!c.isParent)controls.append(button('Use in Workshop',()=>{const k=putDesign(c.design,c.label);if(k)parentId=k;apply(c.design);root.close();}));
   if(c===fastest&&!c.isParent)controls.firstChild.dataset.tone='primary';
   const baseline=c.isParent?null:last.find(e=>e.c.isParent&&e.result.stage===res?.result.stage&&e.result.route===res?.result.route&&e.result.seed===res?.result.seed&&(e.result.movementPolicy??'ordinary')===(res?.result.movementPolicy??'ordinary'))?.result;
   if(res)controls.append(button('Replay',()=>{root.close();replay(res.result,c.design,baseline,workingParent);}));
   const role=el('span',c.isParent?'Current build':'Variant '+(++variant),'lab-card-role');
   if(c===fastest&&!c.isParent)role.textContent='Fastest';
   article.append(role,fig,title);
   if(res)article.append(el('output',comparisonResult(res.result),res.result.passed?'lab-pass':'lab-fail'));
   if(changes.textContent)article.append(changes);
   if(controls.childElementCount)article.append(controls);
   return article;
  }));
  sync();
 }
 function clearResult(){last=[];statusText('');showCandidates();archive();}
 function breed(briefOverride){
  challengeSeed=null;capture();
  const brief=briefOverride??$('#lab-brief').value.trim(),locks=briefOverride===undefined?[...root.querySelectorAll('[name=lab-lock]:checked')].map(e=>e.value):[];
  const variants=generateVariants(workingParent,{brief,locks,seed:nonce++});
  list=[{label:'Parent',description:'The unchanged workshop build.',design:workingParent,isParent:true},...variants];
  if(briefOverride===undefined){clearResult();statusText('Three variants ready. Select Test current set to compare.');}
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
  const fastest=fastestBuild(results);
  const note=!fastest?'No one crossed. Try another route or adjust your build.':
   fastest.isParent?'Your current build was fastest. Replay the run to see why.':
   fastest.label+' was fastest. Take it to the workshop or replay the run.';
  statusText(note+(saved<results.length?' Some replays could not be added to the journal.':''));
  const cards=$('#lab-candidates');
  if(cards.getBoundingClientRect().bottom>root.getBoundingClientRect().bottom)
   (root.clientWidth<420?cards:status).scrollIntoView({block:'start'});
 }
 function quickRun(){
  if(busy||!pieces)return;
  breed(routeSelect.value);
  experiment();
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
 routeSelect.addEventListener('change',()=>{clearResult();});
 $('#lab-footwork').addEventListener('change',clearResult);
 $('#lab-close').addEventListener('click',()=>root.close());
 $('#lab-gait').addEventListener('click',()=>{root.close();openGait();});
 $('#lab-breed').addEventListener('click',()=>breed());
 $('#lab-test').addEventListener('click',experiment);
 $('#lab-quick-run').addEventListener('click',quickRun);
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
   let parentChanged=false;
   if(!workingParent||!same(workingParent,getDesign())){list=[];last=[];capture();parentChanged=true;}
   let target=null;if(stage!==null&&stage!==undefined)try{target=getTarget?.()??null;}catch{}
   const campaignStage=Number.isInteger(target?.stage)&&HABITATS[target.stage]?target.stage:stage;
   const nextStage=campaignStage===null||campaignStage===undefined?null:Number(campaignStage);
   let changed=false;
   if(Number.isInteger(nextStage)&&HABITATS[nextStage]&&String(nextStage)!==stageSelect.value){
    stageSelect.value=String(nextStage);refreshGameSelect(stageSelect);journalStage.value=stageSelect.value;refreshGameSelect(journalStage);remakeRoutes();changed=true;
   }
   const h=HABITATS[Number(stageSelect.value)];
   if((target?.route===h.left||target?.route===h.right)&&routeSelect.value!==target.route){routeSelect.value=target.route;refreshGameSelect(routeSelect);changed=true;}
   if(changed||parentChanged){challengeSeed=null;list=[];last=[];statusText('');}
   showCandidates();archive();
  }
  if(!root.open)root.showModal();
 }};
}
