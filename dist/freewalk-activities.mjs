// Three optional discovery spots. Positions and footprints stay inside the
// walking radius; these add no colliders or changes to the player's position.
export const FREEWALK_SPOTS = Object.freeze([
  Object.freeze({id:'pond', name:'Mirror Pool', x:-2.17, z:.11, rx:.68, rz:.52, reward:'Ripple Pin'}),
  Object.freeze({id:'stones', name:'Whisper Stones', x:-.71, z:-2.47, rx:.55, rz:.50, reward:'Moon Pebble'}),
  Object.freeze({id:'perch', name:'Moth Perch', x:2.06, z:1.61, rx:.51, rz:.41, reward:'Moth Badge'}),
]);
const owns = (obj,key) => Object.prototype.hasOwnProperty.call(obj,key);
const clamp = (value, min, max) => Math.max(min, Math.min(value,max));
const between = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const trait = (traits, key, floor, ceil, fallback) => clamp(between(traits[key],fallback),floor,ceil);
const near = (spot, x, z) => ((x - spot.x) / spot.rx) ** 2 + ((z - spot.z) / spot.rz) ** 2;

export function newFreewalkActivities(savedCompleted = {}) {
  const completed = {};
  for (const {id} of FREEWALK_SPOTS)
    if (savedCompleted && owns(savedCompleted,id) && savedCompleted[id] === true) completed[id] = true;
  return {active:null, feedback:null, reaction:null, justCompleted:null, completed, progress:0, enteredAt:0, celebratedUntil:0};
}

function examine(id, power, traits, distance) {
  if (id === 'pond') {
    const broad = trait(traits,'bearing',0,1.15,0) > .56;
    return {
      pace:power > .09 ? (broad ? 2.7 : 1.67) : 0,
      feedback:power > .09 ?
        broad ? 'Broad feet leave tiny rings in the water.' : 'Paddle in a little circle. The pool is shallow.' :
        'Walk through the shallows to make ripples.',
      reaction: power > .09 && !broad ? 'startle' : 'sniff',
    };
  }
  if (id === 'stones') {
    const compact = trait(traits,'height',0,3,1.7) <= 1.2 && trait(traits,'width',0,3,1.6) <= 1.35;
    return {
      pace:power < .30 ? (compact ? 1.5 : .71) : 0,
      feedback:power >= .30 ? 'Slow down near the stones to take a closer look.' :
        compact ? 'Duck down. There is something glowing in the gap.' : 'Wait here and peek in from the side.',
      reaction:power < .30 && compact ? 'duck' : 'sniff',
    };
  }
  const stable = traits.balanced === true && trait(traits,'feet',0,16,0) >= 2;
  return {
    pace:power < .19 && distance < .65 ? (stable ? 1.45 : .64) : 0,
    feedback:power >= .19 || distance >= .65 ? 'Stand still in the centre of the perch.' :
      stable ? 'Feet on both sides keep you steady. A moth is coming closer.' : 'Give it a moment to settle. The moth is curious.',
    reaction:stable ? 'sniff' : 'startle',
  };
}

export function stepFreewalkActivities(state, {x,z,power=0,traits,dt=0,t=0} = {}) {
  const seconds = clamp(between(dt),0,.25);
  const stamp = between(t);
  const p = clamp(between(power),0,1);
  const spot = Number.isFinite(x) && Number.isFinite(z) ? FREEWALK_SPOTS.find(s=>near(s,x,z) <= 1) : undefined;
  if (!spot) return state.active === null && state.justCompleted === null ? state :
    {...state, active:null, feedback:null, reaction:null, justCompleted:null, progress:0, enteredAt:stamp, celebratedUntil:0};
  const same = state.active === spot.id;
  const enteredAt = same ? state.enteredAt : stamp;
  if (state.completed[spot.id]) return {...state, active:spot.id, justCompleted:null, progress:1, enteredAt,
    reaction:same && stamp < state.celebratedUntil ? 'proud' : null, feedback:`${spot.name} discovered · ${spot.reward}`};
  const sample = examine(spot.id,p,traits ?? {},near(spot,x,z));
  // Preserve partial progress when someone pauses inside, reset after leaving.
  const progress = Math.min(1,(same ? state.progress : 0) + seconds * sample.pace);
  if (progress >= 1) return {...state, active:spot.id, progress:1, enteredAt, reaction:'proud',
    justCompleted:spot.id, feedback:`${spot.name} discovered · ${spot.reward}`,
    completed:{...state.completed,[spot.id]:true},celebratedUntil:stamp + 1.25};
  return {...state, active:spot.id, progress, enteredAt, justCompleted:null, feedback:sample.feedback,
    reaction:sample.reaction === 'startle' && stamp - enteredAt > .34 ? 'sniff' : sample.reaction};
}

const rgb = n => [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];

export function drawFreewalkActivities(state,t,{disc,orb,quad,tri} = {}) {
  t=between(t);
  const [pond,stones,perch] = FREEWALK_SPOTS;
  const {x:px,z:pz} = pond, {x:sx,z:sz} = stones, {x:lx,z:lz} = perch;
  disc?.(px,.026,pz,.71,.54,rgb(0x58776b),12);
  disc?.(px,.032,pz,.64,.46,rgb(0x53798c),12);
  const wave = (Math.sin(t*2.1)+1)*.5;
  for (const [x,z,r] of [[-.26,.12,.12],[.18,-.14,.18],[.26,.14,.08]]) {
    disc?.(px+x,.041,pz+z,.13+r*wave,.017,rgb(0x8eb6bc),6);
    disc?.(px+x,.043,pz+z,.06+r*wave,.008,rgb(0xb2d0c7),6);
  }
  const leaf = rgb(0x83a893);
  for (const [x,z,n] of [[.46,.12,.10],[-.38,-.19,.10],[-.43,-.07,.07]]) {
    disc?.(px+x,.046,pz+z,n,n*.64,leaf,6);
  }
  disc?.(sx,.027,sz,.65,.47,rgb(0x73724b),8);
  for (const s of [-1,1]) {
    orb?.(sx+s*.43,.113,sz,.17,.15,.25,rgb(s===-1?0x797287:0x848296),s*.2,0,6,4);
    orb?.(sx+s*.58,.06,sz+.17,.11,.08,.12,rgb(0x908a92),s*.4,0,5,3);
  }
  orb?.(sx,.065,sz-.17,.08,.05,.068,rgb(state.completed.stones ? 0xffdf84 : 0xc7eaa4),0,0,5,3);
  // The mostly flush top is a tiny, safe perch, not a hidden collision ledge.
  const e = (x,y,z) => [lx+x,y,lz+z];
  for (const s of [-1,1]) {
    quad?.(e(s*.51,.027,-.23),e(s*.51,.027,.23),e(s*.43,.055,.20),e(s*.43,.055,-.20),rgb(0x8f897a));
  }
  quad?.(e(-.49,.056,-.25),e(-.49,.056,.25),e(.49,.056,.25),e(.49,.056,-.25),rgb(0xa7a48a));
  disc?.(lx,.059,lz,.25,.14,rgb(0xb2aa7f),7);
  const hovering = state.active === 'perch' || state.completed.perch;
  const f = hovering ? .10+(1-state.progress)*.23 : .34;
  const mx = lx + Math.cos(t*1.5)*f, mz = lz + Math.sin(t*1.5)*f;
  const h = .30 + Math.sin(t*2.05)*.08, w = .065+Math.abs(Math.sin(t*13))*.044;
  const wing = rgb(state.completed.perch ? 0xffdfa2 : 0xd7c5a6);
  if (tri) for (const s of [-1,1]) tri([mx,h,mz-.025],[mx+s*w,h+.022,mz-.016],[mx+s*.04,h+.03,mz+.071],wing,false);
  // Completed spots gain a small, static glimmer so the reward stays visible.
  for (const spot of FREEWALK_SPOTS) if (state.completed[spot.id])
    orb?.(spot.x,.20,spot.z,.028,.043,.03,rgb(0xffdd88),0,0,4,3);
}
