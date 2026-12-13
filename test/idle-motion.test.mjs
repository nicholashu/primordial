import test from 'node:test';
import assert from 'node:assert/strict';
import {createIdleMotion} from '../dist/idle-motion.mjs';
const design={backPiece:'back-wings',tailPiece:'tail-fin',crest:'Lanterns'};
const still=p=>Object.values(p).every(x=>x===0);

test('only one brief idle gesture plays, with at least 1.9 seconds between gestures',()=>{
 const m=createIdleMotion(),seen=new Set(),gaps=[];
 let old='rest',restStart=0,quiet=0;
 for(let i=0;i<4600;i++){
  const t=i/60,p=m.tick(t,{design}),state=m.state();
  if(state==='rest'){
   quiet++;assert(still(p));
   if(old!=='rest')restStart=t;
  }else{
   seen.add(state);
   if(old==='rest')gaps.push(t-restStart);
   else assert.equal(old,state);
   assert([p.wing,p.crest,p.tail].filter(Boolean).length<=1);
   assert(Math.abs(p.wing)<=.114&&Math.abs(p.tilt)<=.073&&p.mouth<=.52);
  }
  old=state;
 }
 assert.equal(seen.size,7);
 assert(quiet/4600>.69);
 assert(gaps.every(g=>g>=1.88));
});

test('movement and reductions leave a full pause; seed effects stay independent',()=>{
 const m=createIdleMotion();
 for(let i=0;i<=123;i++)m.tick(i/60,{design});
 assert.equal(m.state(),'blink');
 assert(still(m.tick(2.06,{design,active:false})));
 for(let i=125;i<230;i++)assert(still(m.tick(i/60,{design})));
 assert(still(m.tick(3.85,{design,reduced:true})));
 assert(m.tick(3.86,{design,active:false,seedAge:.49}).mouth>.95);
 assert(still(m.tick(3.88,{design,screen:'habitat'})));
});

test('missing appendages do not consume gesture slots',()=>{
 const m=createIdleMotion(),d={backPiece:'back-none',tailPiece:'tail-none',crest:'None'};
 const states=new Set();
 for(let i=0;i<2800;i++){m.tick(i/60,{design:d});states.add(m.state());}
 for(const state of ['antennae','tail','wings'])assert(!states.has(state),state);
 assert(states.has('blep'));
});

test('the breathing bob stays slight and stops during edits, movement and reduced motion',async()=>{
 const {idleBob}=await import('../dist/idle-motion.mjs');
 assert.equal(idleBob(0),0);
 assert(idleBob(.95)>.009&&idleBob(.95)<=.010);
 assert(idleBob(2.85)<-.009&&idleBob(2.85)>=-.010);
 assert(Math.abs(idleBob(3.8))<1e-9);
 assert.equal(idleBob(.95,false),0);
 assert.equal(idleBob(NaN),0);
 const {readFileSync}=await import('node:fs');
 assert.match(readFileSync(new URL('../dist/engine.mjs',import.meta.url),'utf8'),/breath=idleBob\(t,resting&&!reduced\)/);
});

test('idle knees flex on the dip without shifting the feet, hip height or renderer elsewhere',async()=>{
 const {idleKneeFlex}=await import('../dist/idle-motion.mjs');
 const {indexPieces,assemble,PART_IDS}=await import('../dist/assembly.mjs');
 const {specimen,DEFAULT}=await import('../dist/creator.mjs');
 const {readFileSync}=await import('node:fs');
 const json=n=>JSON.parse(readFileSync(new URL('../dist/'+n,import.meta.url)));
 const catalog=indexPieces(json('parts-torsos.json'),json('parts-appendages.json'));
 assert.equal(idleKneeFlex(.01),0);
 assert.equal(idleKneeFlex(-.01),.032);
 assert.equal(idleKneeFlex(-.01,false),0);
 for(const legPiece of PART_IDS.legPiece){
  const draw=kneeFlex=>{
   const vertices=[];assemble(catalog,{design:specimen({...DEFAULT,legPiece}),breath:-.01,kneeFlex,
    palette:[[.4,.3,.4],[.7,.6,.7],[.2,.1,.2],[.9,.5,.4]],emit:(...args)=>vertices.push(...args.slice(0,3))});
   return vertices;
  };
  const straight=draw(0),flexed=draw(.032);
  assert.equal(straight.length,flexed.length,legPiece);
  assert.notDeepEqual(straight,flexed,legPiece);
  assert.deepEqual(straight.map(v=>v[1]),flexed.map(v=>v[1]),legPiece);
  assert.deepEqual(straight.filter(v=>v[1]<.014),flexed.filter(v=>v[1]<.014),legPiece);
 }
});

test('Field Card poses freeze the actual idle gestures and skip missing body parts',async()=>{
 const {idlePortraitChoices,idlePortraitPose}=await import('../dist/idle-motion.mjs');
 assert.deepEqual(idlePortraitChoices(design).map(c=>c.id),['rest','blink','antennae','tilt','tail','chomp','wings','blep']);
 const bare={crest:'None',tailPiece:'tail-none',backPiece:'back-none'};
 assert.deepEqual(idlePortraitChoices(bare).map(c=>c.id),['rest','blink','tilt','chomp','blep']);
 assert(idlePortraitPose('blink',design).blinkPose>.8);
 assert.equal(idlePortraitPose('chomp',design).mouth,.52);
 assert(idlePortraitPose('blep',design).tongue>.6);
 assert(Math.abs(idlePortraitPose('wings',design).wing)>.06);
 assert(still(idlePortraitPose('wings',bare)));
 const {readFileSync}=await import('node:fs');
 const js=readFileSync(new URL('../dist/engine.mjs',import.meta.url),'utf8');
 assert.match(js,/fieldCardPortrait\(recipe,cardPose,cardGesture\)/);
 assert.match(js,/makeFieldCardPreview\(\)\.toBlob/);
});
