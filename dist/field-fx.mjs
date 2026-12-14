import {makeFieldScore} from './field-score.mjs';
const STORAGE_KEY = 'primordial.field-fx.v1';
// [start pitch, end pitch, seconds, offset seconds, waveform, peak gain]
const THEMES = {
  fly1: [[523, 659, .14, 0, 'sine', .085]],
  fly2: [[659, 784, .14, 0, 'sine', .085]],
  fly3: [[784, 1047, .18, 0, 'sine', .085], [1318, 1568, .16, .07, 'sine', .05]],
  bonk: [[152, 55, .18, 0, 'triangle', .18], [494, 110, .055, 0, 'sine', .07]],
  mud: [[110, 62, .08, 0, 'sine', .11], [240, 380, .07, .028, 'sine', .06]],
  scree: [[170, 102, .05, 0, 'triangle', .055], [310, 150, .035, .031, 'triangle', .045], [220, 95, .05, .055, 'triangle', .04]],
  seed: [[660, 740, .10, 0, 'sine', .10], [990, 1047, .20, .064, 'sine', .075]],
  hatch: [[262, 262, .26, 0, 'triangle', .055], [392, 392, .26, .082, 'triangle', .065], [523, 523, .35, .16, 'sine', .085]],
  step: [[185, 84, .07, 0, 'triangle', .058]],
  wetStep: [[205, 95, .096, 0, 'sine', .054],[310, 454, .047, .035, 'sine', .035]],
  splash: [[385, 105, .19, 0, 'triangle', .088],[650, 335, .062, .045, 'sine', .056],[508, 718, .10, .08, 'sine', .048]],
  chomp: [[460, 280, .067, 0, 'triangle', .071],[640, 285, .078, .10, 'triangle', .05]],
  jump: [[205, 406, .12, 0, 'triangle', .055]],
  land: [[126, 72, .11, 0, 'triangle', .062]],
};
const VIBRATIONS = {bonk: 24, mud: 12, scree: [8, 10, 8], seed: 17, hatch: [15, 45, 20], land: 11};
const GAP = {bonk: .18, mud: .16, scree: .18, seed: .095, hatch: .45, step: .082, wetStep: .12, splash: .28, chomp: .15, jump: .18, land: .18};

function read(storage) {
  try { return JSON.parse(storage?.getItem(STORAGE_KEY) || '{}') || {}; }
  catch { return {}; }
}

function defaultContext() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
  return Audio ? new Audio() : undefined;
}

export function makeFieldFX({
  storage, createContext = defaultContext,
  vibrate = pattern => globalThis.navigator?.vibrate?.(pattern) ?? false,
  now = () => (globalThis.performance?.now() ?? Date.now()) / 1000,
} = {}) {
  const saved = read(storage);
  let sound = saved.sound === true, haptics = saved.haptics === true;
  let context, pending, gesture = false, master;
  const last = new Map(), score = makeFieldScore();
  let music = saved.music !== false;
  function save() {
    try { storage?.setItem(STORAGE_KEY, JSON.stringify({sound, haptics, music})); }
    catch { /* private storage can be disabled */ }
  }
  function unlock() {
    gesture = true;
    if (!sound) return Promise.resolve(false);
    if (pending) return pending;
    try {
      context ??= createContext();
      if (!context) return Promise.resolve(false);
      if (!master) {
        const gain = context.createGain();
        gain.gain.value = sound ? .67 : 0;
        gain.connect(context.destination);
        master = gain;
      }
      if (context.state === 'running') return Promise.resolve(true);
      pending = Promise.resolve(context.resume()).then(
        () => context.state === 'running', () => false
      ).finally(() => { pending = null; });
      return pending;
    } catch { return Promise.resolve(false); }
  }
  function setSound(enabled) {
    sound = enabled === true;
    if (master) master.gain.value = sound ? .67 : 0;
    if (!sound) score.stop();
    save();
    return sound ? unlock() : Promise.resolve(false);
  }
  function setHaptics(enabled) {
    haptics = enabled === true;
    if (haptics) gesture = true;
    save();
  }
  function voice(startHz, endHz, duration, start, type, volume, bus, attack = .013) {
    try {
      const end = start + duration;
      const oscillator = context.createOscillator(), envelope = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(startHz, start);
      oscillator.frequency.exponentialRampToValueAtTime(endHz, end);
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(volume, start + attack);
      envelope.gain.exponentialRampToValueAtTime(.0001, end);
      oscillator.connect(envelope);
      envelope.connect(bus);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); };
      oscillator.start(start); oscillator.stop(end + .01);
      return true;
    } catch { return false; }
  }
  function setMusic(enabled) {
    music = enabled === true;
    if (!music) score.stop();
    save();
  }
  function updateMusic(scene) {
    if (!scene || !music || !sound || !master || context.state !== 'running') { score.stop(); return; }
    try { score.tick(scene, context, master, voice); } catch { score.stop(); }
  }
  function play(cue) {
    if (!gesture || !Object.hasOwn(THEMES, cue)) return false;
    const t = now();
    if (t - (last.get(cue) ?? -Infinity) < GAP[cue]) return false;
    let played = false;
    if (sound && master && context.state === 'running') {
      for (const [startHz, endHz, duration, delay, type, volume] of THEMES[cue]) {
        played = voice(startHz, endHz, duration, context.currentTime + delay, type, volume, master) || played;
      }
    }
    if (haptics && VIBRATIONS[cue]) {
      try { played = vibrate(VIBRATIONS[cue]) !== false || played; }
      catch { /* blocked by browser/device */ }
    }
    if (played) last.set(cue, t);
    return played;
  }
  return {get sound() { return sound; }, get haptics() { return haptics; }, get music() { return music; }, setSound, setMusic, setHaptics, play, unlock, updateMusic};
}

const LIFE = {foot: .9, ripple: .67, skid: .74, hop: .32};

export function makeFieldMarks({limit = 28} = {}) {
  const points = [];
  const max = Number.isInteger(limit) && limit >= 0 ? Math.min(limit, 96) : 28;
  function contact({x, z, at, y, kind = 'foot', strength = 1} = {}) {
    if (!Object.hasOwn(LIFE, kind) || ![x, z, at, strength].every(Number.isFinite)) return;
    if (y !== undefined && !Number.isFinite(y)) return;
    points.push({x,z,at,y:y ?? (kind === 'foot' ? .037 : .042),kind,strength: Math.max(.25, Math.min(strength, 2))});
    if (points.length > max) points.splice(0, points.length - max);
  }
  function draw(t, {disc, quad} = {}) {
    if (!Number.isFinite(t)) return;
    for (let i = points.length - 1; i >= 0; i--) {
      if (t - points[i].at >= LIFE[points[i].kind]) points.splice(i, 1);
    }
    for (const {x, z, at, y, kind, strength} of points) {
      const age = (t - at) / LIFE[kind];
      if (age < 0) continue;
      if (kind === 'foot') {
        disc?.(x, y, z, (.092 - .03 * age) * strength, (.068 - .022 * age) * strength,
          age < .5 ? [0.18,0.15,0.21] : [0.26,0.22,0.28], 8);
      } else if(kind==='hop'){
        for(let i=0;i<5;i++){
          const a=i*1.256,spread=(.13+age*.24)*strength,k=(.072-age*.048)*strength;
          disc?.(x+Math.cos(a)*spread,y+Math.sin(age*Math.PI)*.07,z+Math.sin(a)*spread,k,k*.72,age<.38?[.89,.80,.54]:[.56,.51,.38],5);
        }
      } else if(kind==='skid'){
        // A few angular stones fan out from contact, then disappear among the scree.
        const colors=[[.64,.55,.67],[.50,.45,.55],[.71,.59,.64]];
        for(let i=0;i<3;i++){
          const shift=(.04+age*.25)*strength,bob=Math.sin(age*Math.PI)*.06;
          disc?.(x+(i-1)*shift,y+bob,z+shift*(.43+i*.34),(.048-.027*age)*strength,(.026-.011*age)*strength,colors[i],4);
        }
      } else if (quad) {
        const inner = (.064 + .235 * age) * strength;
        const outer = inner + (.024 - .022 * age) * strength;
        const color = age < .5 ? [0.49,0.52,0.66] : [0.34,0.37,0.5];
        const position = (angle, r) => [x + Math.cos(angle) * r, y, z + Math.sin(angle) * r];
        for (let ray = 0; ray < 9; ray++) {
          const a = ray * Math.PI * 2 / 9, b = a + .49;
          quad(position(a,inner), position(b,inner), position(b,outer), position(a,outer), color, false);
        }
      }
    }
  }
  return {contact, draw, clear() { points.length = 0; }, get count() { return points.length; }};
}
