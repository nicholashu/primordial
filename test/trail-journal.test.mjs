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
 assert.match(doc,/<header class="[^"]*\bjournal-top\b[^"]*"[\s\S]*id="expedition-close"[\s\S]*<div class="[^"]*\bjournal-scroll\b[^"]*"[\s\S]*id="expedition-entries"[\s\S]*<footer class="journal-footer"[\s\S]*id="expedition-workshop"/);
});

test('Anatomy is a permanent tab and does not hide the section bar',()=>{
 const doc=src('index.html');
 assert.match(doc,/<div class="builder-nav"[^>]*>[\s\S]*?id="rig-toggle"[^>]*data-maker-tab="anatomy"[^>]*>ANATOMY<\/button>/);
 assert.doesNotMatch(src('game.css'),/data-rig-edit=on\] #creator>\.builder-nav/);
 assert.match(src('engine.mjs'),/onExit:\(\)=>\{makerTab\('shape'\)/);
});

test('Field Guide, Modes and Compare sit above the main workshop dock',()=>{
 const doc=src('index.html');
 const body=doc.split('data-maker-panel="shape"')[1].split('data-maker-panel="details"')[0];
 const kit=doc.split('data-maker-panel="gene"')[1].split('id="rig-panel"')[0];
 assert.doesNotMatch(body,/game-modes-open|compare-crossing|data-field-guide-open/);
 assert.doesNotMatch(kit,/game-modes-open|compare-crossing|data-field-guide-open/);
 assert.match(doc,/class="game-dock"><div class="dock-utilities"[\s\S]*?data-field-guide-open[\s\S]*?id="game-modes-open"[\s\S]*?id="compare-crossing"[\s\S]*?class="dock-primary"[\s\S]*?id="wander"/);
 assert.match(doc,/data-maker-tab="gene"[^>]*aria-label="Field Kit"/);
 assert.match(kit,/aria-labelledby="field-kit-tab"/);
 assert.doesNotMatch(kit,/<h[1-6][^>]*>Field Kit<\/h[1-6]>/);
});

test('only the game scene is absolutely positioned, and comparison previews stay in flow',()=>{
 const css=src('style.css');
 assert.doesNotMatch(css,/(^|})canvas\{[^}]*position:absolute/);
 assert.match(css,/#scene\{position:absolute/);
 assert.match(src('evolution-lab.css'),/\.compare-pair canvas\{position:static/);
 assert.match(src('index.html'),/<details id="compare-changes"/);
});
