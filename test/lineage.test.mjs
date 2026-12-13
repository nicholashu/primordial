import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT} from '../dist/creator.mjs';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {runHeadlessTrial} from '../dist/headless.mjs';
import {readLineage,writeLineage,addSpecimen,addTrial,removeTrial,decodeLineage,encodeLineage,LINEAGE_KEY,LINEAGE_LIMITS} from '../dist/lineage.mjs';

const fresh=()=>({version:1,specimens:[],trials:[]});
function memory(){
 const data=new Map();
 return {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
}
const specimen=(id,parentId=null,label='Wobblet',design=DEFAULT)=>({id,parentId,label,design});
const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const run=runHeadlessTrial(pieces,{...DEFAULT,height:.75},{stage:0,route:'tunnel',seed:42});

test('reads an empty state for corrupt, unavailable, or unsupported records',()=>{
 const storage=memory();
 assert.deepEqual(readLineage(storage),fresh());
 for(const raw of ['no','null','[]','{"version":2,"specimens":[]}']){
  storage.setItem(LINEAGE_KEY,raw);assert.deepEqual(readLineage(storage),fresh());
 }
 assert.deepEqual(readLineage(null),fresh());
 assert.deepEqual(readLineage({getItem:()=>{throw Error();}}),fresh());
 assert.equal(writeLineage({setItem:()=>{throw Error();}},fresh()),false);
});

test('branches from existing records without mutating the ancestor or collection saves',()=>{
 const storage=memory(),a=fresh();
 storage.setItem('primordial.creatures.v1','original creatures');
 storage.setItem('primordial.campaign.v1','original expedition');
 const b=addSpecimen(a,specimen('stock'));
 const c=addSpecimen(b,specimen('child-a','stock','  Shorty ',{...DEFAULT,height:0.2}));
 const d=addSpecimen(c,specimen('child-b','stock','Paddle', {...DEFAULT,legPiece:'legs-web'}));
 assert.equal(a.specimens.length,0);assert.equal(b.specimens.length,1);
 assert.deepEqual(d.specimens.map(s=>[s.id,s.parentId,s.label]),[['stock',null,'Wobblet'],['child-a','stock','Shorty'],['child-b','stock','Paddle']]);
 assert.equal(d.specimens[1].design.height,.75);
 assert.equal(d.specimens[2].design.legPiece,'legs-web');
 assert(writeLineage(storage,d));assert.deepEqual(readLineage(storage),d);
 assert.equal(storage.getItem('primordial.creatures.v1'),'original creatures');
 assert.equal(storage.getItem('primordial.campaign.v1'),'original expedition');
});

test('stores exact headless replay frames and events for passed and failed runs',()=>{
 const storage=memory(),a=addSpecimen(fresh(),specimen('stock'));
 const b=addTrial(a,{id:'track-1',specimenId:'stock',result:run});
 assert.equal(a.trials.length,0);
 assert.equal(run.passed,true);
 assert.deepEqual(b.trials[0].result,run);
 const failed=runHeadlessTrial(pieces,DEFAULT,{stage:0,route:'mud'});
 const c=addTrial(b,{id:'track-2',specimenId:'stock',result:failed});
 assert.equal(failed.passed,false);
 assert.match(failed.reason,/dry ground/);
 assert.deepEqual(c.trials[1].result,failed);
 assert(writeLineage(storage,c));
 assert.deepEqual(readLineage(storage),c);
});

test('duplicate, unknown-parent, unknown-specimen, and broken frames do not alter valid state',()=>{
 const a=addSpecimen(fresh(),specimen('stock'));
 assert.equal(addSpecimen(a,specimen('stock')),a);
 assert.equal(addSpecimen(a,specimen('ghost','unknown')),a);
 assert.equal(addSpecimen(a,specimen('loop','loop')),a);
 assert.equal(addSpecimen(a,specimen('')),a);
 assert.equal(addTrial(a,{id:'missing',specimenId:'ghost',result:run}),a);
 const broken=structuredClone(run);
 broken.frames[1].x=NaN;
 assert.equal(addTrial(a,{id:'corrupt',specimenId:'stock',result:broken}),a);
 broken.frames[1].x=0;
 broken.frames=Array(LINEAGE_LIMITS.frames+1).fill(broken.frames[0]);
 assert.equal(addTrial(a,{id:'large',specimenId:'stock',result:broken}),a);
 const b=addTrial(a,{id:'once',specimenId:'stock',result:run});
 assert.equal(addTrial(b,{id:'once',specimenId:'stock',result:run}),b);
});

test('caps both histories without silently pruning branches or trials',()=>{
 let state=fresh();
 for(let i=0;i<LINEAGE_LIMITS.specimens;i++)state=addSpecimen(state,specimen('animal-'+i,i===0?null:'animal-0'));
 for(let i=0;i<LINEAGE_LIMITS.trials;i++)state=addTrial(state,{id:'run-'+i,specimenId:'animal-'+i,result:run});
 assert.equal(state.specimens.length,LINEAGE_LIMITS.specimens);
 assert.equal(state.trials.length,LINEAGE_LIMITS.trials);
 assert.equal(addSpecimen(state,specimen('extra')),state);
 assert.equal(addTrial(state,{id:'extra-run',specimenId:'animal-0',result:run}),state);
 const storage=memory();assert(writeLineage(storage,state));
 assert.deepEqual(readLineage(storage),state);
});

test('discard invalid persisted branches and their dangling trials, not independent roots',()=>{
 const storage=memory();
 storage.setItem(LINEAGE_KEY,JSON.stringify({version:1,specimens:[specimen('valid'),specimen('dangling','none'),specimen('descendant','dangling'),specimen('other')],trials:[{id:'lost',specimenId:'dangling',result:run},{id:'kept',specimenId:'other',result:run}]}));
 const out=readLineage(storage);
 assert.deepEqual(out.specimens.map(e=>e.id),['valid','other']);
 assert.deepEqual(out.trials.map(e=>e.id),['kept']);
});

test('portable backup round-trips ancestry and replay without using browser storage',()=>{
 let s=addSpecimen(fresh(),specimen('a'));
 s=addSpecimen(s,specimen('b','a'));
 s=addTrial(s,{id:'t',specimenId:'b',result:run});
 assert.deepEqual(decodeLineage(encodeLineage(s)),s);
 assert.equal(decodeLineage(JSON.stringify({...s,specimens:s.specimens.slice(1)})),null);
 assert.equal(decodeLineage(' '.repeat(LINEAGE_LIMITS.serializedChars+1)),null);
 assert.equal(decodeLineage(JSON.stringify({...s,trials:[...s.trials,...s.trials]})),null);
});

test('removing a replay is immutable and preserves all specimens and parent links',()=>{
 let s=addSpecimen(fresh(),specimen('a'));s=addSpecimen(s,specimen('b','a'));
 s=addTrial(s,{id:'t',specimenId:'b',result:run});
 assert.equal(removeTrial(s,'unknown'),s);
 const removed=removeTrial(s,'t');
 assert.deepEqual(removed.specimens,s.specimens);
 assert.equal(removed.trials.length,0);assert.equal(s.trials.length,1);
});
