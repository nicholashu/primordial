import test from 'node:test';
import assert from 'node:assert/strict';
import {dragTurn,TAU} from '../dist/core.mjs';
test('preview drag rotates in either direction and is stable at rest',()=>{
 assert.equal(dragTurn(0,0,390),0);
 assert.ok(dragTurn(0,80,390)>0);
 assert.ok(dragTurn(0,-80,390)<0);
 assert.equal(dragTurn(.82,40,0),.82);
 assert.equal(dragTurn(.82,NaN,390),.82);
});
test('a full swipe scale returns to the same orientation on phone and desktop',()=>{
 for(const [width,full] of [[390,296.4],[1440,610]]){
  assert.ok(Math.abs(dragTurn(.3,full,width)-.3)<1e-9);
  assert.ok(Math.abs(dragTurn(0,full/4,width)-TAU/4)<1e-9);
 }
});
