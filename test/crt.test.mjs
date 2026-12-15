import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curveInverse,curvePoint} from '../dist/crt.mjs';
test('CRT barrel pulls corners inward, preserves centre and round-trips input',()=>{
 assert.deepEqual(curvePoint(0,0),[0,0]);assert.ok(curvePoint(1,1).every(c=>c<.95));
 for(const p of [[.95,.95],[-.6,.4],[.4,-.9]]){const [x,y]=curveInverse(...curvePoint(...p));assert.ok(Math.abs(x-p[0])<.001);assert.ok(Math.abs(y-p[1])<.001);}
});

import {glassMesh} from '../dist/crt-pass.mjs';
test('glass triangles match the tap coordinates across the viewport',()=>{
 const mesh=glassMesh();
 assert.equal(mesh.length,32*24*6*4);
 for(let i=0;i<mesh.length;i+=12){
  const [x,y,u,v,a,b,s,t,c,d,r,q]=mesh.subarray(i,i+12);
  assert.ok((a-x)*(d-y)-(b-y)*(c-x)>0);
  const [px,py]=curveInverse((x+a+c)/3,(y+b+d)/3);
  assert.ok(Math.abs(px-(u+s+r)*2/3+1)<.001);
  assert.ok(Math.abs(py-(v+t+q)*2/3+1)<.001);
 }
});
