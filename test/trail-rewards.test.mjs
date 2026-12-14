import test from 'node:test';
import assert from 'node:assert/strict';
import {earnedPigments} from '../dist/trail-rewards.mjs';
import {recordCampaignCrossing,readCampaign,writeCampaign} from '../dist/campaign-save.mjs';
import {fireflyTrail,catchFirefly,caughtCount} from '../dist/fireflies.mjs';
import {specimenEnvelopeJSON,parseSpecimenEnvelope} from '../dist/build-history.mjs';
import {specimen} from '../dist/creator.mjs';
test('both properly recorded routes earn their habitat reward, not repeated wins',()=>{
 let c=recordCampaignCrossing({},0,'tunnel',{});
 c=recordCampaignCrossing(c,0,'tunnel',{});
 assert.deepEqual(earnedPigments(c),[]);
 c=recordCampaignCrossing(c,0,'mud',{});
 assert.deepEqual(earnedPigments(c).map(p=>p.label),['Riverglass']);
 c=recordCampaignCrossing(c,1,'reeds',{});
 c=recordCampaignCrossing(c,1,'ridge',{});
 assert.deepEqual(earnedPigments(c).map(p=>p.id),[8,9]);
 assert.equal(parseSpecimenEnvelope(specimenEnvelopeJSON(specimen({pal:8}))).design.pal,8);
});

test('only three distinct fireflies on the winning route unlock dye, including after reload',()=>{
 const trail=fireflyTrail(0);
 const [first,second,third]=trail.filter(point=>point.route==='mud');
 for(const point of [first,first,second,trail.find(point=>point.route==='tunnel')])catchFirefly(trail,point,1);
 const partial=recordCampaignCrossing({},0,'mud',{form:1},caughtCount(trail,'mud'));
 assert.deepEqual(earnedPigments(partial),[]);
 catchFirefly(trail,third,2);
 const complete=recordCampaignCrossing(partial,0,'mud',{form:2},caughtCount(trail,'mud'));
 const saves=new Map();
 const storage={getItem:key=>saves.get(key),setItem:(key,value)=>saves.set(key,value)};
 writeCampaign(storage,complete);
 const restored=readCampaign(storage);
 assert.deepEqual(earnedPigments(restored).map(item=>item.label),['Riverglass']);
 assert.equal(restored.crossings[0].design.form,1);
});
