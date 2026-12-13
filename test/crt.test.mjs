import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curveInverse,curvePoint} from '../dist/crt.mjs';
test('CRT barrel pulls corners inward, preserves centre and round-trips input',()=>{
 assert.deepEqual(curvePoint(0,0),[0,0]);assert.ok(curvePoint(1,1).every(c=>c<.95));
 for(const p of [[.95,.95],[-.6,.4],[.4,-.9]]){const [x,y]=curveInverse(...curvePoint(...p));assert.ok(Math.abs(x-p[0])<.001);assert.ok(Math.abs(y-p[1])<.001);}
});
