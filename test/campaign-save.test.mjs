import test from 'node:test';
import assert from 'node:assert/strict';
import {CAMPAIGN_KEY,readCampaign,writeCampaign,clearCampaign} from '../dist/campaign-save.mjs';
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
