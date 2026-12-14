import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {GUIDE_ENTRIES,guideIndex,attachGuide} from '../dist/field-guide.mjs';

function element(extra={}){
 const handlers=new Map();
 return {children:[],isConnected:true,textContent:'',disabled:false,scrollTop:0,
  addEventListener:(event,fn)=>handlers.set(event,fn),
  emit(event,data){handlers.get(event)?.(data);},
  append(...nodes){this.children.push(...nodes);},
  replaceChildren(...nodes){this.children=nodes;},
  focus(){this.didFocus=true;},...extra};
}
function fixture(){
 const ids=Object.fromEntries(['field-guide','guide-title','guide-status','guide-copy','guide-prev','guide-next','guide-close'].map(id=>[id,element()]));
 const dialog=ids['field-guide'];
 Object.assign(dialog,{open:false,showModal(){this.open=true;},close(){this.open=false;this.emit('close');}});
 const opener=element({dataset:{fieldGuideOpen:'0'}}),revisit=element({dataset:{fieldGuideOpen:'3'}});
 const root={getElementById:id=>ids[id],createElement:()=>element(),querySelectorAll:()=>[opener,revisit]};
 return {dialog,ids,root,opener,revisit};
}

test('field guide covers the requested flow and safely clamps chapter indices',()=>{
 assert.deepEqual(GUIDE_ENTRIES.map(x=>x.title),['Build a creature','Find your first seed','Build for the route','Compare in Evolution Lab']);
 assert.equal(guideIndex('3'),3);assert.equal(guideIndex(12),3);assert.equal(guideIndex(-1),0);
 assert.equal(guideIndex('not an index'),0);assert.equal(guideIndex(1.5),0);
});
test('opens from workshop, moves chapters, and restores focus on completion and close',()=>{
 const {dialog,ids,root,opener,revisit}=fixture();
 assert.equal(attachGuide(root),dialog);
 opener.emit('click');assert(dialog.open);
 assert(ids['guide-prev'].disabled);assert(ids['guide-title'].didFocus);
 for(let i=0;i<3;i++)ids['guide-next'].emit('click');
 assert.equal(ids['guide-title'].textContent,'Compare in Evolution Lab');
 assert.equal(ids['guide-next'].textContent,'Done');
 ids['guide-prev'].emit('click');
 assert.equal(ids['guide-status'].textContent,'Entry 3 of 4');
 ids['guide-next'].emit('click');ids['guide-next'].emit('click');
 assert(!dialog.open);assert(opener.didFocus);
 revisit.emit('click');assert(dialog.open);assert.equal(ids['guide-title'].textContent,'Compare in Evolution Lab');
 ids['guide-close'].emit('click');assert(revisit.didFocus);
 assert.equal(attachGuide({getElementById:()=>null}),null);
});
test('guide markup is labeled, separately loaded, and has one clear Field Kit entry point',()=>{
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 assert.match(html,/<dialog id="field-guide" aria-labelledby="guide-title" aria-describedby="guide-status"[^>]*>/);
 assert.match(html,/<link rel="stylesheet" href="\.\/field-guide\.css">/);
 assert.match(html,/<script type="module" src="\.\/field-guide\.mjs"><\/script>/);
 assert.equal([...html.matchAll(/data-field-guide-open="[03]"/g)].length,1);
});
