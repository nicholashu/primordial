import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFieldFX, makeFieldMarks} from '../dist/field-fx.mjs';

function fixture(initial) {
  let stored = initial, time = 0;
  const log = [], buzz = [];
  function parameter() {
    return {value:0,setValueAtTime:(...args)=>log.push(['set',...args]),exponentialRampToValueAtTime:(...args)=>log.push(['ramp',...args])};
  }
  const ctx = {
    state:'suspended', currentTime: 3, destination:{},
    async resume() { log.push(['resume']); this.state = 'running'; },
    createGain() { return {gain:parameter(), connect(){},disconnect(){}}; },
    createOscillator() {
      return {frequency:parameter(), connect(){},disconnect(){},start:t=>log.push(['start',t]),stop:t=>log.push(['stop',t])};
    },
  };
  const options = {
    storage:{getItem:()=>stored,setItem:(_,value)=>stored=value},
    createContext:()=>{log.push(['create']);return ctx;},
    vibrate:pattern=>{buzz.push(pattern); return true;},
    now:()=>time,
  };
  return {ctx,log,buzz,options,setTime:t=>time=t,get saved(){return JSON.parse(stored);}};
}

test('silent fresh defaults never instantiate Web Audio or vibrate', async () => {
  const f = fixture('not json'), fx = makeFieldFX(f.options);
  assert.equal(fx.sound, false);
  assert.equal(fx.haptics, false);
  assert.equal(fx.play('bonk'), false);
  assert.equal(await fx.unlock(), false);
  assert.equal(fx.play('seed'), false);
  assert.deepEqual(f.log, []);
  assert.deepEqual(f.buzz, []);
});

test('restored sound requires fresh gesture; cues schedule and throttle independently', async () => {
  const f = fixture('{"sound":true}'), fx = makeFieldFX(f.options);
  assert.equal(fx.play('step'), false);
  assert.deepEqual(f.log, []);
  assert.deepEqual(await Promise.all([fx.unlock(), fx.unlock()]), [true,true]);
  assert.equal(f.log.filter(([name])=>name==='resume').length, 1);
  for (const cue of ['step','seed','bonk','mud','scree','hatch']) assert.equal(fx.play(cue), true);
  assert.equal(fx.play('hatch'), false);
  assert.equal(fx.play('constructor'), false);
  f.setTime(.5);
  assert.equal(fx.play('hatch'), true);
  assert.ok(f.log.some(([name])=>name==='stop'));
  await fx.setSound(false);
  f.setTime(1);
  assert.equal(fx.play('seed'), false);
  assert.deepEqual(f.saved, {sound:false,haptics:false,music:true});
  assert.deepEqual(f.buzz, []);
});

test('haptics independently opt in and honor restored gesture gate', async () => {
  const f = fixture(), fx = makeFieldFX(f.options);
  fx.setHaptics(true);
  assert.equal(fx.play('step'), false);
  assert.equal(fx.play('bonk'), true);
  assert.equal(fx.play('bonk'), false);
  assert.deepEqual(f.buzz, [24]);
  assert.deepEqual(f.log, []);
  const restored = makeFieldFX(f.options);
  assert.equal(restored.play('bonk'), false);
  await restored.unlock();
  assert.equal(restored.play('bonk'), true);
  restored.setHaptics(false);
  assert.equal(restored.play('mud'), false);
  assert.deepEqual(f.saved, {sound:false,haptics:false,music:true});
});

test('unsupported and denied APIs do not disrupt gameplay', async () => {
  const fx = makeFieldFX({
    storage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}},
    createContext(){throw Error('missing');}, vibrate(){throw Error('missing');},
  });
  assert.equal(await fx.setSound(true), false);
  assert.doesNotThrow(()=>fx.setHaptics(true));
  assert.equal(fx.play('hatch'), false);
});

test('marks draw deterministic footprints and outward ripples, then expire', () => {
  const marks = makeFieldMarks({limit:2}), drawAt = t => {
    const calls = [];
    marks.draw(t, {disc:(...args)=>calls.push(['disc',...args]),quad:(...args)=>calls.push(['quad',...args])});
    return calls;
  };
  marks.contact({x:99,z:0,at:0});
  marks.contact({x:1,z:2,at:0,kind:'foot'});
  marks.contact({x:0,z:0,y:.14,at:0,kind:'ripple'});
  marks.contact({x:NaN,z:0,at:0});
  assert.equal(marks.count, 2);
  assert.deepEqual(drawAt(-.1), []);
  const first = drawAt(.2), next = drawAt(.5);
  assert.equal(first.length, 10);
  assert.deepEqual(first, drawAt(.2));
  assert.deepEqual(first[0].slice(0,4), ['disc',1,.037,2]);
  assert.ok(next[0][4] < first[0][4]);
  assert.equal(first[1][1][1], .14);
  assert.ok(next[1][1][0] > first[1][1][0]);
  assert.equal(drawAt(.7).length, 1);
  assert.deepEqual(drawAt(1), []);
  marks.contact({x:0,z:0,at:2});
  marks.clear();
  assert.equal(marks.count, 0);
});

test('score schedules once per beat, changes between scenes and does not backfill a sleeping tab', async () => {
  const f = fixture(), fx = makeFieldFX(f.options);
  const count = () => f.log.filter(([name]) => name === 'start').length;
  fx.updateMusic('workshop');
  assert.equal(count(), 0);
  await fx.setSound(true);
  fx.updateMusic('workshop');
  const first = count();
  assert.ok(first >= 3);
  for (let i=0;i<45;i++) fx.updateMusic('workshop');
  assert.equal(count(), first);
  f.ctx.currentTime = 103;
  fx.updateMusic('workshop');
  assert.ok(count()-first < 8);
  const beforeField = count();
  fx.updateMusic('field');
  assert.ok(count() > beforeField);
  assert.ok(f.log.some(([name,hz]) => name==='set' && Math.abs(hz-146.83)<.01));
  fx.setMusic(false);
  const muted = count();
  fx.updateMusic('workshop');
  assert.equal(count(), muted);
  assert.equal(fx.play('splash'), true);
  assert.equal(f.saved.music,false);
  fx.setMusic(true);
  fx.updateMusic('field');
  const beforeHidden = count();
  fx.updateMusic(null);
  assert.equal(count(),beforeHidden);
  await fx.setSound(false);
  fx.updateMusic('field');
  assert.equal(count(),beforeHidden);
});
