import test from 'node:test';
import assert from 'node:assert/strict';
import {earnedPigments} from '../dist/trail-rewards.mjs';
import {recordCampaignCrossing} from '../dist/campaign-save.mjs';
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
