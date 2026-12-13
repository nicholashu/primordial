import {HABITATS} from './burrow.mjs';

export const DIRECTOR_REPORT_KEY='primordial.director-report.v2';
const MAX_CHARS=160_000, MAX_EVENTS=200;
const endStatus=['complete','cancelled','deadline','stopped','exhausted','error'];
const types=['start','candidate','decision','trial','rejected','fallback','end','note'];
const isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const int=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi;
const num=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const text=(x,max)=>typeof x==='string'?x.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max):'';
const id=x=>typeof x==='string'&&/^c(?:0|[1-9][0-9]?)$/.test(x)?x:null;
const stage=x=>int(x,0,HABITATS.length-1);
const route=(s,r)=>stage(s)&&(r===HABITATS[s].left||r===HABITATS[s].right);
const eventCodes=new Set(['high','wide','mud','balance','grip','bank','align','sinking','route','parts','no-seed','route-mismatch','budget',...HABITATS.flatMap(h=>[h.left,h.right])]);
const posture=p=>p===undefined||p==='standing'||p==='crouched';
const statusPosture=p=>p==='crouched'?' · Crouched':p==='standing'?' · Standing':'';
const title=(s,r)=>r===HABITATS[s].left?HABITATS[s].leftName:HABITATS[s].rightName;

export function startDirectorReport({stage:s,seed,maxTrials}={}){
 if(!stage(s)||!int(seed,0,0xffffffff)||!int(maxTrials,1,24))return null;
 return {version:2,stage:s,seed,maxTrials,status:'running',bestId:null,events:[]};
}

function normalizeEvent(report,e){
 if(!isObj(e)||!types.includes(e.type))return null;
 const {type}=e;
 if(type==='start')return report.events.length?null:{type};
 if(type==='note'||type==='rejected'||type==='fallback'){
  const reason=text(e.reason,180);
  return reason?{type,reason}:null;
 }
 if(type==='candidate'){
  const c=e.candidate;
  if(!isObj(c)||!id(c.id)||report.events.some(ev=>ev.type===type&&ev.candidate.id===c.id))return null;
  return {type,candidate:{id:c.id,label:text(c.label,48)||'Creature',parentId:id(c.parentId)}};
 }
 const known=x=>id(x)&&report.events.some(ev=>ev.type==='candidate'&&ev.candidate.id===x);
 if(type==='decision'){
  const {action,source}=e;
  if(!isObj(action)||!['local','model','holdout'].includes(source))return null;
  const reason=text(e.reason,180);
  if(action.type==='stop')return {type,source,action:{type:'stop'},reason};
  if(action.type==='variant'){
   const brief=text(action.brief,160);
   return brief&&known(action.parentId)?{type,source,reason,action:{type:'variant',brief,parentId:action.parentId}}:null;
  }
  const s=action.stage??report.stage;
  return action.type==='trial'&&known(action.candidateId)&&route(s,action.route)&&posture(action.posture)?
   {type,source,reason,action:{type:'trial',candidateId:action.candidateId,stage:s,route:action.route,...(action.posture?{posture:action.posture}:{})}}:null;
 }
 if(type==='trial'){
  const r=e.result;
  if(!known(e.candidateId)||!isObj(r)||!route(r.stage,r.route)||r.route!==e.route||r.stage!==e.stage||r.seed!==report.seed||!posture(e.posture)||
     typeof e.baseline!=='boolean'||typeof e.heldOut!=='boolean'||(r.stage!==report.stage)!==e.heldOut||
     typeof r.passed!=='boolean'||!int(r.steps,0,2400)||!num(r.time,0,40)||Math.abs(r.time-r.steps/60)>.00001||
     !num(r.distance,0,115)||!num(r.maxSink,0,1)||
     !Array.isArray(r.events)||r.events.length>32||
     report.events.filter(ev=>ev.type==='trial').length>=report.maxTrials||
     report.events.some(ev=>ev.type==='trial'&&ev.candidateId===e.candidateId&&ev.stage===e.stage&&ev.route===e.route&&(ev.posture??'standing')===(e.posture??'standing')))return null;
  const physics=[];
  for(const p of r.events){
   if(!isObj(p)||!['rejected','warning','crossed','seed','blocked','aborted'].includes(p.type)||!eventCodes.has(p.code)||
    !num(p.at,physics.at(-1)?.at??0,r.time+.00001))return null;
   physics.push({type:p.type,code:p.code,at:p.at});
  }
  const reason=r.passed?null:text(r.reason,260);
  if(r.passed?(r.reason!==null||!physics.some(p=>p.type==='seed'&&p.code===r.route)):(!reason||physics.some(p=>p.type==='seed'&&p.code===r.route)))return null;
  return {type,stage:e.stage,route:e.route,candidateId:e.candidateId,baseline:e.baseline,heldOut:e.heldOut,...(e.posture?{posture:e.posture}:{}),
   result:{stage:r.stage,route:r.route,seed:r.seed,passed:r.passed,reason,steps:r.steps,time:r.time,distance:r.distance,maxSink:r.maxSink,events:physics}};
 }
 if(!endStatus.includes(e.status)||e.trialsUsed!==report.events.filter(ev=>ev.type==='trial').length||
  (e.bestId!==null&&!known(e.bestId)))return null;
 return {type,status:e.status,trialsUsed:e.trialsUsed,bestId:e.bestId};
}

export function addDirectorEvent(report,e){
 if(!report||report.events.length>=MAX_EVENTS||(report.status!=='running'&&e?.type!=='note'))return report;
 const entry=normalizeEvent(report,e);
 if(!entry)return report;
 return {...report,
  status:entry.type==='end'?entry.status:report.status,bestId:entry.type==='end'?entry.bestId:report.bestId,events:[...report.events,entry]};
}
export function writeDirectorReport(storage,report){
 try{
  const raw=JSON.stringify(report);
  if(raw.length>MAX_CHARS||!decode(raw,false))return false;
  storage.setItem(DIRECTOR_REPORT_KEY,raw);return true;
 }catch{return false;}
}

function decode(raw,afterReload){
 if(typeof raw!=='string'||!raw.length||raw.length>MAX_CHARS)return null;
 try{
  const saved=JSON.parse(raw);
  if(!isObj(saved)||saved.version!==2||!Array.isArray(saved.events)||saved.events.length>MAX_EVENTS)return null;
  let report=startDirectorReport(saved);
  if(!report)return null;
  for(const e of saved.events){
   const next=addDirectorEvent(report,e);
   if(next===report)return null;
   report=next;
  }
  if(saved.status!==report.status||saved.bestId!==report.bestId)return null;
  return afterReload&&report.status==='running'?{...report,status:'interrupted'}:report;
 }catch{return null;}
}
export function readDirectorReport(storage){
 try{return decode(storage.getItem(DIRECTOR_REPORT_KEY),true);}catch{return null;}
}

export function directorReportMessages(report){
 if(!report)return ['No director experiments yet.'];
 const names=new Map(report.events.filter(e=>e.type==='candidate').map(e=>[e.candidate.id,e.candidate.label]));
 const messages=['Local experiment: '+HABITATS[report.stage].name+' · seed '+report.seed+' · budget '+report.maxTrials];
 for(const e of report.events){
  if(e.type==='trial'){
   const tags=[e.heldOut&&'Unseen route',e.baseline&&'Parent control'].filter(Boolean);
   const res=e.result.passed?'Passed · '+e.result.time.toFixed(1)+' s':e.result.reason;
   messages.push((tags.length?tags.join(' · ')+' · ':'')+(names.get(e.candidateId)||'Creature')+' on '+title(e.stage,e.route)+statusPosture(e.posture)+': '+res);
  }
  if(e.type==='fallback'||e.type==='rejected')messages.push((e.type==='fallback'?'Local fallback: ':'Ignored decision: ')+e.reason);
  if(e.type==='note')messages.push(e.reason);
  if(e.type==='end')messages.push(endLabel(e.status)+' · '+e.trialsUsed+' recorded '+(e.trialsUsed===1?'trial':'trials')+'.'+(e.bestId?' Selected '+names.get(e.bestId)+'.':''));
 }
 if(report.status==='interrupted'){
  const count=report.events.filter(e=>e.type==='trial').length;
  messages.push('Interrupted by a reload or tab close. '+count+' completed '+(count===1?'trial was':'trials were')+' saved; unfinished work was not counted.');
 }
 return messages;
}
const endLabel=s=>({complete:'Experiment complete',cancelled:'Cancelled',deadline:'Time budget reached',stopped:'Stopped',exhausted:'No untested pairings left',error:'Experiment stopped unexpectedly'}[s]??'Finished');
