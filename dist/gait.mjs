import {BODIES} from './bodies.mjs';
import {TAU,clamp} from './core.mjs';
export const TRACK_END=5.4;
export const DURATION=7;
export const TRACK=[
 {at:0,end:1.65,name:'Packed sand',grip:.92,rough:.08},
 {at:1.65,end:3.45,name:'Tidal mud',grip:.38,rough:.21},
 {at:3.45,end:TRACK_END,name:'Shell ridge',grip:.72,rough:.38},
];
export const groundAt=x=>TRACK.find(t=>x<t.end)||TRACK.at(-1);
const defaults=[.95,.41,.56,.84,.34];
const ranges=[[.65,2.8],[.23,.82],[.36,.75],[.16,.84],[.12,.89]];
function gene(v){return Object.fromEntries(['cadence','drive','duty','offset','lift'].map((k,i)=>[k,v[i]]));}
function random(seed){let n=seed>>>0;return()=>{n=Math.imul(1664525,n)+1013904223>>>0;return n/4294967296;};}
const frac=v=>v-Math.floor(v);
export function simulate(gait,{form=0,stride=.3}={}){
 if(!Number.isInteger(form)||form<0||form>=BODIES.length||!Number.isFinite(stride)||stride<0||stride>1) throw new TypeError('Invalid creature body');
 const dt=1/90, mass=BODIES[form].mass, reach=.62+stride*.8;
 const balance=BODIES[form].balance*(1-.23*stride);
 let x=0,v=0,tilt=0,omega=0,e=0,clock=0,slip=0,peakTilt=0,fallen=false;const frames=[];
 const keep=(force,left,right,over)=>frames.push({t:clock,x,v,tilt,phase:clock*gait.cadence*TAU,contactLeft:left,contactRight:right,slip:over,force,ground:groundAt(x).name});
 keep(0,0,0,0);
 for(let i=1;i<=Math.round(DURATION/dt);i++){
  clock=i*dt;const ground=groundAt(x), phase=clock*gait.cadence;
  const left=frac(phase)<gait.duty?1:0,right=frac(phase+gait.offset)<gait.duty?1:0;
  const count=left+right;
  const push=count*gait.drive*(.72+gait.cadence*.51)*reach;
  const traction=count*ground.grip*(.73+gait.lift*.47)*(1-Math.min(.36,Math.abs(tilt)*.32));
  const excess=Math.max(0,push-traction),force=Math.min(push,traction);
  const snag=ground.rough*Math.max(0,.70-gait.lift)*(.28+.65*v);
  const wobble=((left-right)*push*.8+Math.sin(phase*TAU*1.37+x*4)*snag)*.9;
  omega+=(wobble-tilt*balance*4.8-omega*(1.72-.25*stride))*dt;
  tilt+=omega*dt;
  peakTilt=Math.max(peakTilt,Math.abs(tilt));
  v=Math.max(0,v+((force-excess*.23)/mass-(.31+ground.rough*.76)*v-snag)*dt);
  x=Math.min(TRACK_END,x+v*dt);slip+=excess*dt;e+=(push*push*.72+gait.lift*.19)*dt;
  if(Math.abs(tilt)>.64){fallen=true;keep(force,left,right,excess);break;}
  if(i%3===0||x>=TRACK_END)keep(force,left,right,excess);
  if(x>=TRACK_END)break;
 }
 const finish=x>=TRACK_END;
 const score=x*100-(e*.9+slip*7+peakTilt*19)+(finish?(DURATION-clock)*12:0)-(fallen?18:0);
 return {gait,frames,distance:x,score,time:clock,energy:e,slip,peakTilt,finish,fallen};
}
export function evolve(body,seed=4641){
 const rand=random(seed), trials=[];let best=null;
 for(let gen=0;gen<6;gen++){
  const v=gen===0?defaults:Array.from(Object.values(best.gait),(p,i)=>{
   const [lo,hi]=ranges[i], scale=(hi-lo)*(.45-gen*.049);
   return clamp(p+(rand()+rand()-1)*scale,lo,hi);
  });
  // Later generations try three mutations of the current leader. Replay their best.
  const options=[simulate(gene(v),body)];
  if(gen>0)for(let i=0;i<2;i++)options.push(simulate(gene(Object.values(best.gait).map((p,k)=>{
    const [lo,hi]=ranges[k];return clamp(p+(rand()*2-1)*(hi-lo)*(.33-gen*.039),lo,hi);
  })),body));
  const trial=options.sort((a,b)=>b.score-a.score)[0];const kept=!best||trial.score>best.score;
  if(kept)best=trial;
  trials.push({...trial,gen:gen+1,kept,bestScore:best.score});
 }
 const winner=trials.reduce((a,b)=>a.score>=b.score?a:b);
 return {trials,winner,seed,body};
}
