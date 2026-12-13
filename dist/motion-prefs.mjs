const motionKey='primordial.motion-preference';
const scanKey='primordial.scanlines';
const motions=['auto','full','reduced'];
const scans=['auto','normal','low','off'];
const valid=(value,options)=>options.includes(value)?value:'auto';

export function resolveMotionPreferences({motion='auto',scanlines='auto',osReduced=false}={}){
 motion=valid(motion,motions);scanlines=valid(scanlines,scans);
 return {
  motion,scanlines,
  reduced:motion==='reduced'||(motion==='auto'&&!!osReduced),
  scanlineIntensity:scanlines==='auto'?(osReduced?'off':'normal'):scanlines,
 };
}

export function attachMotionPreferences({body,storage,motionControl,scanlinesControl,media}={}){
 media??=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
 const read=key=>{try{return storage?.getItem(key)}catch{return null}};
 const save=(key,value)=>{try{storage?.setItem(key,value)}catch{/* Keep the setting for the current session. */}};
 let motion=valid(read(motionKey),motions),scanlines=valid(read(scanKey),scans);
 let state;
 function sync(){
  state=resolveMotionPreferences({motion,scanlines,osReduced:media?.matches});
  if(body?.dataset){
   body.dataset.motion=state.reduced?'reduced':'full';
   body.dataset.scanlines=state.scanlineIntensity;
  }
  if(motionControl)motionControl.value=state.motion;
  if(scanlinesControl)scanlinesControl.value=state.scanlines;
 }
 function setMotion(next){motion=valid(next,motions);save(motionKey,motion);sync();}
 function setScanlines(next){scanlines=valid(next,scans);save(scanKey,scanlines);sync();}
 const onMotion=()=>setMotion(motionControl.value);
 const onScanlines=()=>setScanlines(scanlinesControl.value);
 motionControl?.addEventListener('change',onMotion);
 scanlinesControl?.addEventListener('change',onScanlines);
 if(media?.addEventListener)media.addEventListener('change',sync);
 else media?.addListener?.(sync);
 sync();
 return {
  get:()=>({...state}),reduced:()=>state.reduced,setMotion,setScanlines,
  destroy(){
   motionControl?.removeEventListener('change',onMotion);
   scanlinesControl?.removeEventListener('change',onScanlines);
   if(media?.removeEventListener)media.removeEventListener('change',sync);
   else media?.removeListener?.(sync);
  },
 };
}
