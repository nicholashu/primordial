/**
 * Offline exchange: existing director -> one structured request -> assistant
 * chooses action -> shared physics verifies. No arbitrary tool dispatch.
 */
import {constants} from 'node:fs';
import {open,lstat,realpath,readdir,writeFile,link,unlink,mkdtemp,chmod} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {validateDecision} from './ollama-adviser.mjs';

const IN=64*1024,OUT=4096;
const uid=x=>typeof x==='string'&&/^[0-9a-f-]{36}$/.test(x);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export const commandPath=fileURLToPath(import.meta.url);
export async function createSession(){
 const p=await mkdtemp(join(tmpdir(),'primordial-assistant-'));
 await chmod(p,0o700);
 return await realpath(p);
}

async function sessionDir(input){
 if(typeof input!=='string'||!isAbsolute(input))throw new TypeError('Give the absolute path of a private session directory.');
 const info=await lstat(input);
 if(!info.isDirectory()||process.getuid&&info.uid!==process.getuid()||(info.mode&0o077)!==0)
  throw new TypeError('The session directory must be private and owned by the current user (mode 0700).');
 return await realpath(input);
}

async function safeRead(path,limit){
 const f=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
 try{
  const stats=await f.stat();
  if(!stats.isFile()||stats.size>limit)throw new Error('Expected a regular exchange file within the byte limit.');
  const buf=Buffer.alloc(limit+1);let offset=0;
  while(offset<buf.length){
   const {bytesRead}=await f.read(buf,offset,buf.length-offset,null);
   if(!bytesRead)break;
   offset+=bytesRead;
  }
  if(offset>limit)throw new Error('Exchange file exceeded the byte limit.');
  return JSON.parse(buf.subarray(0,offset).toString('utf8'));
 }finally{await f.close();}
}

async function publish(dir,name,value,limit){
 const raw=JSON.stringify(value);
 if(Buffer.byteLength(raw)>limit)throw new RangeError('Exchange message exceeded the byte limit.');
 const tmp=join(dir,randomUUID()+'.tmp');
 try{
  await writeFile(tmp,raw,{flag:'wx',mode:0o600});
  await link(tmp,join(dir,name)); // Atomic, no replacement if already answered.
 }finally{await unlink(tmp).catch(()=>{});}
}
async function textInput(limit){
 let size=0;const chunks=[];
 for await(const chunk of process.stdin){
  size+=chunk.length;if(size>limit)throw new RangeError('Input exceeded the byte limit.');
  chunks.push(chunk);
 }
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function requestDecision(input,obs,{timeoutMs=25000,pollMs=125,signal}={}){
 const dir=await sessionDir(input),id=randomUUID();
 const deadline=Date.now()+Math.max(10,Math.min(29000,Number(timeoutMs)||25000));
 if(!obs||obs.mode!=='training'||!Array.isArray(obs.candidates)||!Array.isArray(obs.availableTrials))
  throw new TypeError('Expected an observation created by the director.');
 if(signal?.aborted)throw new Error('Assistant exchange was cancelled.');
 await publish(dir,id+'.request.json',{id,expiresAt:deadline,observation:obs},IN);
 try{
  while(!signal?.aborted&&Date.now()<deadline){
   try{
    const action=await safeRead(join(dir,id+'.decision.json'),OUT);
    return validateDecision(action,obs);
   }catch(e){if(e.code!=='ENOENT')throw e;}
   await sleep(Math.max(5,Math.min(250,Number(pollMs)||125)));
  }
  throw new Error(signal?.aborted?'Assistant exchange was cancelled.':'No assistant decision before the deadline. The director will use local fallback.');
 }finally{
  // Only active requests are actionable. Final game evidence belongs in the director output.
  await unlink(join(dir,id+'.request.json')).catch(()=>{});
 }
}

export async function pendingRequests(input){
 const dir=await sessionDir(input);
 const matches=(await readdir(dir)).filter(n=>n.endsWith('.request.json')&&uid(n.slice(0,-13))).slice(0,32);
 const result=[];
 for(const filename of matches){
  try{
   const item=await safeRead(join(dir,filename),IN);
   if(!item||item.id!==filename.slice(0,-13)||item.observation?.mode!=='training'||!Number.isFinite(item.expiresAt)||item.expiresAt<=Date.now())continue;
   try{await lstat(join(dir,item.id+'.decision.json'));continue;}
   catch(e){if(e.code!=='ENOENT')throw e;}
   result.push(item);
  }catch(e){if(e.code!=='ENOENT')throw e;}
 }
 return result;
}

export async function answerRequest(input,id,proposed){
 const dir=await sessionDir(input);
 if(!uid(id))throw new TypeError('Invalid decision ID.');
 const item=await safeRead(join(dir,id+'.request.json'),IN);
 if(item?.id!==id||!Number.isFinite(item.expiresAt)||item.expiresAt<=Date.now())throw new TypeError('This request is invalid or no longer active.');
 const decision=validateDecision(proposed,item.observation);
 await publish(dir,id+'.decision.json',decision,OUT);
 return decision;
}

const help=`Offline assistant playtest:
  SESSION=$(node tools/assistant-director.mjs new)
  node tools/director-cli.mjs --stage=0 --trials=6 --seed=42 --decision-ms=30000 --duration-ms=180000 \\
    --model-command="$(command -v node)" --model-arg=tools/assistant-director.mjs \\
    --model-arg=request --model-arg="$SESSION" > director-evidence.json

In another shell, inspect observations:
  node tools/assistant-director.mjs pending "$SESSION"
Then answer the active ID using one JSON action on stdin:
  printf '%s\\n' '{"type":"trial","candidateId":"c1","route":"tunnel"}' | \\
    node tools/assistant-director.mjs answer "$SESSION" REQUEST_ID

Only choose a listed trial, ask for a variant on a known parent, or stop.
If the director used --allow-crouch, submit each trial with its listed posture.
The observation omits held-out trials/results; the assistant never reports passes.
No external API, model credentials, local daemon, or tool installation is required.
The director writes the final evidence; its decision log identifies assistant decisions
and local fallbacks. Each request expires after 25 seconds by default.
Use a new session for each run; local exchange files can contain specimen names.`;

export async function main(args){
 const [action,session,id]=args;
 if(action==='--help'||!action){console.log(help);return;}
 if(action==='new'&&args.length===1){console.log(await createSession());return;}
 if(action==='pending'&&args.length===2){console.log(JSON.stringify(await pendingRequests(session),null,2));return;}
 if(action==='answer'&&args.length===3){console.log(JSON.stringify(await answerRequest(session,id,await textInput(OUT))));return;}
 if(action==='request'&&(args.length===2||args.length===3)){
  const controller=new AbortController(),abort=()=>controller.abort();
  process.once('SIGTERM',abort);
  try{
   const response=await requestDecision(session,await textInput(IN),{timeoutMs:id===undefined?undefined:Number(id),signal:controller.signal});
   console.log(JSON.stringify(response));
  }finally{process.removeListener('SIGTERM',abort);}
  return;
 }
 throw new TypeError('Unknown exchange action. Use --help.');
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
 main(process.argv.slice(2)).catch(e=>{console.error(e?.message??'Exchange failed.');process.exitCode=1;});
