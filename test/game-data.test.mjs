import test from 'node:test';
import assert from 'node:assert/strict';
import {GAME_DATA_KEYS,clearGameData,RESET_SIGNAL} from '../dist/game-data.mjs';
import {readFileSync,readdirSync} from 'node:fs';

const dist=new URL('../dist/',import.meta.url);
test('clear game data removes saved progress but preserves preferences and unrelated storage',()=>{
 const values=new Map(GAME_DATA_KEYS.map(key=>[key,'test save']));
 for(const key of ['primordial.crt','primordial.field-fx.v1','primordial.scanlines','primordial.motion-preference','unrelated'])values.set(key,'keep');
 assert.equal(clearGameData({removeItem:key=>values.delete(key),setItem:(key,value)=>values.set(key,value)}),true);
 for(const key of GAME_DATA_KEYS)assert.equal(values.has(key),false,key);
 assert.equal(values.size,6);
 assert.equal(values.get('primordial.crt'),'keep');
 assert.ok(values.get(RESET_SIGNAL));
 assert.equal(clearGameData(null),false);
 assert.equal(clearGameData({removeItem(){throw new Error('blocked')}}),false);
});
test('all versioned local game fields have an explicit clear or keep policy',()=>{
 const keep=['primordial.field-fx.v1','primordial.specimen',RESET_SIGNAL];
 for(const path of readdirSync(dist).filter(f=>f.endsWith('.mjs'))) {
  const source=readFileSync(new URL(path,dist),'utf8');
  for(const [key] of source.matchAll(/primordial\.[\w.-]+\.v\d+/g)){
   assert.ok(GAME_DATA_KEYS.includes(key)||keep.includes(key),key);
  }
 }
});
