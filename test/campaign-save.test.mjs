import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMPAIGN_KEY,recordCampaignCrossing,readCampaign,writeCampaign,clearCampaign} from '../dist/campaign-save.mjs';
import {specimen,SPECIMEN_KEY,readSpecimens,saveSpecimen} from '../dist/creator.mjs';

function storage(){
 const entries=new Map();
 return {getItem:key=>entries.get(key)??null,setItem:(k,v)=>entries.set(k,v),removeItem:key=>entries.delete(key)};
}

test('round trips a campaign and normalizes both the creature design and stage',()=>{
 const db=storage();
 assert.equal(readCampaign(db),null);
 const raw={stage:2,medals:['mud'],design:{name:'  Moss  ',stride:6},finished:true};
 assert.equal(writeCampaign(db,raw),true);
 assert.deepEqual(readCampaign(db),{
  version:1,stage:1,medals:['mud',null,null],design:specimen(raw.design),finished:false,
 });
 assert.equal(raw.design.name,'  Moss  ');
});

test('rejects broken records and repairs malformed, mismatched, or noncontiguous medals',()=>{
 const db=storage();
 for(const raw of ['{','null','[]','{}','{"version":2}']){
  db.setItem(CAMPAIGN_KEY,raw);
  assert.equal(readCampaign(db),null);
 }
 db.setItem(CAMPAIGN_KEY,JSON.stringify({version:1,stage:20,medals:['tunnel','scree','scree'],finished:true}));
 assert.deepEqual(readCampaign(db),{
  version:1,stage:1,medals:['tunnel',null,null],design:specimen(),finished:false,
 });
 assert.equal(writeCampaign(db,{version:2}),false);
});

test('supports completed runs and never interprets string booleans as finished',()=>{
 const db=storage();
 const state={medals:['tunnel','reeds','crosswind'],finished:'true'};
 assert.equal(writeCampaign(db,state),true);
 assert.equal(readCampaign(db).stage,2);
 assert.equal(readCampaign(db).finished,false);
 assert.equal(writeCampaign(db,{...state,finished:true}),true);
 assert.equal(readCampaign(db).finished,true);
});

test('denied storage is safe; clearing campaign does not change creature collections',()=>{
 const db=storage();
 saveSpecimen(db,[],{name:'Keep me'},'a');
 const before=db.getItem(SPECIMEN_KEY);
 assert.equal(writeCampaign(db,{design:{name:'Adventure'}}),true);
 assert.equal(clearCampaign(db),true);
 assert.equal(readCampaign(db),null);
 assert.equal(db.getItem(SPECIMEN_KEY),before);
 assert.equal(readSpecimens(db)[0].design.name,'Keep me');
 const denied=new Proxy({}, {get(){throw Error('denied');}});
 assert.equal(readCampaign(denied),null);
 assert.equal(writeCampaign(denied,{}),false);
 assert.equal(clearCampaign(denied),false);
});

test('the first build for each route survives reload, replay, and cross-habitat progression',()=>{
 const db=storage(),first={name:'Little Crawler',height:.75};
 let run=recordCampaignCrossing({},0,'tunnel',first);
 run=recordCampaignCrossing(run,0,'tunnel',{name:'Different Crawler'});
 run=recordCampaignCrossing(run,0,'mud',{name:'Marsh Hopper',legPiece:'legs-web'});
 run=recordCampaignCrossing(run,1,'reeds',{name:'Four Feet'});
 run=recordCampaignCrossing(run,2,'scree',{name:'Stone','legPiece':'legs-digger'});
 run.design=specimen({name:'Edited Draft'});
 assert.equal(writeCampaign(db,run),true);
 const reopened=readCampaign(db);
 assert.equal(reopened.finished,true);
 assert.deepEqual(reopened.medals,['mud','reeds','scree']);
 assert.deepEqual(reopened.crossings.map(c=>c.design.name),['Little Crawler','Marsh Hopper','Four Feet','Stone']);
 assert.equal(reopened.design.name,'Edited Draft');
});
test('rejects out-of-order wins and impossible route records',()=>{
 const s={};
 assert.equal(recordCampaignCrossing(s,2,'scree',{name:'Jumped'}),s);
 assert.equal(recordCampaignCrossing(s,0,'scree',{name:'Wrong route'}),s);
 const db=storage();
 writeCampaign(db,{medals:['mud'],crossings:[{stage:0,route:'scree',design:{}},{stage:2,route:'scree',design:{}}]});
 assert.equal(readCampaign(db).crossings,undefined);
});

test('a legacy medal keeps its discovered route when eclipsed by a new crossing',()=>{
 const s=recordCampaignCrossing({medals:['tunnel','ridge','scree'],finished:true},0,'mud',{name:'Hauler'});
 const db=storage();writeCampaign(db,s);
 const reopened=readCampaign(db);
 assert.deepEqual(reopened.discovered[0],['tunnel','mud']);
 assert.deepEqual(reopened.crossings.map(c=>c.route),['mud']);
});
