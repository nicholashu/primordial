import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const src=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');

test('journal cards reserve an inline thumbnail, route/caption and a load control',()=>{
 const js=src('engine.mjs'),css=src('trail-journal.css');
 assert.match(js,/variant.className='journal-build';thumb.className='journal-build-thumb'/);
 assert.match(js,/data.append\(route,title\);variant.append\(thumb,data,use\)/);
 assert.match(css,/\.journal-build-thumb canvas\s*\{\s*position:static/);
 assert.match(css,/grid-template-columns:54px minmax\(0,1fr\) auto/);
});
test('expedition navigation remains outside the scrollable records',()=>{
 const doc=src('index.html').split('<dialog id="expedition-journal"')[1].split('</dialog>')[0];
 assert.match(doc,/<header class="journal-top"[\s\S]*id="expedition-close"[\s\S]*<div class="journal-scroll"[\s\S]*id="expedition-entries"[\s\S]*<footer class="journal-footer"[\s\S]*id="expedition-workshop"/);
});

test('Anatomy is a permanent tab and does not hide the section bar',()=>{
 const doc=src('index.html');
 assert.match(doc,/<div class="builder-nav"[^>]*>[\s\S]*?id="rig-toggle"[^>]*data-maker-tab="anatomy"[^>]*>ANATOMY<\/button>/);
 assert.doesNotMatch(src('game.css'),/data-rig-edit=on\] #creator>\.builder-nav/);
 assert.match(src('engine.mjs'),/onExit:\(\)=>\{makerTab\('shape'\)/);
});
