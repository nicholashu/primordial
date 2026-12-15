import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geometryRenderer} from '../dist/geometry.mjs';

function recordingGL(){
 const uploads=[],draws=[];
 let bound,position,marked=false;
 const gl={
  STATIC_DRAW:'static',DYNAMIC_DRAW:'dynamic',
  createBuffer:()=>({}),getAttribLocation:(_,name)=>name,
  bindBuffer:(_,buffer)=>bound=buffer,
  enableVertexAttribArray:a=>{if(a==='rest')marked=true;},
  disableVertexAttribArray:a=>{if(a==='rest')marked=false;},
  vertexAttrib4f:(...x)=>assert.deepEqual(x,['rest',0,0,0,0]),
  vertexAttribPointer:a=>{if(a==='p')position=bound;},
  bufferData:(_,data,usage)=>{bound.data=data.slice();uploads.push({usage,data:bound.data});},
  drawArrays:(_,start,count)=>draws.push([position.data[0],count,marked])
 };
 return {draw:geometryRenderer(gl,{}),uploads,draws};
}
test('backdrops upload once until replaced and never inherit creature markings',()=>{
 const {draw,uploads,draws}=recordingGL();
 const a=new Float32Array(18).fill(1),b=new Float32Array(36).fill(2);
 const body=Array(18).fill(3),coat=Array(12).fill(4);
 draw(a,body,coat);draw(a,body,coat);
 draw(null,body,[]); // field card
 draw(b,body,coat);draw(a,body,coat);
 assert.deepEqual(uploads.filter(u=>u.usage==='static').map(u=>u.data[0]),[1,2,1]);
 assert.deepEqual(draws,[[1,3,false],[3,3,true],[1,3,false],[3,3,true],[3,3,false],[2,6,false],[3,3,true],[1,3,false],[3,3,true]]);
});
test('reused surface storage clears old coat data and sends only active vertices',()=>{
 const {draw,uploads}=recordingGL();
 draw(null,Array(72).fill(5),Array(48).fill(6));
 draw(null,Array(36).fill(1),Array(12).fill(2));
 assert.equal(uploads.at(-2).data.length,36);
 assert.deepEqual([...uploads.at(-1).data],[...Array(12).fill(0),...Array(12).fill(2)]);
});
