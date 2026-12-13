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
test('Playground lives beside Journal, not in the specimen readout',()=>{
 const h=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(h,/<div class="dock-main"><button id="wander"[^>]*>Playground<\/button><button id="hatch"/);
 assert.doesNotMatch(h,/Auto-walk|game-control-legend/);
 assert.match(h,/<div class="console-tools">[^\n]*id="fullscreen"[^\n]*id="save-specimen"[^\n]*<\/div><\/header>/);
});
