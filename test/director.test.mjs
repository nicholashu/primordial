import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {DEFAULT} from '../dist/creator.mjs';
import {runDirector} from '../dist/director.mjs';
import {runHeadlessTrial} from '../dist/headless.mjs';
import {executableDecision} from '../tools/director-cli.mjs';

const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const config={pieces,parent:DEFAULT,stage:0,seed:42,maxTrials:8};

test('local director improves on stock and verifies selected creature on a fixed unseen habitat',async()=>{
 const run=await runDirector(config);
 assert.deepEqual(run,await runDirector(config));
 assert.equal(run.trials.length,8);
 assert.ok(run.trials.filter(t=>t.baseline&&!t.heldOut).every(t=>!t.result.passed));
 assert.ok(run.trials.some(t=>!t.heldOut&&t.candidateId===run.best.id&&t.result.passed));
 assert.ok(run.heldOut.stage!==run.stage&&run.heldOut.heldOut);
 assert.equal(run.heldOut.result.seed,42);
 assert.equal(run.heldOut.stage,run.heldOutBaseline.stage);
 assert.equal(run.heldOut.route,run.heldOutBaseline.route);
 assert.equal(run.heldOut.result.seed,run.heldOutBaseline.result.seed);
 assert.equal(new Set(run.trials.map(({stage,route,candidateId})=>[stage,route,candidateId].join(':'))).size,run.trials.length);
 for(const {result,stage,route,candidateId} of run.trials){
  const {design}=run.candidates.find(c=>c.id===candidateId);
  assert.deepEqual(result,runHeadlessTrial(pieces,design,{stage,route,seed:42}));
 }
});

test('injected policy sees structured evidence, may add a design, cannot see the holdout or forge a pass',async()=>{
 let calls=0;
 const run=await runDirector({...config,decide:o=>{
  assert.notEqual(o.mode,'holdout');
  assert.ok(o.trials.every(t=>t.stage===0&&!('frames' in t)));
  assert.ok(o.candidates.every(t=>!('design' in t)));
  if(calls++===0)return {type:'variant',brief:'scree grip',parentId:'c0'};
  const allowed=o.availableTrials.find(x=>x.route==='mud');
  if(!allowed)return {type:'stop'};
  // Mutating the observation must not alter the benchmark.
  o.trials[0].passed=true;
  return {...allowed,passed:true,command:'ignored'};
 }});
 assert.ok(run.events.some(e=>e.type==='decision'&&e.source==='model'&&e.action.type==='variant'&&e.added>0));
 assert.ok(run.trials.some(t=>t.route==='mud'&&!t.heldOut));
 assert.equal(run.trials[0].result.passed,false);
 assert.ok(run.heldOut);
});

test('rejects arbitrary actions and retries, then disables invalid model',async()=>{
 let calls=0;
 const run=await runDirector({...config,decide:()=>{calls++;return calls===1?{type:'shell',command:'bogus'}:{type:'trial',candidateId:'c0',route:'tunnel'};}});
 assert.equal(calls,2);
 assert.equal(run.events.filter(e=>e.type==='rejected').length,2);
 assert.ok(run.fallback);
 assert.equal(run.trials.filter(t=>t.candidateId==='c0'&&t.route==='tunnel').length,1);
});

test('timeout signals the adviser, uses local next, and never exceeds step/trial limits',async()=>{
 let adviser;
 const run=await runDirector({...config,maxTrials:3,maxSteps:3,decisionTimeoutMs:6,decide:(_,{signal})=>{
  adviser=signal;
  return new Promise(()=>{});
 }});
 assert.ok(adviser.aborted);
 assert.ok(run.events.some(e=>e.type==='fallback'&&e.reason==='timeout'));
 assert.equal(run.trials.length,3);
 assert.ok(run.trials.every(t=>t.result.steps<=3));
});

test('honors preflight, during-adviser, and observer cancellation',async()=>{
 const early=new AbortController();early.abort();
 assert.equal((await runDirector({...config,signal:early.signal})).trials.length,0);
 const during=new AbortController();
 const mid=await runDirector({...config,maxTrials:4,signal:during.signal,decide:()=>{during.abort();return new Promise(()=>{});}});
 assert.equal(mid.status,'cancelled');
 assert.equal(mid.trials.length,1);
 const late=new AbortController();
 const end=await runDirector({...config,signal:late.signal,onEvent:e=>{if(e.type==='trial')late.abort();}});
 assert.equal(end.status,'cancelled');
 assert.equal(end.trials.length,1);
 assert.equal(end.heldOut,null);
});

test('manual stop preserves baseline and the budget of a holdout',async()=>{
 const run=await runDirector({...config,maxTrials:3,decide:()=>({type:'stop'})});
 assert.equal(run.status,'stopped');assert.equal(run.trials.length,2);assert.ok(run.heldOut);
});

test('command adapter uses a real local subprocess and accepts one JSON action only',async()=>{
 const decide=executableDecision(process.execPath,['-e',`
 let x='';process.stdin.on('data',v=>x+=v).on('end',()=>console.log(JSON.stringify(JSON.parse(x).availableTrials[0])));
 `]);
 const run=await runDirector({...config,maxTrials:4,decide});
 assert.ok(run.events.some(e=>e.type==='decision'&&e.source==='model'));
 await assert.rejects(executableDecision(process.execPath,['-e','console.log("not JSON");process.stdin.resume();'])({}),/must return one JSON/);
 await assert.rejects(executableDecision(process.execPath,['-e','console.log("x".repeat(17000));process.stdin.resume();'])({}),/16 KiB/);
 assert.throws(()=>executableDecision('node'),/absolute/);
});
