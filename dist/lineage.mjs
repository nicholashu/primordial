import {specimen} from './creator.mjs';
import {COURSE,HABITATS,HABITAT_PROFILE} from './burrow.mjs';

export const LINEAGE_KEY='primordial.lineage.v1';
export const LINEAGE_LIMITS=Object.freeze({specimens:64,trials:24,frames:802,events:32,serializedChars:1_900_000});

const empty=()=>({version:1,specimens:[],trials:[]});
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const first=(array,max)=>Array.isArray(array)?array.slice(0,max):[];
const idOk=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(id);
const finite=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const uint=n=>Number.isInteger(n)&&finite(n,0,0xffffffff);
const EVENT_TYPES=new Set(['rejected','warning','crossed','seed','blocked','aborted']);
const coordinates=sample=>record(sample)&&finite(sample.x,-COURSE.half,COURSE.half)&&finite(sample.z,COURSE.front,COURSE.back);
const eventCode=code=>code===null||(typeof code==='string'&&/^[a-z][a-z-]{0,39}$/.test(code));

function normalizeResult(result){
 if(!record(result)||(result.courseProfile!==undefined&&result.courseProfile!==HABITAT_PROFILE)||(result.movementPolicy!==undefined&&!['ordinary','cautious','quick-steps'].includes(result.movementPolicy))||!Number.isInteger(result.stage)||!finite(result.stage,0,HABITATS.length-1)||
    !uint(result.seed)||typeof result.passed!=='boolean'||!Number.isInteger(result.steps)||
    !finite(result.steps,0,2400)||!finite(result.time,0,40)||
    Math.abs(result.time-result.steps/60)>.00001||!finite(result.distance,0,115)||!finite(result.maxSink,0,1)||
    !Array.isArray(result.events)||result.events.length>LINEAGE_LIMITS.events||
    !Array.isArray(result.frames)||!result.frames.length||result.frames.length>LINEAGE_LIMITS.frames)return null;
 const habitat=HABITATS[result.stage];
 if(result.route!==habitat.left&&result.route!==habitat.right)return null;
 if(result.passed?result.reason!==null:typeof result.reason!=='string'||!result.reason.trim()||result.reason.length>260)return null;
 let last=-1;
 const frames=[];
 for(const f of result.frames){
  if(!coordinates(f)||!finite(f.at,0,result.time+.00001)||f.at<=last||
     !finite(f.face,-Math.PI*4,Math.PI*4)||!finite(f.sink,0,1)||(f.crouched!==undefined&&typeof f.crouched!=='boolean'))return null;
  last=f.at;
  frames.push({at:f.at,x:f.x,z:f.z,face:f.face,sink:f.sink,...(f.crouched?{crouched:true}:{})});
 }
 if(frames[0].at!==0||Math.abs(last-result.time)>.00001)return null;
 last=-1;
 const events=[];
 for(const e of result.events){
  if(!coordinates(e)||!EVENT_TYPES.has(e.type)||!eventCode(e.code)||
     !finite(e.at,0,result.time+.00001)||e.at<last)return null;
  last=e.at;
  events.push({at:e.at,type:e.type,code:e.code,x:e.x,z:e.z});
 }
 if(result.passed&&!events.some(e=>e.type==='seed'&&e.code===result.route))return null;
 return {stage:result.stage,route:result.route,seed:result.seed,passed:result.passed,reason:result.reason,
  steps:result.steps,time:result.time,distance:result.distance,maxSink:result.maxSink,events,frames,...(result.courseProfile?{courseProfile:result.courseProfile}:{}),...(result.movementPolicy?{movementPolicy:result.movementPolicy}:{})};
}

function eligibleSpecimen(item,ids){
 if(!record(item)||!idOk(item.id)||ids.has(item.id)||!record(item.design))return null;
 const parentId=item.parentId??null;
 if(parentId!==null&&!ids.has(parentId))return null;
 const design=specimen(item.design);
 const label=typeof item.label==='string'?item.label.trim().slice(0,48):'';
 return {id:item.id,parentId,label:label||design.name||'Unnamed creature',design};
}

function eligibleTrial(item,specimenIds,trialIds){
 if(!record(item)||!idOk(item.id)||trialIds.has(item.id)||!specimenIds.has(item.specimenId))return null;
 const result=normalizeResult(item.result);
 return result?{id:item.id,specimenId:item.specimenId,result}:null;
}

function normalize(state){
 const out=empty();
 if(!record(state)||state.version!==1)return out;
 const specimenIds=new Set(),trialIds=new Set();
 for(const item of first(state.specimens,LINEAGE_LIMITS.specimens)){
  const entry=eligibleSpecimen(item,specimenIds);
  if(entry){out.specimens.push(entry);specimenIds.add(entry.id);}
 }
 for(const item of first(state.trials,LINEAGE_LIMITS.trials)){
  const entry=eligibleTrial(item,specimenIds,trialIds);
  if(entry){out.trials.push(entry);trialIds.add(entry.id);}
 }
 return out;
}

// Portable backups use the same strict limits and ancestry checks as browser saves.
export function encodeLineage(state){
 if(!record(state)||state.version!==1||!Array.isArray(state.specimens)||!Array.isArray(state.trials))return null;
 const clean=normalize(state);
 if(clean.specimens.length!==state.specimens.length||clean.trials.length!==state.trials.length)return null;
 const raw=JSON.stringify(clean);
 return raw.length<=LINEAGE_LIMITS.serializedChars?raw:null;
}

export function decodeLineage(raw){
 if(typeof raw!=='string'||!raw.length||raw.length>LINEAGE_LIMITS.serializedChars)return null;
 try{
  const parsed=JSON.parse(raw),encoded=encodeLineage(parsed);
  return encoded===null?null:JSON.parse(encoded);
 }catch{return null;}
}

export function readLineage(storage){
 try{
  const raw=storage.getItem(LINEAGE_KEY);
  if(typeof raw!=='string'||raw.length>LINEAGE_LIMITS.serializedChars)return empty();
  return normalize(JSON.parse(raw));
 }catch{return empty();}
}

export function writeLineage(storage,state){
 try{
  const raw=encodeLineage(state);
  if(raw===null)return false;
  storage.setItem(LINEAGE_KEY,raw);return true;
 }catch{return false;}
}

export function addSpecimen(state,item){
 const current=normalize(state);
 if(current.specimens.length>=LINEAGE_LIMITS.specimens)return state;
 const clean=eligibleSpecimen(item,new Set(current.specimens.map(s=>s.id)));
 return clean?{...current,specimens:[...current.specimens,clean]}:state;
}

export function addTrial(state,item){
 const current=normalize(state);
 if(current.trials.length>=LINEAGE_LIMITS.trials)return state;
 const clean=eligibleTrial(item,new Set(current.specimens.map(s=>s.id)),new Set(current.trials.map(t=>t.id)));
 return clean?{...current,trials:[...current.trials,clean]}:state;
}

// Removing one replay leaves ancestry and specimens intact. Persist only if
// the write succeeds; the UI asks for confirmation before calling this.
export function removeTrial(state,id){
 if(!idOk(id)||!state?.trials?.some(t=>t.id===id))return state;
 const current=normalize(state);
 return {...current,trials:current.trials.filter(t=>t.id!==id)};
}
