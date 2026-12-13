import {specimen} from './creator.mjs';
import {describeChanges} from './build-history.mjs';
import {burrowTraits} from './burrow.mjs';

export const CHECKPOINT_KEY='primordial.last-crossing.v1';
const RESULTS=Object.freeze({high:'Blocked by clearance',wide:'Too wide',mud:'Sank in soft ground',balance:'Lost balance',grip:'Lost grip',win:'Reached the glow seed'});
const clean=(x,max)=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,max):'';
export function crossingSnapshot(raw){
 if(!raw||raw.version!==1||!Object.hasOwn(RESULTS,raw.outcome)||!raw.design||typeof raw.design!=='object'||Array.isArray(raw.design))return null;
 const habitat=clean(raw.habitat,40),route=clean(raw.route,30);
 if(!habitat)return null;
 return {version:1,habitat,route,outcome:raw.outcome,result:RESULTS[raw.outcome],crouched:raw.crouched===true,design:specimen(raw.design)};
}
export function readCrossing(storage){
 try{const raw=storage?.getItem(CHECKPOINT_KEY);return typeof raw==='string'&&raw.length<=20000?crossingSnapshot(JSON.parse(raw)):null;}catch{return null;}
}
export function writeCrossing(storage,raw){
 try{const data=crossingSnapshot(raw);if(!data||!storage)return false;storage.setItem(CHECKPOINT_KEY,JSON.stringify(data));return true;}catch{return false;}
}
export function compareBuilds(pieces,checkpoint,current){
 const previous=crossingSnapshot(checkpoint);if(!previous||!pieces)return null;
 const draft=specimen(current),oldStats=burrowTraits(pieces,previous.design),newStats=burrowTraits(pieces,draft);
 const metrics=[['Height','height'],['Width','width'],['Feet','feet'],['Weight spread','bearing'],['Grip','grip']].map(([label,key])=>{
  const format=key==='feet'?String:x=>x.toFixed(2);
  return {label,previous:format(oldStats[key]),current:format(newStats[key])};
 });
 return {previous,draft,metrics,changes:describeChanges(previous.design,draft,{pieces})};
}
