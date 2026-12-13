import {PART_IDS} from './assembly.mjs';
import {HABITATS,routeNames} from './burrow.mjs';
import {FORMS,specimen} from './creator.mjs';

export const CHALLENGE_LIMIT=4096;
const PREFIX='P1.';
const WIDTH=1080,HEIGHT=720;
const record=o=>o!==null&&typeof o==='object'&&!Array.isArray(o);
const goodStage=i=>Number.isInteger(i)&&i>=0&&i<HABITATS.length;
const goodSeed=i=>Number.isInteger(i)&&i>=0&&i<=0xffffffff;
const goodRoute=(stage,route)=>goodStage(stage)&&[HABITATS[stage].left,HABITATS[stage].right].includes(route);
const metric=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
const cleanText=(x,limit)=>typeof x==='string'?Array.from(x.replace(/[\p{Cc}\p{Cf}]+/gu,' ').trim().replace(/\s+/gu,' ')).slice(0,limit).join(''):'';

function transferableDesign(raw){
 const {name,rig,...parts}=specimen(raw);
 return {...parts,rig:{
  spine:rig.spine.map(({id,...joint},i)=>({id:'joint-'+i,...joint})),
  legs:rig.legs?.map(({id,...leg},i)=>({id:'leg-'+i,...leg,part:PART_IDS.legPiece.includes(leg.part)?leg.part:'legs-plank'}))??null,
 }};
}
function benchmark(run,stage,route,seed){
 if(!record(run)||run.passed!==true||run.stage!==stage||run.route!==route||run.seed!==seed||
    !metric(run.time,0,40)||!metric(run.distance,0,115)||!metric(run.maxSink,0,1)||
    !Number.isInteger(run.steps)||!metric(run.steps,0,2400))return null;
 return {stage,route,seed,passed:true,time:run.time,distance:run.distance,maxSink:run.maxSink,steps:run.steps};
}
function base64url(text){
 const bytes=new TextEncoder().encode(text);
 return btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function unbase64url(value){
 const padded=value.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(value.length/4)*4,'=');
 const bytes=Uint8Array.from(atob(padded),c=>c.charCodeAt(0));
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export function makeChallengeCode({design,stage,seed,route,run}={}){
 if(!record(design)||!goodRoute(stage,route)||!goodSeed(seed))throw new RangeError('A design, a valid habitat route, and a seed are required.');
 const data={version:1,design:transferableDesign(design),stage,seed,route,run:benchmark(run,stage,route,seed)};
 const code=PREFIX+base64url(JSON.stringify(data));
 if(code.length>CHALLENGE_LIMIT)throw new RangeError('This challenge is too large.');
 return code;
}
export function parseChallengeCode(code){
 if(typeof code!=='string'||code.length>CHALLENGE_LIMIT)return null;
 const clean=code.trim();
 if(!/^P1\.[A-Za-z0-9_-]+$/.test(clean))return null;
 try{
  const body=unbase64url(clean.slice(PREFIX.length));
  if(base64url(body)!==clean.slice(PREFIX.length))return null;
  const a=JSON.parse(body);
  if(!record(a)||a.version!==1||!record(a.design)||!Number.isInteger(a.design.form)||
    !metric(a.design.form,0,FORMS.length-1)||!goodRoute(a.stage,a.route)||!goodSeed(a.seed))return null;
  return {version:1,design:specimen(transferableDesign(a.design)),stage:a.stage,seed:a.seed,route:a.route,
   run:benchmark(a.run,a.stage,a.route,a.seed)};
 }catch{return null;}
}

const ink={paper:'#121027',purple:'#211933',lilac:'#cfabdf',dim:'#b296c5',light:'#faebca',amber:'#edcd88',lime:'#dfef9a',line:'#7c5f9a'};
function shield(ctx,x,y,w,h,r=16){
 ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+w-r,y);ctx.lineTo(x+w,y+r);ctx.lineTo(x+w,y+h-r);
 ctx.lineTo(x+w-r,y+h);ctx.lineTo(x+r,y+h);ctx.lineTo(x,y+h-r);ctx.lineTo(x,y+r);ctx.closePath();
}
function word(ctx,text,x,y,{size=24,weight=700,color=ink.light,width=Infinity}={}){
 ctx.fillStyle=color;ctx.font=weight+' '+size+'px monospace';ctx.textBaseline='alphabetic';
 const letters=Array.from(text),originalLength=letters.length;
 while(letters.length&&ctx.measureText(letters.join('')+(letters.length<originalLength?'…':'')).width>width)letters.pop();
 ctx.fillText(letters.join('')+(letters.length<originalLength?'…':''),x,y);
}
function matchingRun(lineage,design,stage){
 const subject=JSON.stringify(transferableDesign(design));
 const linked=Array.isArray(lineage?.specimens)?new Set(lineage.specimens.slice(0,64)
  .filter(s=>record(s?.design)&&JSON.stringify(transferableDesign(s.design))===subject).map(s=>s.id)):null;
 const candidates=Array.isArray(lineage)?lineage:Array.isArray(lineage?.trials)?lineage.trials:[lineage];
 for(let i=Math.min(candidates.length,64)-1;i>=0;i--){
  const item=candidates[i],run=item?.result??item;
  if(linked&&linked.size&&!linked.has(item?.specimenId))continue;
  if(linked&&!linked.size)continue;
  if(goodStage(stage)&&run?.stage!==stage)continue;
  if(!goodRoute(run?.stage,run?.route)||!goodSeed(run?.seed))continue;
  const best=benchmark(run,run.stage,run.route,run.seed);
  if(best)return best;
 }
 return null;
}
const partTitle=v=>cleanText(v?.split('-').slice(1).join(' ').toUpperCase(),20);
function canvasFor(source){
 const doc=source?.ownerDocument??globalThis.document;
 if(doc?.createElement){const canvas=doc.createElement('canvas');canvas.width=WIDTH;canvas.height=HEIGHT;return canvas;}
 if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(WIDTH,HEIGHT);
 throw new Error('A canvas-capable browser is required.');
}

export function makeSpecimenCard({design,viewCanvas,lineage,stage}={}){
 const d=specimen(design),winner=matchingRun(lineage,d,stage),site=goodStage(stage)?stage:(winner?.stage??null);
 const canvas=canvasFor(viewCanvas),ctx=canvas.getContext('2d');
 if(!ctx)throw new Error('A 2D canvas is required.');
 const grad=ctx.createLinearGradient(0,0,WIDTH,HEIGHT);
 grad.addColorStop(0,'#211b36');grad.addColorStop(.54,'#211730');grad.addColorStop(1,'#141527');
 ctx.fillStyle=grad;ctx.fillRect(0,0,WIDTH,HEIGHT);
 for(let y=38;y<HEIGHT;y+=7){ctx.fillStyle='rgba(0,0,0,.09)';ctx.fillRect(38,y,WIDTH-76,1);}
 shield(ctx,22,22,1036,676,22);ctx.lineWidth=4;ctx.strokeStyle=ink.line;ctx.stroke();
 ctx.fillStyle=ink.line;ctx.fillRect(46,100,988,2);ctx.fillRect(46,634,988,2);
 word(ctx,'PRIMORDIAL',47,80,{size:44,weight:900,color:ink.lilac});
 word(ctx,'EXPEDITION FIELD CARD',688,76,{size:24,color:ink.amber,width:347});
 shield(ctx,47,123,616,478,18);ctx.fillStyle='#100e21';ctx.fill();
 ctx.save();
 shield(ctx,52,128,606,468,14);ctx.clip();ctx.imageSmoothingEnabled=false;
 if(viewCanvas&&viewCanvas.width>0&&viewCanvas.height>0){
  const ratio=Math.min(606/viewCanvas.width,468/viewCanvas.height),w=viewCanvas.width*ratio,h=viewCanvas.height*ratio;
  ctx.drawImage(viewCanvas,355-w/2,362-h/2,w,h);
 }else word(ctx,'NO LIVE CAPTURE',125,373,{size:28,color:ink.dim});
 ctx.restore();
 shield(ctx,47,123,616,478,18);ctx.strokeStyle=ink.line;ctx.lineWidth=3;ctx.stroke();
 word(ctx,'FIELD SPECIMEN',689,150,{size:22,color:ink.dim});
 const displayName=(cleanText(d.name,28)||FORMS[d.form]).toUpperCase();
 const nameSize=Math.max(20,Math.min(34,Math.floor(336/(Math.max(1,Array.from(displayName).length)*.63))));
 word(ctx,displayName,689,193,{size:nameSize,width:340});
 word(ctx,FORMS[d.form].toUpperCase()+' TORSO',690,226,{size:20,color:ink.lilac,width:340});
 for(const [i,value] of [d.headPiece,d.legPiece,d.tailPiece,d.backPiece].entries()){
  const y=270+i*35;
  word(ctx,['HEAD','LEGS','TAIL','BACK'][i],690,y,{size:16,color:ink.dim});
  word(ctx,partTitle(value),774,y,{size:19,width:254});
 }
 ctx.fillStyle=ink.line;ctx.fillRect(689,394,342,2);
 word(ctx,site===null?'WORKSHOP':HABITATS[site].name.toUpperCase(),690,435,{size:23,color:ink.amber,width:342});
 word(ctx,winner?'GLOW SEED RECOVERED':'READY FOR FIELDWORK',690,477,{size:23,color:winner?ink.lime:ink.lilac,width:342});
 if(winner){
  word(ctx,routeNames(winner.stage)[winner.route].toUpperCase(),690,514,{size:20,width:342});
  word(ctx,winner.time.toFixed(2)+' s   /   '+winner.distance.toFixed(2)+' m',690,556,{size:20,color:ink.lime,width:342});
 }else{
  word(ctx,'NO VERIFIED CLEAR ON THIS CARD',690,519,{size:17,color:ink.dim,width:342});
 }
 word(ctx,'CREATURE LAB  //  FIELD NOTES',48,672,{size:22,color:ink.lilac,width:565});
 word(ctx,site===null?'WORKSHOP FILE':('HABITAT 0'+(site+1)+' / 03'),751,672,{size:22,color:ink.amber,width:280});
 return canvas;
}
