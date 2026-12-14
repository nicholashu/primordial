export const GUIDE_ENTRIES=Object.freeze([
 Object.freeze({
  title:'Build a creature',
  action:'Start in the Workshop.',
  copy:[
   'Choose a torso, head, and legs in Body. Try a different tail or back in Details. Drag the creature to see it from another angle.',
   'The Anatomy tab lets you bend the spine and place legs. None of this needs to be perfect before your first outing.',
   'Give it a name in Field Kit and choose Save to keep this design in your local collection.',
   'Choose Courses to race right away. Try one trail or run all three in Wild Circuit. Tap glowing seeds for speed, bounce on red caps and jump reefs with Space or Jump.',
  ],
 }),
 Object.freeze({
  title:'Find your first seed',
  action:'Choose Hatch to enter Flooded Burrow.',
  copy:[
   'Choose a route to move to its entrance. Turn on Assist before choosing if you want the creature to attempt the full crossing. It still has to fit or hold its footing.',
   'For manual movement, tap the ground, use the on-screen arrows, or press WASD or the arrow keys. Manual movement stops the assist. Drag the terrain to orbit without walking.',
   'Reach the glow seed to open the next habitat. With Assist off, steer through or tap all three fireflies on one route before reaching the seed to earn a new colour.',
  ],
 }),
 Object.freeze({
  title:'Build for the route',
  action:'If a route blocks you, choose Edit creature.',
  copy:[
   'Try Crouch (C on keyboard) at a low roof. If it still blocks you, lower Height in Body. For mud, try Webbed paddles in the Legs rail.',
   'Custom legs can have their own foot pieces. If changing the Legs rail does not help, open Anatomy and check the leg attachments.',
   'Choose Hatch or Continue to return. Retry assisted reuses the last blocked route. The Trail journal shows which route got you through, and lets you replay a cleared habitat.',
  ],
 }),
 Object.freeze({
  title:'Compare in Evolution Lab',
  action:'Open Evolution Lab from the Workshop or Field Kit.',
  copy:[
   'Pick a route and choose Test 3 variants. Compare each run with your current build. Replay an attempt or choose Use in Workshop to edit a variant.',
   'The expedition saves unlocks, route clears, and the current creature in this browser, not your exact position. Named creatures and saved Lab lineage and trials are separate browser-local collections.',
   'Export creatures or download a journal backup to keep a portable copy. Nothing syncs across browsers.',
  ],
 }),
]);
export function guideIndex(value){
 const n=Number(value);
 return Number.isInteger(n)?Math.max(0,Math.min(GUIDE_ENTRIES.length-1,n)):0;
}
export function attachGuide(doc=document){
 const get=id=>doc.getElementById(id), dialog=get('field-guide');
 if(!dialog||typeof dialog.showModal!=='function')return null;
 const title=get('guide-title'),copy=get('guide-copy'),status=get('guide-status');
 const prev=get('guide-prev'),next=get('guide-next'),close=get('guide-close');
 if(!title||!copy||!status||!prev||!next||!close)return null;
 let step=0,opener=null;
 function show(index,focus=false){
  step=guideIndex(index);const entry=GUIDE_ENTRIES[step];
  title.textContent=entry.title;status.textContent='Entry '+(step+1)+' of '+GUIDE_ENTRIES.length;
  const paragraph=(text,strong=false)=>{
   const p=doc.createElement('p');
   if(strong){const b=doc.createElement('strong');b.textContent=text;p.append(b);}
   else p.textContent=text;
   return p;
  };
  copy.replaceChildren(paragraph(entry.action,true),...entry.copy.map(x=>paragraph(x)));
  prev.disabled=step===0;
  next.textContent=step===GUIDE_ENTRIES.length-1?'Done':'Next';
  if(focus){dialog.scrollTop=0;title.focus({preventScroll:true});}
 }
 for(const btn of doc.querySelectorAll('[data-field-guide-open]'))btn.addEventListener('click',()=>{
  if(dialog.open)return;
  opener=btn;show(btn.dataset.fieldGuideOpen);dialog.showModal();show(step,true);
 });
 prev.addEventListener('click',()=>show(step-1,true));
 next.addEventListener('click',()=>{if(step===GUIDE_ENTRIES.length-1)dialog.close();else show(step+1,true);});
 close.addEventListener('click',()=>dialog.close());
 // Do not let WASD/Escape enter the game handler while reading; native Escape
 // still dismisses the dialog, and keyup bubbles so held movement can release.
 dialog.addEventListener('keydown',e=>e.stopPropagation());
 dialog.addEventListener('close',()=>{if(opener?.isConnected)opener.focus({preventScroll:true});opener=null;});
 return dialog;
}
if(typeof document!=='undefined')attachGuide();
