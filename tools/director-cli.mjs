import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DEFAULT} from '../dist/creator.mjs';
import {indexPieces} from '../dist/assembly.mjs';
import {runDirector} from '../dist/director.mjs';

const outputLimit=16*1024;
// This command is chosen by the human invoking the CLI, never by the model.
// The child is not a sandbox; only point this at a program you already trust.
export function executableDecision(command,args=[]){
 if(typeof command!=='string'||!isAbsolute(command))throw new TypeError('Use an absolute executable path.');
 return (observation,{signal}={})=>new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(new Error('Model invocation aborted'));return;}
  const env={};
  for(const k of ['PATH','HOME','TMPDIR','LANG','USERPROFILE','SystemRoot','WINDIR'])
   if(process.env[k])env[k]=process.env[k];
  const child=spawn(command,args,{env,shell:false,stdio:['pipe','pipe','ignore'],windowsHide:true});
  let done=false,length=0,chunks=[];
  const settle=(error,value)=>{
   if(done)return;done=true;signal?.removeEventListener('abort',abort);
   if(error)child.kill('SIGKILL');
   error?reject(error):resolve(value);
  };
  const abort=()=>settle(new Error('Model invocation aborted'));
  signal?.addEventListener('abort',abort,{once:true});
  child.on('error',()=>settle(new Error('Could not launch the model executable')));
  child.stdin.on('error',()=>settle(new Error('Could not send input to the model executable')));
  child.stdout.on('data',chunk=>{
   if(done)return;
   length+=chunk.length;
   if(length>outputLimit){settle(new Error('Model response exceeded 16 KiB'));return;}
   chunks.push(chunk);
  });
  child.on('close',code=>{
   if(done)return;
   if(code!==0){settle(new Error('Model executable exited unsuccessfully'));return;}
   try{settle(null,JSON.parse(Buffer.concat(chunks).toString('utf8')));}
   catch{settle(new Error('Model executable must return one JSON value'));}
  });
  child.stdin.end(JSON.stringify(observation)+'\n');
 });
}

const usage=`node tools/director-cli.mjs [--stage=0] [--seed=1] [--trials=8] [--design=design.json]
  [--model-command=/absolute/path/to/executable] [--model-arg=argument ...] [--frames] [--allow-crouch]

No command = deterministic local mode, no network.
--allow-crouch offers separate standing/crouched trials under low roofs.
The optional executable receives one JSON observation via stdin per decision.
It returns one JSON action on stdout (no Markdown). For example:
  {"type":"trial","candidateId":"c1","route":"tunnel"}
  {"type":"variant","parentId":"c0","brief":"a short tunnel creature"}
  {"type":"stop"}
Set up provider access within the trusted executable yourself, if desired.
No CLI option accepts API keys. Use only a trusted local executable.
Trial replay frames are omitted unless --frames is set.`;

export async function main(argv){
 const config={};const args=[];
 let design,command,frames=false;
 for(const flag of argv){
  const match=flag.match(/^--([^=]+)(?:=(.*))?$/s);
  if(!match)throw new TypeError('Options use the form --option=value');
  const [,key,value]=match;
  if(key==='help'){console.log(usage);return;}
  if(key==='frames'&&value===undefined){frames=true;continue;}
  if(key==='allow-crouch'&&value===undefined){config.allowCrouch=true;continue;}
  if(!value&&key!=='model-arg')throw new TypeError('Missing option value: '+key);
  if(key==='model-command')command=value;
  else if(key==='model-arg')args.push(value??'');
  else if(key==='design')design=value;
  else if(['stage','seed','trials','decision-ms','duration-ms'].includes(key)){
   if(!/^[0-9]+$/.test(value)||!Number.isSafeInteger(Number(value)))throw new TypeError('Expected a nonnegative integer for '+key);
   config[{'trials':'maxTrials','decision-ms':'decisionTimeoutMs','duration-ms':'maxDurationMs'}[key]??key]=Number(value);
  }else throw new TypeError('Unknown option: '+key);
 }
 if(args.length&&!command)throw new TypeError('--model-arg requires --model-command');
 const read=async x=>JSON.parse(await readFile(new URL('../dist/parts-'+x+'.json',import.meta.url),'utf8'));
 const pieces=indexPieces(await read('torsos'),await read('appendages'));
 const signal=new AbortController(),cancel=()=>signal.abort();
 process.once('SIGINT',cancel);
 try{
  const result=await runDirector({...config,pieces,parent:design?JSON.parse(await readFile(design,'utf8')):DEFAULT,
   decide:command?executableDecision(command,args):undefined,signal:signal.signal});
  console.log(JSON.stringify(result,(k,v)=>k==='frames'&&!frames?undefined:v,2));
  if(result.status==='cancelled')process.exitCode=130;
 }finally{process.removeListener('SIGINT',cancel);}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 main(process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
}
