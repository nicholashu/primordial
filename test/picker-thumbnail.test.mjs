import test from 'node:test';
import assert from 'node:assert/strict';
import {inkBounds,centerThumbnail} from '../dist/picker-thumbnail.mjs';
import {readFileSync} from 'node:fs';

test('center attached-part art from painted alpha with no change in scale',()=>{
 const width=12,height=10,data=new Uint8ClampedArray(width*height*4);
 assert.equal(inkBounds(data,width,height),null);
 for(let y=4;y<=7;y++)for(let x=7;x<=10;x++)data[(y*width+x)*4+3]=255;
 data[3]=9; // Ignore visually transparent antialiasing.
 assert.deepEqual(inkBounds(data,width,height),{left:7,right:10,top:4,bottom:7});
 const image={data};let put;
 centerThumbnail({canvas:{width,height},getImageData:()=>image,clearRect:()=>{},putImageData:(...args)=>put=args});
 assert.deepEqual(put,[image,-3,-1]);
});
test('Playground is primary and course controls live in Experimental',()=>{
 const h=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(h,/<div class="dock-main"><button id="wander"[^>]*data-tone="primary"[^>]*>Playground<\/button>/);
 const dock=h.split('class="game-dock"')[1].split('<section id="evolution"')[0];
 assert.doesNotMatch(dock,/id="(?:wild-open|hatch)"/);
 assert.match(dock,/>Experimental<\/button>/);
 const menu=h.split('<dialog id="game-modes"')[1].split('</dialog>')[0];
 for(const id of ['hatch','mode-wild','mode-jumpyard','mode-gait','mode-expedition','course-builder.html'])assert.ok(menu.includes(id));
 assert.doesNotMatch(h,/Auto-walk|game-control-legend/);
 assert.match(h,/<div class="console-tools">[^\n]*id="fullscreen"[^\n]*id="save-specimen"[^\n]*<\/div><\/header>/);
});

test('eye picker uses the creature meshes, displays a single eye for Cyclops, and Body has no colour controls',async()=>{
 const {readFileSync}=await import('node:fs');
 const {eyeRailItems}=await import('../dist/picker.mjs');
 const read=file=>readFileSync(new URL('../dist/'+file,import.meta.url),'utf8');
 const parts=new Map(JSON.parse(read('parts-appendages.json')).map(p=>[p.id,p]));
 const eyes=eyeRailItems(parts,['Round','Slit','Sleepy','Cyclops']);
 assert.deepEqual(eyes.map(e=>e.label),['Round','Slit','Sleepy','Cyclops']);
 assert.equal(eyes[0].faces.length,eyes[3].faces.length*2);
 assert.notEqual(eyes[1].faces.length,eyes[2].faces.length);
 assert(eyes.every(e=>e.faces.every(f=>Math.max(...f.slice(0,3))<e.vertices.length)));
 const html=read('index.html'),body=html.split('data-maker-panel="shape"')[1].split('data-maker-panel="details"')[0];
 assert.match(body,/class="piece-choice" id="eye-piece"/);
 assert.doesNotMatch(body,/colours|eye-options/);
 assert.equal((html.match(/id="full-colours"/g)??[]).length,1);
});

test('Antennae use a visual part rail with every authored crest available',async()=>{
 const {readFileSync}=await import('node:fs');
 const {PARTS}=await import('../dist/creator.mjs');
 const read=f=>readFileSync(new URL('../dist/'+f,import.meta.url),'utf8');
 const parts=JSON.parse(read('parts-appendages.json'));
 assert(PARTS.crest.every(label=>parts.some(part=>part.id==='crest-'+label.toLowerCase())));
 assert.match(read('index.html'),/id="crest-piece-options" role="group" aria-label="Antenna choices"/);
 assert.doesNotMatch(read('index.html'),/data-part="crest"/);
 assert.match(read('engine.mjs'),/'crest-piece':'crest'/);
});
