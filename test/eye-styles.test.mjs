import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {EYE_STYLES,eyePlacements,eyeStalk} from '../dist/eye-styles.mjs';
import {PART_IDS,indexPieces,assemble} from '../dist/assembly.mjs';
import {eyeRailItems} from '../dist/picker.mjs';
import {DEFAULT,specimen} from '../dist/creator.mjs';

const data=file=>JSON.parse(readFileSync(new URL('../dist/'+file,import.meta.url)));
const pieces=indexPieces(data('parts-torsos.json'),data('parts-appendages.json'));
const palette=Array.from({length:4},()=>[.5,.5,.5]);
test('all eye options are distinct and saved recipes preserve the new styles',()=>{
 assert(EYE_STYLES.length>=8);
 for(const style of EYE_STYLES)assert.equal(specimen(JSON.parse(JSON.stringify(specimen({eyes:style})))).eyes,style);
 assert.equal(specimen({eyes:'typo'}).eyes,'Round');
 const thumbs=eyeRailItems(pieces,EYE_STYLES);
 assert.equal(new Set(thumbs.map(o=>JSON.stringify([o.vertices,o.faces]))).size,EYE_STYLES.length);
 for(const v of thumbs)assert(v.faces.every(f=>Math.max(...f.slice(0,3))<v.vertices.length));
});
test('snail stalks attach at the head and all eyes render with every stock head',()=>{
 const check=(id,style)=>{
  let n=0;
  assemble(pieces,{design:specimen({...DEFAULT,headPiece:id,eyes:style}),palette,emit:(...args)=>{
   n++;assert(args.slice(0,3).flat().every(Number.isFinite));
  }});assert(n>0,id+style);
 };
 for(const id of PART_IDS.headPiece){
  const eyes=eyePlacements(pieces.get(id).sockets,'Snail');
  assert.equal(eyes.length,2);
  assert(eyes.every(e=>e.stalk.tip[1]>e.stalk.root[1]+.24&&eyeStalk(e.stalk).faces.length>20));
  for(const style of EYE_STYLES)check(id,style);
 }
});

test('Trio’s third eye is mounted against the forehead on every head',async()=>{
 const {frontOfHead}=await import('../dist/eye-styles.mjs');
 for(const id of PART_IDS.headPiece){
  const head=pieces.get(id),[,,eye]=eyePlacements(head.sockets,'Trio',head);
  const [x,y,z]=eye.at,surface=frontOfHead(head,x,y);
  assert(Number.isFinite(surface),id);
  assert(Math.abs(z-surface)<.018,id+' third eye must sit against the forehead');
  assert(Number.isFinite(frontOfHead(head,x,y-.03)),id);
  assert(Number.isFinite(frontOfHead(head,x,y+.03)),id);
 }
});
