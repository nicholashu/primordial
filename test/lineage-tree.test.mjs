import test from 'node:test';
import assert from 'node:assert/strict';
import {lineageForest,changeLineagePin,pinnedLineage} from '../dist/lineage-tree.mjs';
const row=(id,parentId)=>({id,label:id,parentId,design:{}});
test('moving through a lineage keeps ancestors, and counts unique cleared routes rather than runs',()=>{
 const rows=[row('root',null),row('new','root'),row('child','new')];
 const report=(id,route)=>({specimenId:id,result:{stage:0,route,passed:true}});
 const s={specimens:rows,trials:[report('new','mud'),report('new','mud'),report('new','tunnel')]};
 const forest=lineageForest(s,'child',['root']);
 assert.deepEqual(forest.map(x=>[x.id,x.depth,x.pinned,x.win]),[['root',0,true,0],['new',1,false,2],['child',2,false,0]]);
 assert.equal(forest.at(-1).active,true);
});
test('pinning is bounded, versioned, local and reversible',()=>{
 const map=new Map(),db={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 let pins=[];for(let i=0;i<11;i++)pins=changeLineagePin(db,pins,'a:'+i);
 assert.equal(pinnedLineage(db).length,8);
 assert.ok(changeLineagePin(db,pins,'a:10').every(x=>x!=='a:10'));
 assert.deepEqual(changeLineagePin(db,pins,'"><script'),pins);
});
