import test from 'node:test';
import assert from 'node:assert/strict';
import {COURSE,FOOTHOLDS,newBurrow,softGroundFirmness,projectedWidth,routeApproachPoints,advanceBurrow} from '../dist/burrow.mjs';
import {applyRigLegPart,resetAnatomyItemPatch} from '../dist/rig-ui.mjs';
import {specimen} from '../dist/creator.mjs';
test('route approach stops safely short of the hazard, not at the goal',()=>{
 const p=newBurrow();
 assert.deepEqual(routeApproachPoints(p,'left'),[[COURSE.tunnelX,COURSE.near+.4]]);
 assert.deepEqual(routeApproachPoints({...p,z:COURSE.far-.2},'right'),[[COURSE.mudX,COURSE.far-.43]]);
 assert.deepEqual(routeApproachPoints({...p,x:COURSE.mudX,z:0},'right'),[]);
});
test('visible footholds recover sinking while ordinary water accumulates it continuously',()=>{
 const [x,z]=FOOTHOLDS[0];
 for(const center of [COURSE.tunnelX,COURSE.mudX])assert.equal(softGroundFirmness(center+x,z),1);
 const traits=bearing=>({height:1,width:1,length:2,bearing,feet:4});
 const p={...newBurrow(),x:COURSE.mudX-.55,z,sink:.2};
 const low=advanceBurrow(p,0,0,.08,2,traits(.23));
 const mid=advanceBurrow(p,0,0,.08,2,traits(.36));
 const pad=advanceBurrow({...p,x:COURSE.mudX+x},0,0,.08,2,traits(.23));
 assert.ok(low.sink>mid.sink&&mid.sink>p.sink&&pad.sink<p.sink);
 assert.equal(projectedWidth(traits(.23),Math.PI),1);
 assert.equal(projectedWidth(traits(.23),Math.PI/2),2);
});
test('applying the same mesh to all legs keeps their placements and reset affects only selected pose',()=>{
 const a=specimen({legPiece:'legs-plank',rig:{legs:[{id:'a',u:.24,side:-1,part:'legs-plank',length:1.25,angle:.2},{id:'b',u:.76,side:1,part:'legs-web'}]}});
 const b=specimen({...a,...applyRigLegPart(a,'legs-digger')});
 assert.deepEqual(b.rig.legs.map(({part,...rest})=>rest),a.rig.legs.map(({part,...rest})=>rest));
 assert.ok(b.rig.legs.every(l=>l.part==='legs-digger'));
 assert.equal(b.legPiece,'legs-digger');
 assert.equal(applyRigLegPart(specimen(),'legs-digger').rig.legs,null);
 assert.deepEqual(resetAnatomyItemPatch('legs','legs-web'),{length:1,angle:0,part:'legs-web'});
});
