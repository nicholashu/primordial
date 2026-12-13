import {test} from 'node:test';
import assert from 'node:assert/strict';
import {attachMotionPreferences,resolveMotionPreferences} from '../dist/motion-prefs.mjs';

test('system preference defaults are independent and manual preferences override',()=>{
 assert.deepEqual(resolveMotionPreferences(),{motion:'auto',scanlines:'auto',reduced:false,scanlineIntensity:'normal'});
 assert.deepEqual(resolveMotionPreferences({osReduced:true}),{motion:'auto',scanlines:'auto',reduced:true,scanlineIntensity:'off'});
 assert.deepEqual(resolveMotionPreferences({osReduced:true,motion:'full',scanlines:'low'}),{motion:'full',scanlines:'low',reduced:false,scanlineIntensity:'low'});
 assert.equal(resolveMotionPreferences({motion:'reduced'}).reduced,true);
});

test('legacy scanline preference loads; OS updates auto mode live; explicit settings persist',()=>{
 const values=new Map([['primordial.scanlines','low']]);
 const storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};
 const body={dataset:{crt:'off'}},media=new EventTarget(),motionControl=new EventTarget(),scanlinesControl=new EventTarget();
 media.matches=false;
 const prefs=attachMotionPreferences({body,storage,media,motionControl,scanlinesControl});
 assert.deepEqual(body.dataset,{motion:'full',crt:'off',scanlines:'low'});
 media.matches=true;media.dispatchEvent(new Event('change'));
 assert.equal(body.dataset.motion,'reduced');
 assert.equal(body.dataset.scanlines,'low');
 assert.equal(scanlinesControl.value,'low');
 motionControl.value='full';motionControl.dispatchEvent(new Event('change'));
 prefs.setScanlines('auto');
 assert.equal(values.get('primordial.motion-preference'),'full');
 assert.equal(values.get('primordial.scanlines'),'auto');
 assert.deepEqual(body.dataset,{motion:'full',crt:'off',scanlines:'off'});
 prefs.destroy();
 media.matches=false;media.dispatchEvent(new Event('change'));
 assert.equal(body.dataset.scanlines,'off');
});

test('malformed and unavailable storage fall back without blocking current session',()=>{
 const body={dataset:{}},storage={getItem:()=>'<invalid>',setItem(){throw Error('blocked')}};
 const prefs=attachMotionPreferences({body,storage});
 assert.equal(prefs.get().motion,'auto');
 assert.equal(prefs.get().scanlines,'auto');
 prefs.setMotion('reduced');
 assert.equal(prefs.reduced(),true);
 prefs.setScanlines('broken');
 assert.equal(prefs.get().scanlines,'auto');
});
