import {specimen} from './creator.mjs';
import {COURSE,CROUCH_SCALE,HABITATS,burrowTraits} from './burrow.mjs';
import {generateVariants} from './variants.mjs';
import {runHeadlessTrial} from './headless.mjs';

const object=o=>o&&typeof o==='object'&&!Array.isArray(o);
const clamp=(n,lo,hi,fallback)=>Number.isFinite(n)?Math.max(lo,Math.min(hi,Math.trunc(n))):fallback;
const routes=h=>[h.left,h.right];
const lowRoof=r=>r==='tunnel'||r==='crosswind';
const postureOf=trial=>trial.posture??'standing';
const briefs={tunnel:'low, short tunnel',mud:'mud and broad webbed feet',ridge:'slim ridge balance',reeds:'deep reeds and load spreading',crosswind:'moonroot low arch',scree:'scree grip and balanced feet'};
const evidence=r=>({passed:r.passed,reason:r.reason,steps:r.steps,distance:r.distance,maxSink:r.maxSink,codes:r.events.map(e=>e.code)});
const traitsOf=(pieces,d)=>{try{return burrowTraits(pieces,d);}catch{return {};}};
const signature=(p,d)=>JSON.stringify([d.stride,...Object.values(traitsOf(p,d))]);

async function modelChoice(decide,observation,signal,ms){
 const controller=new AbortController();
 let timer,onAbort;
 const interruption=new Promise(resolve=>{
  onAbort=()=>{resolve({kind:'cancelled'});controller.abort();};
  signal?.addEventListener('abort',onAbort,{once:true});
  if(signal?.aborted)onAbort();
  timer=setTimeout(()=>{resolve({kind:'timeout'});controller.abort();},ms);
 });
 try{
  return await Promise.race([interruption,Promise.resolve().then(()=>{
   if(controller.signal.aborted)return {kind:'cancelled'};
   return Promise.resolve(decide(structuredClone(observation),{signal:controller.signal})).then(choice=>({kind:'decision',choice}));
  }).catch(()=>({kind:'error'}))]);
 }finally{clearTimeout(timer);signal?.removeEventListener('abort',onAbort);}
}

/**
 * Bounded game-only director. The model can pick a listed candidate/route,
 * suggest a brief for local variants, or stop. It cannot call tools or report
 * a pass. Only shared physics can produce trial evidence.
 */
export async function runDirector({pieces,parent,stage=0,seed=1,maxTrials=8,maxSteps=720,decisionTimeoutMs=5000,maxDurationMs=30000,allowCrouch=false,decide,signal,onEvent}={}){
 const habitat=HABITATS[stage];
 if(!Number.isInteger(stage)||!habitat)throw new RangeError('Unknown director habitat.');
 if(!pieces||typeof pieces.get!=='function')throw new TypeError('Director requires indexed creature parts.');
 const budget=clamp(maxTrials,1,24,8),steps=clamp(maxSteps,1,2400,720);
 const runSeed=clamp(seed,0,0xffffffff,1),timeout=clamp(decisionTimeoutMs,5,30000,5000);
 const deadline=Date.now()+clamp(maxDurationMs,5,180000,30000);
 const postureEnabled=allowCrouch===true;
 const allowed=routes(habitat),trainingBudget=budget-(budget>=5?2:budget>=2?1:0);
 const candidates=[],events=[],trials=[],shots=new Set(),archives=new Map();
 let best=null,heldOut=null,heldOutBaseline=null,status='complete',useModel=typeof decide==='function',fallback=false,invalid=0;
 const emit=(type,payload={})=>{
  const event={type,seq:events.length,...payload};
  events.push(event);
  if(typeof onEvent==='function'){try{onEvent(structuredClone(event));}catch{/* The observer cannot change the simulation. */}}
 };
 const stopped=()=>signal?.aborted?'cancelled':Date.now()>=deadline?'deadline':null;
 const add=(design,label,description,parentId=null)=>{
  const d=specimen(design),key=signature(pieces,d);
  if(archives.has(key))return;
  const candidate={id:'c'+candidates.length,label,description,design:d,parentId,traits:traitsOf(pieces,d)};
  candidates.push(candidate);archives.set(key,candidate.id);emit('candidate',{candidate});return candidate;
 };
 const grow=(p,brief)=>{
  const n=candidates.length;
  for(const v of generateVariants(p.design,{brief,seed:runSeed+n})){
   if(candidates.length>=48)break;
   add(v.design,v.label,v.description,p.id);
  }
  return candidates.length-n;
 };
 const key=(id,s,r,posture='standing')=>id+'/'+s+'/'+r+'/'+posture;
 const markPosture=(next,posture)=>postureEnabled?{...next,posture}:next;
 const run=(c,r,{baseline=false,check=false,trialStage=stage,posture='standing'}={})=>{
  shots.add(key(c.id,trialStage,r,posture));
  const result=runHeadlessTrial(pieces,c.design,{stage:trialStage,route:r,seed:runSeed,maxSteps:steps,crouch:posture==='crouched'});
  const trial=markPosture({candidateId:c.id,stage:trialStage,route:r,baseline,heldOut:check,result},posture);
  trials.push(trial);if(check){if(baseline)heldOutBaseline=trial;else heldOut=trial;}
  emit('trial',trial);
 };
 const resultsFor=id=>trials.filter(t=>t.candidateId===id&&!t.heldOut);
 const score=c=>{
  const runs=resultsFor(c.id),good=runs.filter(t=>t.result.passed);
  return [new Set(good.map(t=>t.route)).size, good.length?-Math.min(...good.map(t=>t.result.steps)):Math.max(0,...runs.map(t=>t.result.distance)), -Number(c.id.slice(1))];
 };
 const rank=()=>candidates.filter(c=>resultsFor(c.id).length).sort((a,b)=>{
  const A=score(a),B=score(b);for(let i=0;i<A.length;i++)if(A[i]!==B[i])return B[i]-A[i];return 0;
 })[0]??null;
 const options=()=>candidates.flatMap(c=>allowed.flatMap(route=>(postureEnabled&&lowRoof(route)?['standing','crouched']:['standing'])
  .filter(posture=>!shots.has(key(c.id,stage,route,posture)))
  .map(posture=>markPosture({type:'trial',candidateId:c.id,route},posture))));
 const local=()=>{
  const choices=options();
  const order=o=>{
   const c=candidates.find(c=>c.id===o.candidateId),results=resultsFor(c.id);
   const crouched=o.posture==='crouched';
   const ceiling=o.route==='crosswind'?1.01:COURSE.height;
   const span=o.route==='crosswind'?1.48:COURSE.width;
   const fits=crouched?c.traits.height*CROUCH_SCALE<=ceiling&&c.traits.width<=span:c.traits[o.route];
   const isolatedEffect=crouched&&results.some(t=>t.route===o.route&&!t.result.passed&&t.result.events.some(e=>e.code==='high'));
   return (fits?100:0)+(isolatedEffect?18:0)+(results.length?0:12)+(!trials.some(t=>t.route===o.route&&t.result.passed)?3:0)
    -(crouched?1:0)-(Number(c.id.slice(1))/100);
  };
  return choices.sort((a,b)=>order(b)-order(a))[0];
 };
 emit('start',{stage,seed:runSeed,maxTrials:budget,maxSteps:steps,mode:useModel?'model':'local',...(postureEnabled?{allowCrouch:true}:{})});
 status=stopped()??status;
 if(status==='complete'){
  const initial=add(parent,'Original','Control: the original creature, before director changes.');
  if(!stopped())run(initial,allowed[0],{baseline:true});
  if(budget>=6&&!stopped())run(initial,allowed[1],{baseline:true});
  if(trainingBudget>1&&!stopped()){
   for(const r of allowed)grow(initial,briefs[r]??r);
  }
  let turns=0;
  while(trials.length<trainingBudget&&turns++<trainingBudget*4+4){
   if(stopped()){status=stopped();break;}
   let choice,source='local',failure;
   const available=options();
   if(useModel){
    const observed={stage,seed:runSeed,mode:'training',remainingTrials:trainingBudget-trials.length,...(postureEnabled?{allowCrouch:true}:{}),
     routes:allowed.map(r=>({id:r,description:briefs[r]??r})),
     candidates:candidates.map(({id,label,description,traits,parentId})=>{
      const {height,width,bearing,balanced,feet,grip}=traits;
      return {id,label,description,parentId,traits:{height,width,bearing,balanced,feet,grip}};
     }),
     availableTrials:available,
     trials:trials.map(t=>markPosture({candidateId:t.candidateId,stage:t.stage,route:t.route,baseline:t.baseline,...evidence(t.result)},postureOf(t)))};
    const answer=await modelChoice(decide,observed,signal,Math.max(1,Math.min(timeout,deadline-Date.now())));
    if(stopped()){status=stopped();break;}
    if(answer.kind==='decision'){choice=answer.choice;source='model';}
    else{failure=answer.kind;useModel=false;}
   }
   if(source==='model'){
    if(choice?.type==='stop'){emit('decision',{source,action:{type:'stop'}});status='stopped';break;}
    if(choice?.type==='variant'){
     const p=candidates.find(c=>c.id===choice.parentId);
     if(p&&typeof choice.brief==='string'&&choice.brief.trim()&&choice.brief.length<=160&&candidates.length<48){
      const brief=choice.brief.trim().replace(/[\u0000-\u001f\u007f]/g,' ');
      const added=grow(p,brief);
      if(added){
       emit('decision',{source,action:{type:'variant',parentId:p.id,brief},added});
       continue;
      }
      failure='no physically distinct creature';
     }else failure='invalid variant action';
    }else if(!object(choice)||choice.type!=='trial'||!available.some(a=>a.candidateId===choice.candidateId&&a.route===choice.route&&a.posture===choice.posture)){
     failure='unknown or already tested candidate/route';
    }
    if(failure){emit('rejected',{source,reason:failure});if(++invalid>=2)useModel=false;}
   }
   if(source==='local'||failure){
    choice=local();source='local';
    if(failure){fallback=true;emit('fallback',{reason:failure});}
   }
   if(!choice){status='exhausted';break;}
   const c=candidates.find(c=>c.id===choice.candidateId);
   emit('decision',{source,action:markPosture({type:'trial',candidateId:c.id,route:choice.route},postureOf(choice)),
    reason:source==='local'?(choice.posture==='crouched'?'Try a lower stance to test a low roof.':'Prioritize a creature with a plausible physical fit.'):null});
   if(stopped()){status=stopped();break;}
   run(c,choice.route,{posture:postureOf(choice)});
   // Give touch/keyboard cancellation and the drawing loop a scheduled turn.
   await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(stopped())status=stopped();
  best=rank();
  if(!stopped()&&best&&budget>=2&&trials.length<budget){
   // Selection is complete. Never show this route or its result to the policy.
   const heldStage=(stage+1+(runSeed%2))%HABITATS.length;
   const r=routes(HABITATS[heldStage])[(runSeed>>>1)%2];
   const successful=resultsFor(best.id).filter(t=>t.result.passed);
   const heldPosture=postureEnabled&&lowRoof(r)&&successful.some(t=>t.posture==='crouched')?'crouched':'standing';
   emit('decision',{source:'holdout',action:markPosture({type:'trial',candidateId:best.id,stage:heldStage,route:r},heldPosture),reason:'Check the selected creature on an unseen habitat without retuning.'});
   if(stopped())status=stopped();
   else {
    run(best,r,{check:true,trialStage:heldStage,posture:heldPosture});
    if(trials.length<budget&&!stopped()&&(best!==initial||heldPosture==='crouched')){
     run(initial,r,{baseline:true,check:true,trialStage:heldStage,posture:best===initial?'standing':heldPosture});
    }
   }
  }
 }
 if(stopped())status=stopped();
 emit('end',{status,bestId:best?.id??null,trialsUsed:trials.length,fallback});
 return {status,stage,seed:runSeed,maxTrials:budget,maxSteps:steps,trials,candidates,best,heldOut,heldOutBaseline,events,fallback};
}
