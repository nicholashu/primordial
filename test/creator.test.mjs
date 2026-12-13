import {test} from 'node:test';
import assert from 'node:assert/strict';
import {specimen,DEFAULT,shuffleSpecimen,readSpecimens,saveSpecimen} from '../dist/creator.mjs';
test('defaults protect geometry from corrupt data',()=>{assert.deepEqual(specimen(null),DEFAULT);const s=specimen({head:20,eyes:'bad',stride:-9,pal:10,form:'2',name:'   Bean  '});assert.deepEqual(s,{...DEFAULT,head:1.35,stride:0,pal:3,name:'Bean'})});
test('each randomized creature uses valid parts and dimensions',()=>{for(const f of [0,.25,.5,.75,.99]){const s=shuffleSpecimen(()=>f);assert.deepEqual(specimen(s),s);assert.ok(s.name)}});
test('collection saves snapshots, updates a slot, caps size and reloads',()=>{let t='[]';const db={setItem(_,v){t=v},getItem(){return t}};let list=[];for(let i=0;i<10;i++)list=saveSpecimen(db,list,{name:'Bean '+i,pal:i%4},String(i));assert.equal(list.length,8);assert.deepEqual(readSpecimens(db),list);list=saveSpecimen(db,list,{name:'Updated'},'8');assert.equal(list[0].design.name,'Updated');assert.equal(new Set(list.map(s=>s.id)).size,8);});
test('read tolerates browser storage denial and malformed records',()=>{assert.deepEqual(readSpecimens({getItem(){throw Error('denied')}}),[]);assert.deepEqual(readSpecimens({getItem(){return '{"bad":true}'}}),[]);});
