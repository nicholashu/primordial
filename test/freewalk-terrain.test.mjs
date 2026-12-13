import assert from 'node:assert/strict';
import test from 'node:test';
import {TERRAIN_RANGE,freewalkRoof,stepFreewalkTerrain,terrainStart} from '../dist/freewalk-terrain.mjs';

const [roof,mud,water]=TERRAIN_RANGE;
const traits={height:1.5,width:1.15,length:1.26,bearing:.26};
const player={x:roof.x,z:roof.z+roof.rz+.05,face:Math.PI,power:1};
test('the same body bonks upright and fits the tunnel while crouched',()=>{
 const goal={...player,z:roof.z+.24};
 const blocked=stepFreewalkTerrain(player,goal,traits,{dt:.04});
 assert.equal(blocked.player.z,player.z);assert.match(blocked.feedback,/too low/);
 const cross=stepFreewalkTerrain(player,goal,traits,{dt:.04,crouch:true});
 assert.equal(cross.player.z,goal.z);assert(cross.player.crouched);
 assert(stepFreewalkTerrain(cross.player,goal,traits,{dt:.04}).player.crouched);
 assert(freewalkRoof(roof.x,roof.z));assert(!freewalkRoof(roof.x,roof.z+2));
});
test('low-support builds sink in water, get recovered, and broad bodies float',()=>{
 const testBody=(s,bearing)=>{
  const [x,z]=terrainStart(s);let p={x,z,face:Math.PI,power:1,lastDry:[x,z]},max=0,rescue;
  for(let i=0;i<110;i++){
   const t=stepFreewalkTerrain(p,{...p,x:s.x,z:s.z},{...traits,bearing},{dt:.035});
   p=t.player;max=Math.max(max,p.sink);if(t.rescued){rescue=t;break;}
  }return {p,max,rescue};
 };
 const shallow=testBody(mud,.26),lost=testBody(water,.26),float=testBody(water,1);
 assert(shallow.max>.22);
 assert(lost.max>.48&&lost.rescue);assert.match(lost.rescue.feedback,/Back on the bank/);
 assert(float.max<.17&&!float.rescue);
});
