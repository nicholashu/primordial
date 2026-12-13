import {test} from 'node:test';
import assert from 'node:assert/strict';
import {specimen,DEFAULT,COLLECTION_LIMIT,shuffleSpecimen,readSpecimens,saveSpecimen} from '../dist/creator.mjs';
test('defaults protect geometry from corrupt data',()=>{assert.deepEqual(specimen(null),DEFAULT);const s=specimen({head:20,eyes:'bad',stride:-9,pal:30,form:'2',name:'   Bean  '});assert.deepEqual(s,{...DEFAULT,head:1.35,stride:0,pal:10,name:'Bean'})});
test('each randomized creature uses valid parts and dimensions',()=>{for(const f of [0,.25,.5,.75,.99]){const s=shuffleSpecimen(()=>f);assert.deepEqual(specimen(s),s);assert.ok(s.name)}});
test('collection saves ten distinct recipes, updates the same slot, and refuses to overwrite on overflow',()=>{
 let t='[]';const db={setItem(_,v){t=v},getItem(){return t}};
 let list=[];for(let i=0;i<COLLECTION_LIMIT;i++)list=saveSpecimen(db,list,{name:'Creature '+i,form:i%10,headPiece:'head-crane'},String(i));
 assert.equal(list.length,COLLECTION_LIMIT);assert.equal(new Set(list.map(x=>x.design.form)).size,10);
 assert.deepEqual(readSpecimens(db),list);assert.throws(()=>saveSpecimen(db,list,{},'overflow'),/full/);
 const updated=saveSpecimen(db,list,{...list.find(e=>e.id==='8').design,name:'Updated'},'8');
 assert.equal(updated.length,COLLECTION_LIMIT);assert.equal(updated[0].design.headPiece,'head-crane');
 assert.equal(updated[0].design.name,'Updated');assert.notDeepEqual(updated[0],list[0]);
});
test('read tolerates browser storage denial and malformed records',()=>{assert.deepEqual(readSpecimens({getItem(){throw Error('denied')}}),[]);assert.deepEqual(readSpecimens({getItem(){return '{"bad":true}'}}),[]);});
