import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const read=(name)=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
test('both pages use the cabinet library and game choice component',()=>{
 for(const name of ['index.html','course-builder.html']){
  const html=read(name);
  assert.match(html,/href="\.\/game-ui\.css"/);
  assert.match(html,/href="\.\/game-select\.css"/);
  assert.match(html,/href="\.\/typography\.css"/);
 }
 const page=read('course-builder.html');
 assert.match(page,/<input class="ui-input" type="number" id="seed-x"/);
 assert.match(page,/<button id="play-3d"[^>]+class="play-test ui-command" data-tone="primary"/);
 const css=read('game-ui.css');
 assert.match(css,/--ui-hit:44px/);
 assert.match(css,/scrollbar-gutter:stable/);
 assert.match(css,/scrollbar\{\s*width:14px/);
});
test('all game dialogs share the scroll and focus system without changing their accessible names',()=>{
 const dialogs=[...read('index.html').matchAll(/<dialog\s[^>]+>/g)].map(m=>m[0]);
 assert.equal(dialogs.length,5);
 for(const dialog of dialogs){
  assert.match(dialog,/class="[^"]*\bui-dialog\b/);
  assert.match(dialog,/aria-labelledby="[^"]+"/);
 }
 const css=read('game-ui.css');
 assert.match(css,/\):focus-visible\{\s*outline:2px solid var\(--ui-key\)/);
});

test('the Lab is a real dock action and advanced controls stay out of the default bench',()=>{
 const page=read('index.html');
 const header=page.split('<header class="console-head">')[1].split('</header>')[0];
 assert.doesNotMatch(header,/id="open-evolution-lab"/);
 const dock=page.split('<div class="game-dock">')[1].split('<section id="evolution"')[0];
 assert.match(dock,/<div class="dock-build">[\s\S]*id="open-evolution-lab"[^>]+aria-controls="evolution-lab"/);
 assert.match(page,/<details class="lab-inheritance"><summary>[^<]+<\/summary><fieldset class="lab-locks">/);
 assert.match(page,/<details class="lab-share lab-advanced"><summary>Advanced trials/);
 assert.match(page,/<p id="lab-log" class="lab-status" role="status"><\/p>/);
});
