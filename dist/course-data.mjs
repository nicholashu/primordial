import {COURSE,HABITATS,newBurrow} from './burrow.mjs';

export const BUILDER_KEY='primordial.sandbox-course.v1';
const spawn=newBurrow();
export const courseNames=Object.freeze(Object.fromEntries(HABITATS.flatMap(h=>[[h.left,h.leftName],[h.right,h.rightName]])));
export const courseHints=Object.freeze({
 tunnel:'Low and narrow enough to fit.',
 mud:'Enough supporting foot area to float.',
 ridge:'Narrow body and balanced feet.',
 reeds:'Strong foot support and at least four feet.',
 crosswind:'Very low, with enough room through the arch.',
 scree:'Grippy feet and a balanced stance.',
});
const pointDefault={spawn:{x:spawn.x,z:spawn.z},seed:COURSE.seed};
const allowed=(s)=>typeof s==='string'&&Object.hasOwn(courseNames,s);
const finite=(n,d)=>Number.isFinite(n)?n:d;
const bounded=(n,d,min,max)=>Math.max(min,Math.min(max,finite(n,d)));
const title=s=>typeof s==='string'?(s.trim().slice(0,40)||'Uncharted Crossing'):'Uncharted Crossing';
export function coursePreset(stage=0){
 const h=HABITATS[stage]??HABITATS[0];
 return {version:1,title:h.name,left:h.left,right:h.right,spawn:{...pointDefault.spawn},seed:{...pointDefault.seed}};
}
export function normalizeCourse(raw){
 const safe=raw&&typeof raw==='object'&&!Array.isArray(raw)?raw:{};
 const point=(kind,min,max)=>({
  x:bounded(safe[kind]?.x,pointDefault[kind].x,-COURSE.half+.2,COURSE.half-.2),
  z:bounded(safe[kind]?.z,pointDefault[kind].z,min,max),
 });
 return {version:1,title:title(safe.title),left:allowed(safe.left)?safe.left:'tunnel',right:allowed(safe.right)?safe.right:'mud',
  spawn:point('spawn',COURSE.near+.25,COURSE.back-.2),seed:point('seed',COURSE.front+.3,COURSE.far-.25)};
}
export function readCourse(storage){
 try{return importCourse(storage.getItem(BUILDER_KEY));}catch{return coursePreset();}
}
export function writeCourse(storage,course){
 try{storage.setItem(BUILDER_KEY,JSON.stringify(normalizeCourse(course)));return true;}catch{return false;}
}
export function importCourse(json){
 if(typeof json!=='string'||json.length>10000)throw Error('Invalid course file.');
 const c=JSON.parse(json);
 if(!c||typeof c!=='object'||c.version!==1||!allowed(c.left)||!allowed(c.right))throw Error('This is not a Primordial course (version 1).');
 return normalizeCourse(c);
}
export function exportCourse(course){return JSON.stringify(normalizeCourse(course),null,2)+'\n';}
export function matchingStage(course){
 const c=normalizeCourse(course);
 if(['spawn','seed'].some(k=>c[k].x!==pointDefault[k].x||c[k].z!==pointDefault[k].z))return -1;
 return HABITATS.findIndex(h=>c.left===h.left&&c.right===h.right);
}
const prefix='#sandbox=';
export function courseLaunchHash(course){
 return prefix+encodeURIComponent(JSON.stringify(normalizeCourse(course)));
}
export function courseFromHash(hash){
 if(typeof hash!=='string'||!hash.startsWith(prefix)||hash.length>5000)return null;
 try{return importCourse(decodeURIComponent(hash.slice(prefix.length)));}catch{return null;}
}
