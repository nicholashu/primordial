import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeBurrowScenery} from '../dist/burrow-art.mjs';
import {COURSE} from '../dist/burrow.mjs';

const no=()=>{};
const backdrop=(stage,layout)=>{
 const tri=[],quad=[];
 makeBurrowScenery({tri:(...p)=>tri.push(p.slice(0,3)),quad:(...p)=>quad.push(p.slice(0,4)),orb:no,disc:no,stalk:no},stage,layout).backdrop();
 return {tri,quad};
};
const quadsAtSill=stage=>backdrop(stage).quad.filter(p=>p.every(([,y,z])=>z>=COURSE.near-.036&&z<=COURSE.near-.025)&&p.some(([x])=>Math.abs(x-COURSE.tunnelX)<.01));
test('Moonroot has a visibly lower arch on the same approach as Flooded Burrow',()=>{
 const innerRoof=stage=>Math.min(...quadsAtSill(stage).flat().filter(([x,y])=>Math.abs(x-COURSE.tunnelX)<.01&&y>0).map(p=>p[1]));
 assert(innerRoof(0)>1.3&&innerRoof(0)<1.4);
 assert(innerRoof(2)>1.04&&innerRoof(2)<1.12);
 assert(Math.abs(innerRoof(0)-innerRoof(2)-(COURSE.height-1.01))<1e-8);
});
test('only wet routes draw the intended three dry footholds at the same positions in custom and campaign maps',()=>{
 const find=(stage,layout,center)=>backdrop(stage,layout).tri.flatMap(p=>p.filter(([x,y])=>y===.066&&Math.abs(x-center)<.5));
 const points=center=>[[center+.38,.066,.75],[center-.38,.066,0],[center+.38,.066,-.75]];
 const unique=a=>[...new Map(a.map(p=>[JSON.stringify(p),p])).values()];
 for(const s of [0,1]){
  assert.deepEqual(unique(find(s,null,COURSE.mudX)),points(COURSE.mudX));
  assert.equal(find(s,null,COURSE.tunnelX).length,0);
 }
 assert.equal(find(2,null,COURSE.mudX).length,0);
 assert.deepEqual(unique(find(1,{left:'reeds',right:'scree'},COURSE.tunnelX)),points(COURSE.tunnelX));
 assert.equal(find(1,{left:'reeds',right:'scree'},COURSE.mudX).length,0);
});
test('winding root and stone routes have visible landmarks at their gameplay centre',()=>{
 const [root,ridge]=[backdrop(0),backdrop(1)];
 const markers=root.quad.flat().filter(([,y,z])=>y>.9&&y<1.5&&Math.abs(z-.34)<.001);
 assert.ok(markers.some(([x])=>Math.abs(x-(COURSE.tunnelX+.48))<.001));
 const stone=ridge.tri.flat().filter(([,y,z])=>y===.032&&z<-.46&&z>-.95);
 assert.ok(stone.some(([x])=>x>COURSE.tunnelX+.30));
});
