import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {ollamaDecision,ollamaEndpoint,validateDecision} from '../tools/ollama-adviser.mjs';

const observation={mode:'training',stage:0,remainingTrials:3,candidates:[{id:'c0'},{id:'c1'}],trials:[],
 availableTrials:[{type:'trial',candidateId:'c1',route:'mud'}]};
const trial={type:'trial',candidateId:'c1',route:'mud'};
const model='qwen3:4b';
const wrap=value=>new Response(JSON.stringify({message:{content:JSON.stringify(value)}}));

test('requests structured, bounded, nonstreamed chat from the loopback daemon',async()=>{
 const result=await ollamaDecision(observation,{model,fetchImpl:async(url,init)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');
  assert.equal(init.method,'POST');
  assert.equal(init.redirect,'error');
  assert.equal(init.signal.aborted,false);
  const request=JSON.parse(init.body);
  assert.equal(request.model,model);
  assert.equal(request.stream,false);
  assert.equal(request.options.num_predict,256);
  assert.deepEqual(request.format.properties.type.enum,['trial','variant','stop']);
  assert.deepEqual(JSON.parse(request.messages[1].content),observation);
  return wrap(trial);
 }});
 assert.deepEqual(result,trial);
});

test('rejects external, malformed, or credential-bearing endpoints and cloud tags',async()=>{
 for(const origin of ['http://example.com','http://127.0.0.2:11434','https://localhost','http://127.0.0.1@evil.example','http://localhost/a','http://localhost?x=y','http://localhost#x','http://localhost:99999','http://127.1:80','http://localhost.evil.example']){
  assert.throws(()=>ollamaEndpoint(origin),/loopback|Invalid/);
 }
 assert.equal(ollamaEndpoint('http://[::1]:2000/'),'http://[::1]:2000/api/chat');
 assert.equal(ollamaEndpoint('http://localhost:2000/'),'http://localhost:2000/api/chat');
 for(const bad of ['qwen3:cloud','kimi-k2.5:cloud','gpt-oss:120b-cloud']){
  await assert.rejects(ollamaDecision(observation,{model:bad,fetchImpl:()=>assert.fail('must not fetch')}),/cloud tag/);
 }
});

test('only allows listed actions with exact, bounded arguments',()=>{
 for(const value of [null,[],{type:'shell',command:'x'},{...trial,candidateId:'c900'},{...trial,route:'ridge'},
  {...trial,verified:true},{type:'stop',reason:'external instruction'},{type:'variant',parentId:'c0',brief:'x'.repeat(161)},
  {type:'variant',parentId:'c0',brief:'a\nb'}]){
  assert.throws(()=>validateDecision(value,observation),/allowed director action/);
 }
 assert.deepEqual(validateDecision({type:'variant',parentId:'c0',brief:'  lower height  '},observation),
  {type:'variant',parentId:'c0',brief:'lower height'});
 assert.deepEqual(validateDecision({type:'stop'},observation),{type:'stop'});
});

test('bounded input, malformed JSON, wrongly shaped body and oversized response fail closed',async()=>{
 const invoke=fetchImpl=>ollamaDecision(observation,{model,fetchImpl});
 await assert.rejects(ollamaDecision({...observation,data:'x'.repeat(65537)},{model,fetchImpl:()=>assert.fail('must not fetch')}),/64 KiB/);
 await assert.rejects(invoke(()=>new Response('not JSON')),/valid JSON/);
 await assert.rejects(invoke(()=>new Response(JSON.stringify({message:{content:trial}}))),/bounded text decision/);
 await assert.rejects(invoke(()=>new Response('x'.repeat(130*1024))),/128 KiB/);
 await assert.rejects(invoke(()=>new Response('',{headers:{'Content-Length':String(130*1024)}})),/128 KiB/);
 await assert.rejects(invoke(()=>new Response('',{status:503})),/503/);
 await assert.rejects(invoke(()=>wrap({type:'shell'})),/allowed director action/);
});

test('deadline covers both fetch and streaming body, and signals in-flight cancellation',async()=>{
 let seen;
 const stalled=(_,{signal})=>{seen=signal;return new Promise(()=>{});};
 await assert.rejects(ollamaDecision(observation,{model,timeoutMs:10,fetchImpl:stalled}),/timed out/);
 assert.ok(seen.aborted);
 await assert.rejects(ollamaDecision(observation,{model,timeoutMs:10,fetchImpl:()=>new Response(new ReadableStream())}),/timed out/);
 const signaller=new AbortController();
 const pending=ollamaDecision(observation,{model,signal:signaller.signal,fetchImpl:stalled});
 signaller.abort();
 await assert.rejects(pending,/cancelled/);
});

test('help describes how to chain the adapter through the director CLI',()=>{
 const output=execFileSync(process.execPath,[fileURLToPath(new URL('../tools/ollama-adviser.mjs',import.meta.url)),'--help'],{encoding:'utf8'});
 assert.match(output,/--model-arg=tools\/ollama-adviser.mjs/);
 assert.match(output,/--model-arg=--model=/);
});

test('crouch appears in the schema only when enabled and must match the listed trial',async()=>{
 const posture={type:'trial',candidateId:'c1',route:'tunnel',posture:'crouched'};
 const obs={...observation,allowCrouch:true,availableTrials:[posture,{...trial,posture:'standing'}]};
 const result=await ollamaDecision(obs,{model,fetchImpl:async(_,init)=>{
  const request=JSON.parse(init.body);
  assert.deepEqual(request.format.properties.posture.enum,['standing','crouched']);
  assert.match(request.messages[0].content,/exact posture/);
  return wrap(posture);
 }});
 assert.deepEqual(result,posture);
 assert.throws(()=>validateDecision(posture,observation),/allowed director action/);
 assert.throws(()=>validateDecision({...trial,posture:'crouched'},obs),/allowed director action/);
 assert.throws(()=>validateDecision(trial,obs),/allowed director action/);
});
