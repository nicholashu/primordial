import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {specimen,DEFAULT} from '../dist/creator.mjs';
import {HABITATS,COURSE,newBurrow,advanceBurrow,burrowTraits,routePoints} from '../dist/burrow.mjs';
import {HEADLESS_DT,runHeadlessTrial} from '../dist/headless.mjs';
import {generateVariants} from '../dist/variants.mjs';
import {fireflyTrail,catchFirefly,caughtCount,pathToFirefly} from '../dist/fireflies.mjs';

const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const samples=[
 [0,'tunnel',{height:.75}],
 [0,'mud',{legPiece:'legs-web'}],
 [1,'ridge',{size:.75}],
 [1,'reeds',{legPiece:'legs-web'}],
 [2,'crosswind',{height:.75,head:.75,stride:0}],
 [2,'scree',{legPiece:'legs-digger'}],
];

function desktopReference(raw,stage,route){
 const d=specimen(raw),traits=burrowTraits(pieces,d),speed=1.95+d.stride*.68;
 let p=newBurrow(),step=0;
 const points=routePoints(p,route,stage);
 while(step<720&&!p.found&&points.length){
  let dx=points[0][0]-p.x,dz=points[0][1]-p.z;
  if(Math.hypot(dx,dz)<.050){points.shift();dx=0;dz=0;}
  p=advanceBurrow(p,dx,dz,HEADLESS_DT,speed,traits,stage);step++;
  if(['high','wide','mud','balance','grip','bank','align'].includes(p.feedback))break;
 }
 return {at:step*HEADLESS_DT,x:p.x,z:p.z,face:p.face,sink:p.sink};
}

test('the starter’s Lab variants can follow each firefly trail through the bends and reach the seed',()=>{
 for(const [stage,habitat] of HABITATS.entries())for(const route of [habitat.left,habitat.right]){
  for(const {design,label} of generateVariants(DEFAULT,{brief:route})){
   const trail=fireflyTrail(stage),traits=burrowTraits(pieces,design);
   let player=newBurrow(),frame=0;
   const walk=points=>{
    for(const [x,z] of points){
     while(!player.found&&Math.hypot(x-player.x,z-player.z)>=.05&&frame<900){
      player=advanceBurrow(player,x-player.x,z-player.z,HEADLESS_DT,1.95+design.stride*.68,traits,stage);
      catchFirefly(trail,player,frame++*HEADLESS_DT);
     }
    }
   };
   for(const fly of trail.filter(point=>point.route===route))walk(pathToFirefly(player,fly,stage));
   walk(routePoints(player,route,stage));
   assert.equal(caughtCount(trail,route),3,label+' on '+route);
   assert.ok(player.found&&player.via===route,label+' on '+route);
  }
 }
});

test('all six routes match a 60 Hz desktop movement replay and stay inside the course',()=>{
 for(const [stage,route,overrides] of samples){
  const raw={...DEFAULT,...overrides};
  const opt={stage,route,seed:229};
  const run=runHeadlessTrial(pieces,raw,opt);
  assert.deepEqual(run,runHeadlessTrial(pieces,raw,opt));
  assert.equal(run.passed,true,route+': '+run.reason);
  assert.equal(run.reason,null);
  assert.deepEqual(run.frames.at(-1),desktopReference(raw,stage,route));
  assert.equal(run.events.find(e=>e.type==='crossed')?.code,route);
  assert.equal(run.events.at(-1).type,'seed');
  assert.ok(run.frames.length<=242&&run.distance>0);
  for(const p of run.frames){
   assert.ok(Math.abs(p.x)<=COURSE.half&&p.z>=COURSE.front&&p.z<=COURSE.back);
   if(p.z<COURSE.near&&p.z>COURSE.far)assert.ok(Math.abs(p.x)>=COURSE.mudEdge);
  }
 }
});

test('stock Wobblet cannot bypass an undersized entrance or low mud bearing',()=>{
 for(const [route,code] of [['tunnel','high'],['mud','mud']]){
  const opt={stage:0,route,seed:9};
  const run=runHeadlessTrial(pieces,DEFAULT,opt);
  assert.deepEqual(run,runHeadlessTrial(pieces,DEFAULT,opt));
  assert.equal(run.passed,false);
  assert.deepEqual(run.frames.at(-1),desktopReference(DEFAULT,0,route));
  assert.equal(run.events.at(-1).code,code);
  assert.ok(run.frames.at(-1).z>=COURSE.near);
  assert.ok(!run.events.some(e=>e.type==='seed'));
  if(route==='mud')assert.ok(run.maxSink>.6);
 }
});

test('abort and invalid route states are explicit; missing parts do not score a pass',()=>{
 const tiny=runHeadlessTrial(pieces,DEFAULT,{maxSteps:1});
 assert.equal(tiny.steps,1);assert.equal(tiny.time,HEADLESS_DT);
 assert.equal(tiny.events.at(-1).type,'aborted');assert.match(tiny.reason,/budget exhausted/);
 assert.equal(runHeadlessTrial(pieces,DEFAULT,{maxSteps:-1}).steps,0);
 for(const opt of [{stage:-1},{stage:1,route:HABITATS[0].left}])assert.equal(runHeadlessTrial(pieces,DEFAULT,opt).events[0].code,'route');
 assert.equal(runHeadlessTrial(null,DEFAULT).events[0].code,'parts');
});

test('all six rules work from either lane, including both lanes using the same rule',()=>{
 for(const [,route,overrides] of samples){
  for(const lane of ['left','right']){
   const layout={left:route,right:route,spawn:{x:.7,z:3.5},seed:{x:-.9,z:-3.3}};
   const run=runHeadlessTrial(pieces,{...DEFAULT,...overrides},{layout,lane});
   assert.equal(run.passed,true,`${route}/${lane}: ${run.reason}`);
   assert.equal(run.route,route);
   const cross=run.events.find(e=>e.type==='crossed');
   assert.equal(Math.sign(cross?.x),lane==='left'?-1:1);
   for(const p of run.frames.filter(p=>p.z<COURSE.near&&p.z>COURSE.far)){
    assert.ok(lane==='left'?p.x<=-COURSE.mudEdge:p.x>=COURSE.mudEdge);
   }
  }
 }
});

test('custom markers affect the start, goal and whether a tight budget is enough',()=>{
 const d={...DEFAULT,height:.75};
 const layout={left:'tunnel',right:'mud',spawn:{x:-2.04,z:2},seed:{x:-2.04,z:-2.65}};
 const normal=runHeadlessTrial(pieces,d);
 const run=runHeadlessTrial(pieces,d,{layout,maxSteps:normal.steps-1});
 assert.equal(run.passed,true);
 assert.equal(run.frames[0].x,-2.04);assert.equal(run.frames[0].z,2);
 assert.ok(Math.hypot(run.frames.at(-1).x+2.04,run.frames.at(-1).z+2.65)<.44);
 assert.ok(run.time<normal.time);
 assert.equal(runHeadlessTrial(pieces,d,{maxSteps:normal.steps-1}).passed,false);
 assert.equal(runHeadlessTrial(pieces,d,{layout:{...layout,left:'unsafe'}}).events.at(-1).code,'route');
});

test('opt-in crouch uses lowered clearance in headless runs and records the posture',()=>{
 const standing=runHeadlessTrial(pieces,DEFAULT,{stage:0,route:'tunnel'});
 const lowered=runHeadlessTrial(pieces,DEFAULT,{stage:0,route:'tunnel',crouch:true});
 assert.equal(standing.passed,false);
 assert.equal(lowered.passed,true);
 assert.ok(lowered.frames.some(f=>f.crouched===true));
 assert.ok(standing.frames.every(f=>f.crouched===undefined));
 assert.equal(runHeadlessTrial(pieces,DEFAULT,{stage:2,route:'crosswind',crouch:true}).passed,false);
});

test('explicit ordinary preserves default physics and new modes do not mutate the submitted creature',()=>{
 for(const [stage,route,overrides] of samples){
  const creature=Object.freeze({...DEFAULT,...overrides});
  const opt={stage,route,seed:93};
  const plain=runHeadlessTrial(pieces,creature,opt);
  const {movementPolicy,...ordinary}=runHeadlessTrial(pieces,creature,{...opt,movementPolicy:'ordinary'});
  assert.equal(movementPolicy,'ordinary');
  assert.deepEqual(ordinary,plain);
 }
});

test('cautious stock Wobblet picks its way over actual footholds instead of sinking down the centre',()=>{
 const original=Object.freeze({...DEFAULT});
 const route={stage:0,route:'mud',seed:36};
 const ordinary=runHeadlessTrial(pieces,original,{...route,movementPolicy:'ordinary'});
 const cautious=runHeadlessTrial(pieces,original,{...route,movementPolicy:'cautious'});
 assert.equal(ordinary.passed,false);
 assert.equal(ordinary.events.at(-1).code,'mud');
 assert.equal(cautious.passed,true);
 assert.equal(cautious.movementPolicy,'cautious');
 assert.equal(cautious.events.at(-1).type,'seed');
 assert.ok(cautious.maxSink<ordinary.maxSink);
 assert.ok(cautious.frames.some(p=>p.z<COURSE.near&&p.z>COURSE.far&&p.x>COURSE.mudX+.2));
 assert.ok(cautious.frames.some(p=>p.z<COURSE.near&&p.z>COURSE.far&&p.x<COURSE.mudX-.2));
 assert.deepEqual(cautious,runHeadlessTrial(pieces,original,{...route,movementPolicy:'cautious'}));
 const swapped={left:'mud',right:'tunnel'};
 const left=runHeadlessTrial(pieces,original,{layout:swapped,lane:'left',movementPolicy:'cautious'});
 assert.ok(left.passed);
 assert.ok(left.frames.some(p=>p.z<COURSE.near&&p.z>COURSE.far&&p.x<COURSE.tunnelX-.2));
});

test('short quick steps change time but still obey body clearance and the same step budget',()=>{
 const opt={stage:0,route:'tunnel',seed:73};
 const original=Object.freeze({...DEFAULT,height:.75});
 const ordinary=runHeadlessTrial(pieces,original,{...opt,movementPolicy:'ordinary'});
 const short=runHeadlessTrial(pieces,original,{...opt,movementPolicy:'quick-steps'});
 assert.ok(ordinary.passed&&short.passed);
 assert.ok(short.time<ordinary.time);
 assert.equal(short.movementPolicy,'quick-steps');
 assert.ok(short.frames.some((p,i,a)=>i>0&&p.x===a[i-1].x&&p.z===a[i-1].z));
 assert.equal(runHeadlessTrial(pieces,original,{...opt,maxSteps:short.steps-1,movementPolicy:'quick-steps'}).passed,false);
 assert.equal(runHeadlessTrial(pieces,DEFAULT,{...opt,movementPolicy:'quick-steps'}).events.at(-1).code,'high');
 const bad=runHeadlessTrial(pieces,original,{...opt,movementPolicy:'unknown'});
 assert.equal(bad.steps,0);
 assert.equal(bad.events.at(-1).code,'movement-policy');
});
