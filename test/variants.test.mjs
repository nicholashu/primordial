import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DEFAULT,specimen} from '../dist/creator.mjs';
import {generateVariants} from '../dist/variants.mjs';
import {burrowTraits} from '../dist/burrow.mjs';
import {indexPieces} from '../dist/assembly.mjs';

const read=kind=>JSON.parse(readFileSync(new URL('../dist/parts-'+kind+'.json',import.meta.url)));
const pieces=indexPieces(read('torsos'),read('appendages'));
const genetics=({name,...d})=>JSON.stringify(d);
const genes=entries=>entries.map(({design})=>genetics(design));
test('brief yields three deterministic designs, and different seeds vary the look',()=>{
 const options={brief:'a violet glowing creature',seed:19};
 const saved=specimen({...DEFAULT,name:'Nectar'});
 const copy=structuredClone(saved);
 const result=generateVariants(saved,options);
 assert.equal(result.length,3);
 assert.deepEqual(result,generateVariants(saved,options));
 assert.notDeepEqual(genes(result),genes(generateVariants(saved,{...options,seed:20})));
 assert.equal(new Set(genes(result)).size,3);
 assert.deepEqual(saved,copy);
 for(const {label,description,design} of result){
  assert(design.name.startsWith('Nectar '));
  assert.deepEqual(design,specimen(design));
  assert.equal(design.pal,2);
  assert(label && description);
  assert.notEqual(genetics(design),genetics(saved));
 }
});
test('locks freeze corresponding fields without reducing diversity elsewhere',()=>{
 const raw={...DEFAULT,name:'Name long enough to be reduced',pal:1,pigment:.231,marks:'Stripe',height:1.20,head:.84,tailPiece:'tail-stinger',backPiece:'back-spines'};
 const parent=specimen(raw);
 const ask={brief:'moonroot arch',locks:['head','body','colour','tail']};
 const result=generateVariants(parent,ask);
 for(const {label,design} of result){
  for(const k of ['headPiece','head','eyes','crest','form','size','height','pal','pigment','marks','tailPiece'])assert.equal(design[k],parent[k],k);
  assert(design.name.length<=28&&design.name.endsWith(label));
 }
 assert.equal(new Set(genes(result)).size,3);
});
test('custom feet and all spine edits survive even when the body may change',()=>{
 const parent=specimen({...DEFAULT,rig:{
  spine:[{id:'heel',u:0,dy:.16,radius:.84},{id:'nose',u:1,dy:-.11,radius:1.15}],
  legs:[{id:'custom',side:-1,u:.54,length:1.11,angle:.3,part:'legs-turtle',mirror:true}],
 }});
 const result=generateVariants(parent,{brief:'deep mud'});
 assert(result.some(({design})=>design.form!==parent.form));
 for(const {design,description} of result){
  assert.deepEqual(design.rig,parent.rig);
  assert.equal(design.legPiece,parent.legPiece);
  assert.equal(design.stride,parent.stride);
  assert.match(description,/Custom feet kept/);
 }
});
test('all feature locks leave genetics unchanged and say so',()=>{
 const parent=specimen({...DEFAULT,name:'Bean'});
 const result=generateVariants(parent,{brief:'ridge',locks:new Set(['body','head','legs','colour','tail','back'])});
 assert(genes(result).every(g=>g===genetics(parent)));
 assert(result.every(r=>r.description.startsWith('No editable features changed.')));
});
test('presets satisfy the actual route physics from the stock Wobblet',()=>{
 for(const [brief,route] of [['low tunnel','tunnel'],['deep mud','reeds'],['mud puddle','mud'],['narrow ridge','ridge'],['moonroot crosswind','crosswind'],['loose scree','scree']]){
  const result=generateVariants(DEFAULT,{brief});
  assert.equal(new Set(genes(result)).size,3);
  assert(result.every(({design})=>burrowTraits(pieces,design)[route]),route);
 }
});
