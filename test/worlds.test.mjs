import test from 'node:test';
import assert from 'node:assert/strict';
import {makeRoamWorld} from '../dist/roam-world.mjs';
import {makeTrialWorld} from '../dist/trial-world.mjs';
import {TRACK,TRACK_END} from '../dist/gait.mjs';

const track=TRACK.map(s=>({...s,at:s.at-TRACK_END/2,end:s.end-TRACK_END/2}));
const names=['tri','quad','stalk','disc','orb'];
function sample(setup){
 const calls=[];
 const draw=Object.fromEntries(names.map(name=>[name,(...args)=>calls.push([name,...args])]));
 const world=setup(draw);world.backdrop();
 const backdrop=calls.splice(0);
 world.effects(.1);const first=calls.splice(0);
 world.effects(1.3);const second=calls.splice(0);
 const finite=o=>Array.isArray(o)?o.every(finite):typeof o!=='number'||Number.isFinite(o);
 assert(backdrop.length>=30);assert(first.length>0);
 assert([backdrop,first,second].every(finite));assert.notDeepEqual(first,second);
 return backdrop;
}
test('Free Walk has static world geometry with separate animated water and a distinct trial set',()=>{
 const roam=sample(draw=>makeRoamWorld(draw));
 const trials=sample(draw=>makeTrialWorld(draw,track));
 assert.notDeepEqual(roam,trials);
});
