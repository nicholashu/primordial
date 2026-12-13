// Original 8-bar score. Scale degrees and voicings are MIDI notes; null is a rest.
const themes = {
 workshop: {tempo:88, chords:[[48,55,62,63],[44,51,58,60],[51,58,62,67],[46,53,57,60],[48,55,62,63],[44,51,55,58],[41,48,55,60],[46,53,60,62]],
  leads:[[72,null,74,75,null,67,70,null],[72,null,null,67,null,65,63,null],[67,null,70,74,75,null,74,null],[69,null,67,null,65,null,62,null],[72,null,74,75,null,79,77,null],[75,null,70,null,67,null,72,null],[72,null,67,65,null,63,65,null],[70,null,69,null,65,null,62,null]]},
 field: {tempo:100, chords:[[50,57,60,65],[46,53,57,60],[53,60,64,69],[48,55,60,62],[50,57,60,65],[46,53,60,65],[43,50,57,62],[45,52,55,60]],
  leads:[[74,null,77,null,76,72,null,69],[70,null,72,77,null,76,72,null],[69,null,72,null,76,77,null,81],[79,null,76,74,null,67,72,null],[74,null,77,null,81,79,null,77],[72,null,77,76,null,72,70,null],[74,null,69,null,67,69,72,null],[76,null,72,null,69,null,67,null]]},
};
export function scoreBeat(scene, step){
 const {tempo,chords,leads}=themes[scene];
 const slot=step%8,bar=Math.floor(step/8)%chords.length,chord=chords[bar],lead=leads[bar][slot];
 const notes=[];
 if(slot===0)notes.push([chord[0],1.12,'sine',.028],[chord[1],1.18,'triangle',.013]);
 if(slot===4)notes.push([chord[0]+(bar%2?7:12),.61,'sine',.021]);
 if(slot%2===0)notes.push([chord[slot/2],.72,'sine',.022]);
 if(lead!==null)notes.push([lead,.46,'triangle',.023],[lead,.34,'sine',.007,.12]);
 return {seconds:30/tempo,notes};
}
export function makeFieldScore(){
 let scene=null,step=0,next=0,bus;
 function stop(){
  if(bus){const old=bus;try{old.gain.value=0;old.disconnect();}catch{}}
  scene=null;bus=null;step=0;
 }
 function tick(name,ctx,master,voice){
  if(name!==scene){stop();scene=name;}
  if(!name)return;
  if(!bus){bus=ctx.createGain();bus.connect(master);next=ctx.currentTime+.025;}
  // Skip wall-clock time after a suspended tab; don't dump missed notes.
  if(next<ctx.currentTime)next=ctx.currentTime+.025;
  while(next<ctx.currentTime+.17){
   const {seconds,notes}=scoreBeat(scene,step++);
   for(const [pitch,duration,type,volume,delay=0] of notes){
    const hz=440*2**((pitch-69)/12);
    voice(hz,hz,duration,next+delay,type,volume,bus,.045);
   }
   next+=seconds;
  }
 }
 return {tick,stop};
}
