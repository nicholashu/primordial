import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evolve,groundAt,TRACK_END} from '../dist/gait.mjs';
test('fixed seed and chosen body are reproducible',()=>{const body={form:0,stride:.3};assert.deepEqual(evolve(body),evolve(body));assert.notEqual(evolve(body).winner.score,evolve({form:1,stride:.8}).winner.score)});
test('six generations select survivors rather than inventing scores',()=>{const r=evolve({form:0,stride:.3});assert.equal(r.trials.length,6);assert.equal(r.winner.score,Math.max(...r.trials.map(x=>x.score)));assert.ok(r.trials.every((x,i,a)=>!i||x.bestScore>=a[i-1].bestScore));assert.ok(r.winner.score>r.trials[0].score)});
test('recorded physical samples stay within course limits',()=>{for(let form=0;form<4;form++)for(const stride of [0,.3,1])for(const r of evolve({form,stride}).trials){assert.ok(r.frames.length>3);assert.ok(r.frames.every(s=>Number.isFinite(s.v)&&s.x>=0&&s.x<=TRACK_END));assert.equal(r.frames.at(-1).x,r.distance);assert.equal(r.finish,r.distance===TRACK_END)}});
test('track crosses physically different surfaces',()=>{assert.notEqual(groundAt(.5).grip,groundAt(2).grip);assert.notEqual(groundAt(2).rough,groundAt(5).rough)});
test('rejects non-numeric configuration instead of scoring NaN',()=>{assert.throws(()=>evolve({form:0,stride:{value:'30'}}),/Invalid creature body/)});

test('all ten body ids work in the evolution track',()=>{
 for(let form=0;form<10;form++){
  const runs=evolve({form,stride:.57},2026).trials;
  assert.equal(runs.length,6);
  assert.ok(runs.every(r=>Number.isFinite(r.score)));
 }
});
