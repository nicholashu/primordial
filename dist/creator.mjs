import {MAX_PALETTE} from './trail-rewards.mjs';
import {normalizeRig} from './rig.mjs';
import {PART_IDS,partRecipe,partDefaults} from './assembly.mjs';
import {BODIES} from './bodies.mjs';
import {clamp} from './core.mjs';
import {EYE_STYLES} from './eye-styles.mjs';
export const COLLECTION_LIMIT=32;
export const SPECIMEN_KEY='primordial.creatures.v1';
export const FORMS=Object.freeze(BODIES.map(b=>b.name));
export const PARTS={
 eyes:EYE_STYLES,
 crest:['Lanterns','Sprouts','Fins','Antlers','Leaves','None'],
 tail:['Bud','Fin','Stinger','None'],
 marks:['Freckles','Stripe','Plain'],
};
export const WOBBLET_LOOK=Object.freeze({form:3,pal:2,eyes:'Round',crest:'Lanterns',tail:'Bud',marks:'Freckles',...partDefaults(3),backPiece:'back-none'});
export const DEFAULT=Object.freeze({...WOBBLET_LOOK,stride:.59,head:1,size:1,height:1,pigment:.55,name:'',rig:normalizeRig()});
const bounded=(v,fallback,min,max)=>Number.isFinite(v)?clamp(v,min,max):fallback;
export function specimen(raw={}){
 if(typeof raw!=='object'||raw===null||Array.isArray(raw))raw={};
 const form=Math.round(bounded(raw.form,DEFAULT.form,0,FORMS.length-1));
 const part=k=>PARTS[k].includes(raw[k])?raw[k]:DEFAULT[k];
 return {
  form,
  ...partRecipe(raw,form),
  rig:normalizeRig(raw.rig),
  pal:Math.round(bounded(raw.pal,DEFAULT.pal,0,MAX_PALETTE)),
  stride:bounded(raw.stride,DEFAULT.stride,0,1),
  head:bounded(raw.head,1,.75,1.35),
  size:bounded(raw.size,1,.75,1.25),height:bounded(raw.height,1,.75,1.3),pigment:bounded(raw.pigment,.55,0,1),
  eyes:part('eyes'),crest:part('crest'),tail:part('tail'),marks:part('marks'),
  name:typeof raw.name==='string'?raw.name.trim().slice(0,28):'',
 };
}
export function shuffleSpecimen(rand=Math.random){
 const pick=a=>a[Math.min(a.length-1,Math.floor(rand()*a.length))];
 return specimen({form:Math.min(FORMS.length-1,Math.floor(rand()*FORMS.length)),pal:Math.floor(rand()*8),stride:Math.round(rand()*100)/100,
 head:Math.round((.8+rand()*.45)*100)/100,eyes:pick(PARTS.eyes),crest:pick(PARTS.crest),tail:pick(PARTS.tail),marks:pick(PARTS.marks),
 name:pick(['Fern','Pebble','Pip','Miso','Mochi','Noodle','Glim','Flick']),...Object.fromEntries(Object.entries(PART_IDS).map(([k,v])=>[k,pick(v)]))});
}
export function readSpecimens(storage){
 try{
  const a=JSON.parse(storage.getItem(SPECIMEN_KEY)||'[]');
  return Array.isArray(a)?a.filter(item=>item&&typeof item.id==='string'&&item.design&&typeof item.design==='object').slice(0,COLLECTION_LIMIT).map(item=>({id:item.id,design:specimen(item.design)})):[];
 }catch{return [];}
}
export function saveSpecimen(storage,collection,raw,id){
 const design=specimen(raw);if(!design.name)design.name=FORMS[design.form];
 if(collection.length>=COLLECTION_LIMIT&&!collection.some(e=>e.id===id))throw new RangeError("Creature collection is full.");
 const next=[{id,design},...collection.filter(e=>e.id!==id)];
 storage.setItem(SPECIMEN_KEY,JSON.stringify(next));return next;
}
