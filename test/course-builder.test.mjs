import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {indexPieces} from '../dist/assembly.mjs';
import {BUILDER_KEY,coursePreset,normalizeCourse,readCourse,writeCourse,importCourse,exportCourse,matchingStage,inspectCourse} from '../dist/course-builder.mjs';

import {courseFromHash,courseLaunchHash} from '../dist/course-data.mjs';
import {newBurrow,routePoints,COURSE} from '../dist/burrow.mjs';

const read=x=>JSON.parse(readFileSync(new URL('../dist/parts-'+x+'.json',import.meta.url)));
const catalog=indexPieces(read('torsos'),read('appendages'));
test('exact habitat captures use physics and return contrasting creature results',()=>{
 for(let n=0;n<3;n++)assert.equal(matchingStage(coursePreset(n)),n);
 const c=inspectCourse(catalog,coursePreset());
 assert.equal(c.mode,'simulation');
 assert.deepEqual(c.rows.map(row=>row.passed),[true,false,false,true]);
 assert.match(c.rows[0].note,/Reached the seed/);
});
test('moving a marker or mixing obstacle types still runs genuine physics',()=>{
 const c=coursePreset();
 assert.equal(matchingStage({...c,spawn:{x:.1,z:3.18}}),-1);
 assert.equal(matchingStage({...c,right:'ridge'}),-1);
 const mixed=inspectCourse(catalog,{...c,right:'ridge'});
 assert.equal(mixed.custom,true);
 assert.equal(mixed.mode,'simulation');
 assert.deepEqual(mixed.rows.map(row=>row.passed),[true,true,false,false]);
 assert.match(mixed.rows[1].note,/Reached the seed/);
 const moved=inspectCourse(catalog,{...c,spawn:{x:-3,z:2}});
 assert.notEqual(moved.rows[0].note,inspectCourse(catalog,c).rows[0].note);
});
test('invalid coordinates cannot leave banks; versioned import/export and isolated local save',()=>{
 const raw={...coursePreset(),title:'<course>',right:'crosswind',spawn:{x:-20,z:0},seed:{x:20,z:12}};
 const c=normalizeCourse(raw);
 assert.ok(c.spawn.x>raw.spawn.x&&c.spawn.z>1.52&&c.seed.x<raw.seed.x&&c.seed.z<-1.66);
 assert.deepEqual(importCourse(exportCourse(c)),c);
 assert.throws(()=>importCourse('{"version":2}'));
 const db=new Map([['primordial.campaign.v1','preserve']]);
 const storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 assert.equal(writeCourse(storage,c),true);assert.ok(db.has(BUILDER_KEY));assert.deepEqual(readCourse(storage),c);
 assert.equal(db.get('primordial.campaign.v1'),'preserve');
 assert.equal(writeCourse(null,c),false);assert.deepEqual(readCourse(null),coursePreset());
});

test('sandbox link preserves duplicate lanes and relocated spawn and goal',()=>{
 const raw={...coursePreset(),title:'Test & ridge #三',left:'ridge',right:'ridge',spawn:{x:2.11,z:2.44},seed:{x:-2.13,z:-4.1}};
 const course=courseFromHash(courseLaunchHash(raw));
 assert.deepEqual(course,raw);
 assert.equal(courseFromHash('#sandbox=%E0%A4%A'),null);
 assert.equal(courseFromHash('#sandbox='+'.'.repeat(5200)),null);
 assert.equal(courseFromHash('#workshop'),null);
 const state=newBurrow(course);
 assert.equal(state.x,raw.spawn.x);
 assert.equal(state.z,raw.spawn.z);
 const l=routePoints(state,'ridge',0,course,'left'),r=routePoints(state,'ridge',0,course,'right');
 assert.equal(l[0][0],COURSE.tunnelX);
 assert.equal(r[0][0],COURSE.mudX);
 assert.deepEqual(r.at(-1),[raw.seed.x,raw.seed.z]);
});
