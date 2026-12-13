import test from 'node:test';
import assert from 'node:assert/strict';
import {drawReferenceWobblet} from '../dist/wobblet.mjs';
import {DEFAULT,PARTS,specimen} from '../dist/creator.mjs';
const palette=[[.8,.63,.42],[.95,.8,.6],[.4,.31,.45],[.9,.5,.55]];
function mesh(design,step=0,power=0){
 const vertices=[],lines=[],beads=[];
 drawReferenceWobblet({design,palette,time:0,step,power,emit:(a,b,c,color)=>{vertices.push(a,b,c);assert.ok(color.every(v=>Number.isFinite(v)&&v>=0&&v<=1));},line:(a,b)=>lines.push(a,b),bead:(a)=>beads.push(a)});
 return {vertices,lines,beads};
}
test('reference body has level square feet, a raised head, and elevated lanterns',()=>{
 const {vertices,beads}=mesh(DEFAULT);
 assert.ok(vertices.length>1400);
 const grounded=vertices.filter(p=>p[1]<.043);
 for(const side of [-1,1])for(const front of [-1,1])assert.ok(grounded.some(([x,,z])=>x*side>.31&&z*front>.39));
 assert.ok(beads.some(p=>p[1]>2));
 assert.ok(vertices.some(([,y,z])=>y>1.43&&z>.83));
});
test('all saved crest styles still render finite three-dimensional geometry',()=>{
 for(const crest of PARTS.crest)for(const eyes of PARTS.eyes){
  const {vertices,lines,beads}=mesh(specimen({...DEFAULT,crest,eyes,head:1.35}),-.7,.8);
  assert.ok(vertices.concat(lines,beads).every(v=>v.length===3&&v.every(Number.isFinite)));
 }
});
test('all ten meshes remain distinct, animate, and have finite coordinates',()=>{
 const signatures=new Set();
 for(let form=0;form<10;form++){
  const d=specimen({...DEFAULT,form}),m=mesh(d),a=mesh(d,.88,.9);
  assert.ok(m.vertices.length>500&&m.vertices.every(p=>p.every(Number.isFinite)));
  assert.notDeepEqual(m.vertices,a.vertices);
  const lo=[0,1,2].map(i=>Math.min(...m.vertices.map(p=>p[i])));
  const hi=[0,1,2].map(i=>Math.max(...m.vertices.map(p=>p[i])));
  signatures.add([...lo,...hi,m.vertices.length].map(x=>x.toFixed(3)).join(','));
 }
 assert.equal(signatures.size,10);
});
