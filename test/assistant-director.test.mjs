import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chmod,readdir,rm,symlink,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {indexPieces} from '../dist/assembly.mjs';
import {DEFAULT} from '../dist/creator.mjs';
import {runDirector} from '../dist/director.mjs';
import {executableDecision} from '../tools/director-cli.mjs';
import {answerRequest,commandPath,createSession,pendingRequests,requestDecision} from '../tools/assistant-director.mjs';

const fixture={mode:'training',candidates:[{id:'c0'},{id:'c1'}],availableTrials:[{type:'trial',candidateId:'c1',route:'mud'}]};
const legal=fixture.availableTrials[0];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const within=async(f,ms=3000)=>{
 const limit=Date.now()+ms;
 do{const x=await f();if(x)return x;await sleep(8);}while(Date.now()<limit);
 throw new Error('Timed out waiting for a request');
};
async function session(t){
 const path=await createSession();t.after(()=>rm(path,{recursive:true,force:true}));return path;
}
const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));

test('exchange requires a matching bounded request and accepts one allowlisted answer',async t=>{
 const p=await session(t),decision=requestDecision(p,fixture,{timeoutMs:2000,pollMs:15});
 const [{id,observation}]=await within(async()=>{const a=await pendingRequests(p);return a.length&&a;});
 assert.deepEqual(observation,fixture);
 await assert.rejects(answerRequest(p,id,{type:'shell',command:'never'}),/allowed director action/);
 await assert.rejects(answerRequest(p,'../../other-file',legal),/Invalid decision ID/);
 assert.deepEqual(await answerRequest(p,id,legal),legal);
 await assert.rejects(answerRequest(p,id,legal));
 assert.deepEqual(await decision,legal);
 assert.deepEqual(await pendingRequests(p),[]);
});

test('rejects insecure directories, oversized inputs and symlinks; cancelled requests are removed',async t=>{
 const p=await session(t);
 await chmod(p,0o755);
 await assert.rejects(pendingRequests(p),/private/);
 await chmod(p,0o700);
 const linked=p+'-linked';t.after(()=>rm(linked,{force:true}));
 await symlink(p,linked);
 await assert.rejects(pendingRequests(linked),/private/);
 await assert.rejects(requestDecision(p,{...fixture,filler:'x'.repeat(66000)}),/byte limit/);
 const a=new AbortController(),wait=requestDecision(p,fixture,{signal:a.signal,pollMs:10});
 const [{id}]=await within(async()=>{const list=await pendingRequests(p);return list.length&&list;});
 a.abort();
 await assert.rejects(wait,/cancelled/);
 assert.equal((await readdir(p)).includes(id+'.request.json'),false);
 const expired={id,observation:fixture,expiresAt:Date.now()-5};
 await writeFile(join(p,id+'.request.json'),JSON.stringify(expired),{mode:0o600});
 assert.deepEqual(await pendingRequests(p),[]);
 await assert.rejects(answerRequest(p,id,legal),/no longer active/);
});

test('real subprocess exchanges decisions offline and simulated evidence determines outcomes',async t=>{
 const p=await session(t),obs=[];
 const run=runDirector({pieces,parent:DEFAULT,stage:0,maxTrials:4,seed:11,decisionTimeoutMs:3500,
  decide:executableDecision(process.execPath,[commandPath,'request',p,'2500'])});
 const [item]=await within(async()=>{const a=await pendingRequests(p);return a.length&&a;});
 obs.push(item.observation);
 const option=item.observation.availableTrials.find(x=>x.route==='mud'&&x.candidateId!=='c0');
 assert.ok(option);
 await answerRequest(p,item.id,option);
 const [next]=await within(async()=>{const a=await pendingRequests(p);return a.length&&a;});
 obs.push(next.observation);
 assert.notEqual(next.id,item.id);
 assert.ok(next.observation.trials.some(x=>x.candidateId===option.candidateId&&x.route===option.route));
 await answerRequest(p,next.id,{type:'stop'});
 const out=await run;
 assert.equal(out.status,'stopped');
 assert.ok(out.heldOut);
 assert.equal(out.events.filter(e=>e.type==='decision'&&e.source==='model').length,2);
 assert.ok(obs.flatMap(o=>o.trials).every(t=>t.stage===0));
});

test('assistant exchange preserves optional posture without accepting unlisted stance or route',async t=>{
 const p=await session(t),allow={...fixture,allowCrouch:true,availableTrials:[{...legal,route:'tunnel',posture:'crouched'}]};
 const awaiting=requestDecision(p,allow,{timeoutMs:1500,pollMs:10});
 const [item]=await within(async()=>{const a=await pendingRequests(p);return a.length&&a;});
 assert.equal(item.observation.allowCrouch,true);
 await assert.rejects(answerRequest(p,item.id,{...legal,posture:'crouched'}),/allowed director action/);
 assert.deepEqual(await answerRequest(p,item.id,allow.availableTrials[0]),allow.availableTrials[0]);
 assert.deepEqual(await awaiting,allow.availableTrials[0]);
});
