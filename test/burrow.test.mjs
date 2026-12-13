import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE,newBurrow,burrowTraits,advanceBurrow,routePoints,crossingSurface,FOOTHOLDS} from '../dist/burrow.mjs';
import {specimen,DEFAULT} from '../dist/creator.mjs';
import {indexPieces} from '../dist/assembly.mjs';
const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const catalog=indexPieces(read('torsos'),read('appendages'));
const normal=burrowTraits(catalog,DEFAULT);
const low=burrowTraits(catalog,specimen({...DEFAULT,height:.75}));
const web=burrowTraits(catalog,specimen({...DEFAULT,legPiece:'legs-web'}));
const squatlyWebbed=burrowTraits(catalog,specimen({...DEFAULT,height:.75,legPiece:'legs-web'}));
const walk=(start,route,traits,stage=0)=>{
 let p=start,feedback=new Set(),points=routePoints(p,route,stage);
 for(let i=0;i<1600&&points.length&&!p.found;i++){
  const [x,z]=points[0],dx=x-p.x,dz=z-p.z;
  if(Math.hypot(dx,dz)<.05){points.shift();continue;}
  p=advanceBurrow(p,dx,dz,.016,2.31,traits,stage);
  if(p.feedback)feedback.add(p.feedback);
  if(['high','wide','bank','mud','grip','balance'].includes(p.feedback))break;
 }
 return {p,feedback};
};
test('stock Wobblet needs a change; low body fits tunnel; wide feet float but do not fit the same tunnel',()=>{
 assert.deepEqual([normal.tunnel,normal.mud],[false,false]);
 assert.deepEqual([low.tunnel,low.mud],[true,false]);
 assert.deepEqual([web.tunnel,web.mud],[false,true]);
 assert.deepEqual([squatlyWebbed.tunnel,squatlyWebbed.mud],[false,true]);
});
test('both routes can be finished, and either failed attempt can be retried from its bank',()=>{
 const a=walk(newBurrow(),'tunnel',normal);assert(a.feedback.has('high'));assert(a.p.z>=COURSE.near);
 const b=walk(a.p,'tunnel',low);assert(b.p.found);assert.equal(b.p.via,'tunnel');
 const c=walk(newBurrow(),'mud',normal);assert(c.feedback.has('sinking'));assert(c.feedback.has('mud'));assert(c.p.z>=COURSE.near);
 const d=walk(c.p,'mud',web);assert(d.p.found);assert.equal(d.p.via,'mud');
});
test('a straight line or the outside edge cannot skip the crossings',()=>{
 for(const x of [0,-COURSE.half,COURSE.half]){
  let p={...newBurrow(),x};
  for(let i=0;i<180;i++)p=advanceBurrow(p,0,-1,.016,2.31,normal);
  assert(!p.found);assert(p.z>=COURSE.near||p.sink>0);assert(p.x>=-COURSE.half&&p.x<=COURSE.half);
 }
});
test('Reedwater and Moonroot both have two distinct solvable paths',()=>{
 const narrow=burrowTraits(catalog,specimen({...DEFAULT,size:.75}));
 const claws=burrowTraits(catalog,specimen({...DEFAULT,legPiece:'legs-digger'}));
 const extraLow=burrowTraits(catalog,specimen({...DEFAULT,height:.75,head:.75,stride:0}));
 for(const [stage,route,traits] of [[1,'ridge',narrow],[1,'reeds',web],[2,'crosswind',extraLow],[2,'scree',claws]]){
  const {p}=walk(newBurrow(),route,traits,stage);
  assert.equal(p.found,true,route);assert.equal(p.via,route);
 }
 assert(walk(newBurrow(),'scree',web,2).feedback.has('grip'));
 assert(walk(newBurrow(),'crosswind',low,2).feedback.has('high'));
});

test('custom rules still block the middle bank and off-center entrance on either side',()=>{
 const layout={left:'mud',right:'tunnel',spawn:{x:.1,z:2},seed:{x:2,z:-2.75}};
 const direction=(x)=>{
  let p={...newBurrow(layout),x};
  for(let i=0;i<230;i++)p=advanceBurrow(p,0,-1,1/60,2.31,low,0,layout);
  return p;
 };
 assert.equal(direction(.1).feedback,'bank');
 assert.equal(direction(COURSE.half).feedback,'align');
 assert.ok(direction(.1).z>=COURSE.near);
 assert.ok(direction(COURSE.half).z>=COURSE.near);
 assert.equal(direction(COURSE.mudX).found,true);
 const left=direction(COURSE.tunnelX);
 assert.equal(left.found,false);
});

test('crouch reduces clearance, remains lowered under a roof, and does not improve buoyancy',()=>{
 const bank={...newBurrow(),x:COURSE.tunnelX,z:COURSE.near+.03,face:Math.PI};
 const step=(p,stage,traits=normal,crouch=false)=>advanceBurrow(p,0,-.8,1/60,2.31,traits,stage,undefined,{crouch});
 let upright=bank,lowered=bank;
 for(let i=0;i<25;i++){upright=step(upright,0);lowered=step(lowered,0,normal,true);}
 assert.equal(upright.feedback,'high');
 assert.ok(lowered.crouched&&lowered.z<COURSE.near-.4);
 let under=step(lowered,0);assert.equal(under.crouched,true);
 const points=routePoints(under,'tunnel');
 for(let i=0;i<360&&points.length;i++){
  const [x,z]=points[0],dx=x-under.x,dz=z-under.z;
  if(Math.hypot(dx,dz)<.05){points.shift();continue;}
  under=advanceBurrow(under,dx,dz,1/60,2.31,normal,0,undefined,{crouch:false});
 }
 assert.equal(under.crouched,undefined);assert.ok(under.z<COURSE.far);
 let lowRoof=bank;for(let i=0;i<30;i++)lowRoof=step(lowRoof,2,normal,true);
 assert.equal(lowRoof.feedback,'high');
 let water={...bank,x:COURSE.mudX};
 for(let i=0;i<90;i++)if(water.feedback!=='mud')water=step(water,0,normal,true);
 assert.equal(water.feedback,'mud');
});
test('contact material uses the actual terrain rather than the side or visual theme',()=>{
 const layout={left:'reeds',right:'scree'};
 assert.equal(crossingSurface(COURSE.tunnelX,0,2,layout),'reeds');
 assert.equal(crossingSurface(COURSE.mudX,0,1,layout),'scree');
 assert.equal(crossingSurface(COURSE.tunnelX,COURSE.near+.1,0,layout),null);
 assert.equal(crossingSurface(0,0,0,layout),null);
 assert.equal(crossingSurface(COURSE.mudX,0,2),'scree');
});


test('straight travel hits both stock bends; room opens when the creature follows the visible path',()=>{
 for(const [stage,route,traits] of [[0,'tunnel',low],[1,'ridge',burrowTraits(catalog,specimen({...DEFAULT,size:.75}))]]){
  const bank={...newBurrow(),x:COURSE.tunnelX,z:COURSE.near+.15,face:Math.PI};
  let blocked=bank;
  for(let i=0;i<240&&!['bend','wide'].includes(blocked.feedback);i++)blocked=advanceBurrow(blocked,0,-1,1/60,2.31,traits,stage);
  assert.ok(['bend','wide'].includes(blocked.feedback),stage);
  assert.ok(blocked.z>COURSE.far&&blocked.z<COURSE.near,stage);
  assert.equal(walk(bank,route,traits,stage).p.found,true,stage);
 }
});
test('a real foothold allows rescue there and can be left to retreat to shore',()=>{
 const [x,z]=FOOTHOLDS[0], dry={...newBurrow(),x:COURSE.mudX+x,z,face:Math.PI,sink:.04};
 let p=advanceBurrow(dry,0,0,1/60,2.31,normal);
 assert.equal(p.restStone,0);
 const marked=p;
 for(let i=0;i<180&&p.feedback!=='stone-reset';i++)p=advanceBurrow(p,.6,0,1/60,2.31,normal);
 assert.equal(p.feedback,'stone-reset');
 assert.equal(p.x,dry.x);assert.equal(p.z,dry.z);assert.equal(p.sink,0);assert.equal(p.found,false);
 p=marked;
 for(let i=0;i<160&&p.z<COURSE.near+.18;i++)p=advanceBurrow(p,0,.6,1/60,2.31,normal);
 assert.ok(p.z>=COURSE.near);assert.equal(p.restStone,undefined);assert.equal(p.found,false);
});

test('airborne feet skim shallow mud, but the same leap does not bypass a root ceiling',()=>{
 const wet={...newBurrow(),x:COURSE.mudX,z:.25,sink:.033,face:Math.PI};
 const walking=advanceBurrow(wet,0,-1,.043,2.3,normal);
 const leaping=advanceBurrow(wet,0,-1,.043,2.3,normal,0,undefined,{lift:.29});
 assert.ok(leaping.z<walking.z&&leaping.sink<walking.sink);
 const root={...newBurrow(),x:COURSE.tunnelX,z:COURSE.near+.02,face:Math.PI};
 assert.equal(advanceBurrow(root,0,-1,.043,2.3,normal,0,undefined,{lift:.29}).feedback,'high');
});
