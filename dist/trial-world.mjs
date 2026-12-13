const rgb=n=>[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
const tone=colors=>colors.map(rgb);
const mix=(a,b,t)=>a+(b-a)*t;
const stone=tone([0x65464d,0x79525a,0x916362,0xab7769,0xc18a78,0x573e4c]);
const sand=tone([0xa47a70,0xb18874,0xb78e77,0x997166,0x94695f,0xa77567]);
const shade=tone([0x704a55,0x895967,0x9b656d,0x714757]);
const brass=tone([0xe2b073,0xeacd8f,0xc48370,0xf0dba6]);

/** The Trials sit on an exposed causeway carved through a ruined sandstone arena. */
export function makeTrialWorld({tri,quad,stalk,disc,orb},track){
 const valid=(Array.isArray(track)?track:[]).filter(s=>Number.isFinite(s?.at)&&Number.isFinite(s?.end)&&s.at<s.end);
 const start=valid.length?Math.min(...valid.map(s=>s.at)):-2.7;
 const end=valid.length?Math.max(...valid.map(s=>s.end)):2.7;
 const span=end-start,commands=[];
 const add=(fn,...args)=>commands.push([fn,args]);
 let seed=0x25c36b69;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const xOf=t=>mix(start,end,t);
 const pick=(list)=>list[Math.floor(rnd()*list.length)];
 // Fractured ground meets the rail without burying it. Both flanks are
 // meshed in small facets for the software fallback's depth sort.
 for(const s of [-1,1]){
  const distances=[.501,.68,1.05,1.64,2.53,3.24,4.24];
  const rows=distances.map((d,r)=>Array.from({length:16},(_,i)=>{
   const x=xOf(i/15)+(i-7.5)*.15+(i===0||i===15?0:(rnd()-.5)*.18);
   return [x,-.105+(r===0?.129:r<3?(rnd()-.5)*.06:(rnd()-.5)*.15),s*(d+(r===0?0:(rnd()-.5)*.23))];
  }));
  for(let r=0;r<rows.length-1;r++)for(let i=0;i<15;i++){
   const a=rows[r][i],b=rows[r][i+1],c=rows[r+1][i+1],d=rows[r+1][i];
   const colors=r>3?shade:sand;
   add(tri,a,b,c,pick(colors),false);add(tri,a,c,d,pick(colors),false);
  }
 }

 const block=(x,z,rx,rz,base,h,tilt=0)=>{
  const rim=[[-1,-.65],[-.63,-1],[.70,-1],[1,-.61],[1,.68],[.63,1],[-.67,1],[-1,.66]];
  const bottom=rim.map(([a,b])=>[x+a*rx,base,z+b*rz]);
  const top=rim.map(([a,b],i)=>[x+a*rx*.94+(i%2)*tilt,base+h+(a+b)*tilt*.65,z+b*rz*.89]);
  for(let i=0;i<8;i++){const k=(i+1)%8;add(quad,bottom[i],bottom[k],top[k],top[i],stone[(i+1)%stone.length],false);}
  // A pair of triangulated, angular facets across the top rather than a flat cap.
  const cent=[x+tilt*.35,base+h+.038,z];
  for(let i=0;i<8;i++)add(tri,top[i],top[(i+1)%8],cent,stone[i%3===1?3:4],false);
 };
 const outcrop=(x,z,rx,rz,h)=>{
  const ring=Array.from({length:6},(_,i)=>{
   const a=i*Math.PI/3,dx=Math.cos(a)*rx*(.79+rnd()*.27),dz=Math.sin(a)*rz*(.81+rnd()*.25);
   return [[x+dx,-.15,z+dz],[x+dx*.57,h*(.5+rnd()*.34),z+dz*.74]];
  });
  const peak=[x-rx*.10,h,z+rz*.08];
  for(let i=0;i<ring.length;i++){
   const [a,u]=ring[i],[b,v]=ring[(i+1)%ring.length];
   add(quad,a,b,v,u,stone[i%stone.length],false);
   add(tri,u,v,peak,stone[(i+2)%stone.length],false);
  }
 };
 // A distant stepped arena wall. Broken colonnades sit in front so the
 // broken shapes read as ruins rather than repetitive background mountains.
 for(let i=0;i<7;i++){
  const x=xOf((i+.12)/6.15);
  outcrop(x,-3.16-rnd()*.45,.54+rnd()*.25,.51+rnd()*.34,.80+rnd()*1.12);
 }
 for(const [t,layers] of [[-.06,3],[.15,2],[.47,1],[.62,3],[.93,2],[1.14,1]]){
  const x=xOf(t),z=-1.90-rnd()*.24;
  block(x,z,.28,.24,-.14,.21);
  for(let i=0;i<layers;i++)block(x+(rnd()-.5)*.08,z,.20+rnd()*.03,.18,.065+i*.30,.285,(rnd()-.45)*.12);
  if(layers>=3)block(x,z,.31,.25,.94,.16,.055);
 }
 // Loose stone and broken shell pieces on the shoulders; never on the lane.
 for(let i=0;i<20;i++){
  const s=i%2?1:-1,x=xOf(-.10+rnd()*1.21),z=s*(.82+rnd()*1.36);
  outcrop(x,z,.054+rnd()*.16,.058+rnd()*.13,.018+rnd()*(s>0?.11:.24));
 }

 // Warm chevrons indicate the three terrain splits. They are mounted on the
 // far bank, with a little flapping fabric and drifting ochre dust.
 const flags=valid.length?valid.map(s=>s.at):[start,start+span/3,start+span*2/3];
 flags.forEach((x,i)=>{
  const z=-.83;
  block(x,z,.13,.105,-.13,.18);
  add(stalk,[x,.04,z],[x,.68,z],.022,.016,brass[0],4);
  add(orb,x,.685,z,.039,.047,.038,brass[1],0,0,5,2);
  add(disc,x,.012,z-.16,.085,.039,shade[i%shade.length],6);
 });
 const dust=Array.from({length:14},()=>[rnd(),.14+rnd()*.54,-1.07-rnd()*1.5,rnd()]);
 return {
  backdrop(){for(const [fn,args] of commands)fn(...args);},
  effects(time){
   const t=Number.isFinite(time)?time:0;
   flags.forEach((x,i)=>{
    const z=-.83,tip=x+.27+.02*Math.sin(t*4+i),y=.54+.04*Math.sin(t*5.2+i);
    tri([x,.642,z],[x,.415,z],[tip,y,z-.07*Math.cos(t*4+i)],brass[i%brass.length],false);
    tri([x,.57,z-.001],[x,.529,z-.001],[tip-.058,y-.006,z-.01-.055*Math.cos(t*4+i)],brass[3],false);
   });
   for(const [u,y,z,p] of dust){
    const x=xOf(((u+t*(.029+p*.023))%1+1)%1),h=y+.056*Math.sin(t+u*12),k=.012+p*.013;
    tri([x-k,h,z],[x+k,h,z],[x+.03,h+k*.55,z-.018],brass[0],false);
   }
  }
 };
}
