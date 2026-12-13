import assert from 'node:assert/strict';
import test from 'node:test';
import {FIELD_PORTRAIT,fieldPortraitFraming,fieldCardPose,zoomPortraitFrame} from '../dist/field-portrait.mjs';
import {jawPoint} from '../dist/mouth.mjs';

test('field-card pose faces forward and opens the real lower jaw',()=>{
 const {yaw,mouth,width,height}=FIELD_PORTRAIT, point=[0,0,1],hinge={pivot:[0,0],max:.4};
 assert(Math.abs(yaw)<Math.PI/4);
 assert(jawPoint(point,hinge,mouth)[1]<jawPoint(point,hinge,0)[1]-.20);
 assert.deepEqual([width,height],[606,468]);
});

test('card framing centres both tall and wide silhouettes and leaves edge room',()=>{
 const view={eye:[0,0,0],right:[1,0,0],up:[0,1,0],forward:[0,0,1]};
 for(const points of [[[-.5,0,4],[1,3,5]],[[-5,-2,4],[3,1,4]],[[6,-1,3],[7,1,5]]]){
  const {scale,offset}=fieldPortraitFraming(points,view);
  const framed=points.map(([x,y,z])=>[x/z*scale[0]+offset[0],y/z*scale[1]+offset[1]]);
  for(const [x,y] of framed){assert(Math.abs(x)<.89);assert(Math.abs(y)<.86);}
  assert(Math.abs(framed[0][0]+framed[1][0])<1e-8);
  assert(Math.abs(framed[0][1]+framed[1][1])<1e-8);
 }
 assert.deepEqual(fieldPortraitFraming([[0,0,-1]],view),{scale:[1,1],offset:[0,0]});
});

test('portrait controls wrap cleanly, clamp zoom, and zoom around the same centre',()=>{
 const a=fieldCardPose({yaw:Math.PI*3.25,zoom:99});
 assert(Math.abs(a.yaw+Math.PI*.75)<1e-8);
 assert.equal(a.zoom,1.32);
 assert.equal(fieldCardPose({zoom:-1}).zoom,.72);
 assert.equal(fieldCardPose({yaw:NaN,zoom:Infinity}).zoom,1);
 const base={scale:[2,3],offset:[-.2,.3]};
 const frame=zoomPortraitFrame(base,1.2);
 assert.equal(frame.scale[0],2.4);
 assert(Math.abs(frame.offset[0]/frame.scale[0]-base.offset[0]/base.scale[0])<1e-8);
});

test('tapping the portrait cycles a pose, while dragging or scrolling never turns back into a tap',async()=>{
 const {portraitGesture}=await import('../dist/field-portrait.mjs');
 assert.equal(portraitGesture('pending',3,-4),'pending');
 assert.equal(portraitGesture('pending',12,2),'turn');
 assert.equal(portraitGesture('pending',2,12),'scroll');
 assert.equal(portraitGesture('turn',0,0),'turn');
 assert.equal(portraitGesture('scroll',0,0),'scroll');
 const {readFileSync}=await import('node:fs');
 const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
 const script=readFileSync(new URL('../dist/engine.mjs',import.meta.url),'utf8');
 assert.match(html,/id="gene-card-preview"[^>]+role="button"[^>]+aria-keyshortcuts="Enter Space"/);
 assert.doesNotMatch(html,/gene-pose-prev|gene-pose-next/);
 assert.match(script,/if\(mode==='pending'\)advanceFieldCardPose\(\)/);
 assert.match(script,/if\(e.key==='Enter'\|\|e.key===' '\).*advanceFieldCardPose\(\)/);
});
