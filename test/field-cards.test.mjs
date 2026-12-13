import assert from 'node:assert/strict';
import test from 'node:test';
import {DEFAULT} from '../dist/creator.mjs';
import {HABITATS} from '../dist/burrow.mjs';
import {CHALLENGE_LIMIT,makeChallengeCode,parseChallengeCode,makeSpecimenCard} from '../dist/field-cards.mjs';

const payload={design:DEFAULT,stage:0,seed:181,route:'tunnel'};
const winning={stage:0,seed:181,route:'tunnel',passed:true,steps:200,time:200/60,distance:9.4,maxSink:0,frames:[{credential:'private'}],events:[{ip:'private'}]};
const textOf=code=>Buffer.from(code.slice(3),'base64url').toString('utf8');
const makeText=raw=>'P1.'+Buffer.from(JSON.stringify(raw),'utf8').toString('base64url');

test('challenge preserves real design geometry and anonymizes names and IDs',()=>{
 const design={...DEFAULT,name:'Personal Name',secret:'private',headPiece:'head-gecko',rig:{
  spine:[{id:'cost-center',u:0,dy:.05,radius:1},{id:'secret-id',u:1,dy:.25,radius:1.2}],
  legs:[{id:'unique-private',u:.42,part:'legs-web',mirror:true,angle:.4,length:1.1,side:-1}]
 }};
 const code=makeChallengeCode({...payload,design,run:winning});
 assert.match(code,/^P1\.[a-zA-Z0-9_-]+$/);assert(code.length<CHALLENGE_LIMIT);
 const data=textOf(code);
 assert(!/Personal Name|private|secret|cost-center|unique-private|credential|frames|events/.test(data));
 const decoded=parseChallengeCode(code);
 assert.equal(decoded.design.name,'');
 assert.equal(decoded.design.headPiece,'head-gecko');
 assert.deepEqual(decoded.design.rig.legs,[{id:'leg-0',u:.42,part:'legs-web',mirror:true,angle:.4,length:1.1,side:-1}]);
 assert.equal(decoded.design.rig.spine[1].dy,.25);
 assert.deepEqual(decoded.run,{stage:0,seed:181,route:'tunnel',passed:true,steps:200,time:200/60,distance:9.4,maxSink:0});
});
test('all habitats and their routes can create a challenge without a win',()=>{
 HABITATS.forEach((h,stage)=>[h.left,h.right].forEach(route=>{
  const result=parseChallengeCode(makeChallengeCode({...payload,stage,route}));
  assert.equal(result.stage,stage);assert.equal(result.route,route);assert.equal(result.run,null);
 }));
 const mismatched=parseChallengeCode(makeChallengeCode({...payload,run:{...winning,seed:182}}));
 assert.equal(mismatched.run,null);
});
test('rejects invalid envelopes, routes, seeds, encodings and overlarge input',()=>{
 for(const code of ['','P1.f','P1.%%%%','P2.abcd','P1.'+'a'.repeat(CHALLENGE_LIMIT), 'https://example.com/'+makeChallengeCode(payload),
    makeText({...payload,version:2}),makeText({...payload,version:1,route:'ridge'}),
    makeText({...payload,version:1,seed:-1}),makeText({...payload,version:1,design:{form:233}})])
  assert.equal(parseChallengeCode(code),null,code.slice(0,35));
 assert.throws(()=>makeChallengeCode({...payload,stage:2}),RangeError);
 assert.throws(()=>makeChallengeCode({...payload,seed:2.5}),RangeError);
 const tampered=makeText({version:1,...payload,design:{...DEFAULT,apiKey:'private',prank:'text'},unsafe:'bad',run:{...winning,time:1000}});
 const parsed=parseChallengeCode(tampered);
 assert.equal(parsed.run,null);assert.equal(parsed.unsafe,undefined);assert.equal(parsed.design.apiKey,undefined);
});
function canvasHarness(){
 const calls=[];
 const ctx={createLinearGradient:()=>({addColorStop(){}}),measureText(t){return {width:t.length*Number(this.font.match(/[0-9]+(?=px)/)[0])*.60};},
  fillRect(){},beginPath(){},moveTo(){},lineTo(){},closePath(){},fill(){},stroke(){},save(){},clip(){},restore(){},
  fillText:(...args)=>calls.push(['text',...args]),drawImage:(...args)=>calls.push(['image',...args])};
 const canvas={getContext:()=>ctx};
 const viewCanvas={width:500,height:700,ownerDocument:{createElement:type=>type==='canvas'?canvas:null}};
 return {calls,canvas,viewCanvas};
}
test('card uses the game canvas without cropping; displays a correctly linked trophy',()=>{
 const {calls,canvas,viewCanvas}=canvasHarness(),design={...DEFAULT,name:'  <Pocket>\u0002Creature  '};
 const lineage={specimens:[{id:'other',design:{...DEFAULT,headPiece:'head-gecko'}},{id:'current',design}],trials:[
  {specimenId:'current',result:winning},{specimenId:'other',result:{...winning,time:1}}
 ]};
 assert.equal(makeSpecimenCard({design,viewCanvas,lineage,stage:0}),canvas);
 assert.deepEqual([canvas.width,canvas.height],[1080,720]);
 const draw=calls.find(e=>e[0]==='image');assert.equal(draw[1],viewCanvas);
 assert(Math.abs(draw[4]/draw[5]-viewCanvas.width/viewCanvas.height)<1e-6);
 const words=calls.filter(e=>e[0]==='text').map(e=>e[1]);
 assert(words.includes('<POCKET> CREATURE'));
 assert(words.includes('EXPEDITION FIELD CARD'));
 assert(!words.includes('PRIMORDIAL'));
 assert(words.includes('GLOW SEED RECOVERED'));
 assert(words.includes('3.33 s   /   9.40 m'));
 assert(!words.includes('1.00 s   /   9.40 m'));
});
test('card omits trophy for other saved designs and displays fallback without a capture',()=>{
 const {calls,viewCanvas}=canvasHarness();viewCanvas.width=0;
 makeSpecimenCard({design:DEFAULT,viewCanvas,stage:2,lineage:{specimens:[{id:'other',design:{...DEFAULT,size:.76}}],trials:[{specimenId:'other',result:winning}]}});
 const words=calls.filter(e=>e[0]==='text').map(e=>e[1]);
 assert(words.includes('NO LIVE CAPTURE'));
 assert(words.includes('NO VERIFIED CLEAR ON THIS CARD'));
 assert(!calls.some(e=>e[0]==='image'));
});

test('the game shares its pixel font across the workshop, journals, course builder and PNG canvas',async()=>{
 const {readFileSync,readdirSync}=await import('node:fs');
 const dist=new URL('../dist/',import.meta.url),read=file=>readFileSync(new URL(file,dist),'utf8');
 for(const page of ['index.html','course-builder.html'])assert.match(read(page),/href="\.\/typography\.css"/);
 assert.match(read('typography.css'),/--pixel:Primordial,ui-monospace,monospace/);
 for(const file of readdirSync(dist).filter(f=>f.endsWith('.css')&&f!=='typography.css')){
  assert.doesNotMatch(read(file),/\bfont(?:-family)?\s*:[^;}]*\b(?:system-ui|Georgia|ui-monospace|monospace|sans-serif)\b/i,file);
 }
 assert.match(read('field-cards.mjs'),/ctx\.font=size\+'px Primordial,/);
 assert.match(read('engine.mjs'),/await fieldCardFont/);
});
