import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {DEFAULT} from '../dist/creator.mjs';
import {runDirector} from '../dist/director.mjs';
import {addDirectorEvent,DIRECTOR_REPORT_KEY,directorReportMessages,readDirectorReport,startDirectorReport,writeDirectorReport} from '../dist/director-report.mjs';

const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const opt={stage:0,seed:42,maxTrials:8};
const map=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};};

test('snapshots each verified trial, restores final selection, and excludes replay/genome payloads',async()=>{
 const storage=map(),checkpoints=[];
 let report=startDirectorReport(opt);
 const out=await runDirector({...opt,parent:DEFAULT,pieces,onEvent:e=>{
  report=addDirectorEvent(report,{...e,apiKey:'do not serialize',arbitrary:{sensitive:'do not serialize'}});
  assert.equal(writeDirectorReport(storage,report),true);
  checkpoints.push(storage.getItem(DIRECTOR_REPORT_KEY));
 }});
 const restored=readDirectorReport(storage);
 assert.deepEqual(restored,report);
 assert.equal(restored.bestId,out.best.id);
 const trials=restored.events.filter(e=>e.type==='trial');
 assert.equal(trials.length,out.trials.length);
 assert.equal(trials.filter(e=>e.heldOut).length,2);
 assert.equal(trials.filter(e=>e.baseline).length,3);
 assert.ok(trials.some(e=>e.result.events.some(p=>p.type==='seed')));
 assert.ok(trials.some(e=>e.result.events.some(p=>p.type==='blocked')));
 assert.equal(checkpoints.some(x=>x.includes('apiKey')||x.includes('arbitrary')||x.includes('"frames"')||x.includes('"design"')),false);
 assert.match(directorReportMessages(restored).at(-1),/complete.*8 recorded trials.*Selected/i);
});

test('reload between trials explicitly reports an interruption and counts only finished evidence',async()=>{
 const storage=map();
 let report=startDirectorReport(opt),snapshot;
 const out=await runDirector({...opt,parent:DEFAULT,pieces,onEvent:e=>{
  report=addDirectorEvent(report,e);
  if(e.type==='trial'&&!snapshot){writeDirectorReport(storage,report);snapshot=readDirectorReport(storage);}
 }});
 assert.equal(snapshot.status,'interrupted');
 assert.equal(snapshot.bestId,null);
 assert.equal(snapshot.events.filter(e=>e.type==='trial').length,1);
 assert.match(directorReportMessages(snapshot).at(-1),/1 completed trial was saved/);
 assert.equal(out.status,'complete');
 assert.equal(readDirectorReport(storage).status,'interrupted');
});

test('user cancellation is not reported as a reload',async()=>{
 const storage=map(),abort=new AbortController();
 let report=startDirectorReport(opt);
 await runDirector({...opt,parent:DEFAULT,pieces,signal:abort.signal,onEvent:e=>{
  report=addDirectorEvent(report,e);
  if(e.type==='trial')abort.abort();
 }});
 assert.equal(writeDirectorReport(storage,report),true);
 const saved=readDirectorReport(storage);
 assert.equal(saved.status,'cancelled');
 assert.match(directorReportMessages(saved).at(-1),/Cancelled.*1 recorded trial/);
});

test('rejects forged passes, unknown IDs, duplicate attempts, cross-seed evidence and corrupted snapshots',async()=>{
 const storage=map();
 let report=startDirectorReport(opt),sample,baseline;
 await runDirector({...opt,parent:DEFAULT,pieces,onEvent:e=>{
  if(e.type==='candidate')report=addDirectorEvent(report,e);
  if(e.type==='trial'&&!sample)sample=e;
  else if(e.type==='trial'&&!baseline)baseline=e;
 }});
 for(const e of [{...sample,candidateId:'c98'},
  {...sample,result:{...sample.result,passed:true,reason:null}},
  {...sample,result:{...sample.result,seed:7}},
  {...sample,route:'ridge'},
  {...sample,heldOut:true}]){
  assert.equal(addDirectorEvent(report,e),report);
 }
 report=addDirectorEvent(report,sample);
 assert.equal(addDirectorEvent(report,sample),report);
 assert.notEqual(addDirectorEvent(report,baseline),report);
 assert.equal(writeDirectorReport(storage,report),true);
 const raw=storage.getItem(DIRECTOR_REPORT_KEY);
 for(const corrupt of [raw.slice(0,-3),'x'.repeat(200000),
  JSON.stringify({...report,status:'complete'}),
  JSON.stringify({...report,events:[...report.events,{type:'end',status:'complete',trialsUsed:999,bestId:'c0'}]})]){
  storage.setItem(DIRECTOR_REPORT_KEY,corrupt);
  assert.equal(readDirectorReport(storage),null);
 }
 const unavailable={getItem(){throw Error('blocked');},setItem(){throw Error('full');}};
 assert.equal(writeDirectorReport(unavailable,report),false);
 assert.equal(readDirectorReport(unavailable),null);
});
