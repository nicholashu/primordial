import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {coachCrossing} from '../dist/crossing-coach.mjs';
import {DEFAULT} from '../dist/creator.mjs';
import {runHeadlessTrial} from '../dist/headless.mjs';
import {startDirectorReport,addDirectorEvent,directorReportMessages,writeDirectorReport,readDirectorReport} from '../dist/director-report.mjs';
const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
test('coach tests posture before trying new anatomy',()=>{
 const r=coachCrossing(pieces,DEFAULT,{stage:0,route:'tunnel',seed:1});
 assert.equal(r.standing.passed,false);
 assert.equal(r.crouched.passed,true);
 assert.match(r.advice,/Try Crouch/);
 assert.equal(r.checked,undefined);
});
test('unsafe route edits are not promised unless measured',()=>{
 const r=coachCrossing(pieces,DEFAULT,{stage:0,route:'mud',seed:1,locks:['body','head','legs','colour']});
 assert.equal(r.standing.passed,false);assert.equal(r.win,undefined);
 assert.match(r.advice,/No tested variant/);
});
test('same-design standing and crouching report entries survive reload independently',()=>{
 const m=new Map(),db={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
 let out=startDirectorReport({stage:0,seed:1,maxTrials:8});
 out=addDirectorEvent(out,{type:'candidate',candidate:{id:'c0',label:'Wobblet'}});
 for(const [posture,crouch] of [['standing',false],['crouched',true]]){
  const result=runHeadlessTrial(pieces,DEFAULT,{stage:0,route:'tunnel',seed:1,crouch});
  out=addDirectorEvent(out,{type:'trial',candidateId:'c0',stage:0,route:'tunnel',baseline:true,heldOut:false,posture,result});
 }
 assert.equal(out.events.filter(e=>e.type==='trial').length,2);
 out=addDirectorEvent(out,{type:'end',status:'complete',trialsUsed:2,bestId:'c0'});
 assert.ok(writeDirectorReport(db,out));assert.deepEqual(readDirectorReport(db),out);
 assert.match(directorReportMessages(out).join('\n'),/Crouched: Passed/);
});
