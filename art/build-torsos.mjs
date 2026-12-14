// Authored low-poly torso silhouettes. Build with: node art/build-torsos.mjs
import {writeFileSync} from 'node:fs';
const TAU=2*Math.PI;
const clean=(p)=>p.map(x=>+x.toFixed(3));
const mesh=(i,label,head,tail,back,legs)=>({id:'torso-'+i,label,vertices:[],faces:[],sockets:{head,tail,back,legs}});
const both=(...xyz)=>xyz.flatMap(([x,y,z])=>[[-x,y,z],[x,y,z]]);
const point=(m,p)=>m.vertices.push(clean(p))-1;
const tri=(m,a,b,c,k)=>m.faces.push([a,b,c,k]);
const qt=(m,a,b,c,d,k,k2=k)=>{tri(m,a,b,c,k);tri(m,a,c,d,k2);};
const centerOf=(row)=>row.reduce((s,p)=>s.map((x,k)=>x+p[k]/row.length),[0,0,0]);
function outward(m,a,b,c,k,inside){
 const A=m.vertices[a],B=m.vertices[b],C=m.vertices[c],u=B.map((x,i)=>x-A[i]),v=C.map((x,i)=>x-A[i]);
 const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const facing=n.reduce((sum,x,i)=>sum+x*((A[i]+B[i]+C[i])/3-inside[i]),0);
 tri(m,a,facing<0?c:b,facing<0?b:c,k);
}
// Rings of actual points are sewn together with a textured diagonal stitch.
function loft(m,rows,shade,centers){
 const n=rows[0].length,R=rows.map(row=>row.map(p=>point(m,p))),inside=rows.map(centerOf);
 for(let j=0;j<R.length-1;j++)for(let k=0;k<n;k++){
   const q=(k+1)%n,a=R[j][k],b=R[j][q],c=R[j+1][q],d=R[j+1][k];
   const f=shade(j,k,0),g=shade(j,k,1);
   const lane=inside[j].map((x,i)=>(x+inside[j+1][i])*.5);
   if((j+k)%2===0){outward(m,a,b,c,f,lane);outward(m,a,c,d,g,lane);}
   else{outward(m,b,c,d,f,lane);outward(m,b,d,a,g,lane);}
 }
 for(const [row,rev] of [[0,true],[R.length-1,false]]){
   const center=centers?.[row===0?0:1]??rows[row].reduce((s,p)=>s.map((x,k)=>x+p[k]/n),[0,0,0]);
   const c=point(m,center);
   for(let k=0;k<n;k++){const a=R[row][k],b=R[row][(k+1)%n];outward(m,c,a,b,shade(row,k,0),inside[rev?1:R.length-2]);}
 }
}
const angles=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
const stack=(m,rows,n,shade)=>loft(m,rows.map(([y,w,l,z=0,x=0])=>angles(n,t=>[x+w*Math.cos(t),y,z+l*Math.sin(t)])),shade);
const oct=[[-.54,0],[-.93,.20],[-1,.52],[-.81,.82],[-.46,1],[.40,1],[.81,.83],[1,.53],[.9,.19],[.53,0]];
function swept(m,rows,shade){
 loft(m,rows.map(([z,lo,hi,w,c=0])=>oct.map(([x,y])=>[c+w*x,lo+(hi-lo)*y,z])),shade);
}
const paleBelow=(j,i,k)=>i<2||i>7?j%3?1:2:(i+j*3+k*2)%9===0?7:0;
const scutes=(j,i,k)=>j>=2?(i+j+k)%8<2?3:(i*3+j+k)%5===0?7:0:j===0?2:1;
const models=[];

// Frog: large smooth gular pouch, hunched rump and a pale, widening breast.
{
 const m=mesh(0,'Bogbean',[0,.98,.44],[0,.74,-.68],[0,1.12,-.18],both([.33,.74,.29],[.43,.75,-.34]));
 stack(m,[[.52,.29,.39,-.12],[.63,.46,.56,-.12],[.82,.53,.60,-.12],[1,.43,.45,-.19],[1.13,.27,.29,-.22]],10,
  (j,i,k)=>j===0?1:j===3&&(i+k)%4===0?7:i>6&&j===1?1:0);
 stack(m,[[.58,.17,.17,.34],[.69,.28,.23,.40],[.89,.29,.20,.38],[1.02,.22,.14,.34]],8,
  (j,i,k)=>i>4?1:j===1&&i%3===2?7:0);
 models.push(m);
}
// Meerkat: almost vertical standing abdomen, distinct shoulders and thin forward throat.
{
 const m=mesh(1,'Moss Sprout',[0,1.43,.22],[0,.66,-.47],[0,1.33,-.20],both([.218,.72,-.21]));
 stack(m,[[.57,.19,.23,-.23],[.67,.32,.31,-.19],[.90,.34,.29,-.16],[1.10,.24,.25,-.14],[1.31,.29,.19,-.06],[1.49,.188,.175,.10]],8,
  (j,i,k)=>i>3&&i<7?1:j===1&&i===2?7:j===4&&i%3===0?3:0);
 swept(m,[[-.34,.77,1.20,.22],[-.17,.82,1.36,.23],[.06,.95,1.50,.19],[.25,1.10,1.57,.16]],(j,i,k)=>i<3||i>7?1:0);
 models.push(m);
}
// Crab: three shield joints, square shoulders, crowned central carapace and rear flaps.
{
 const m=mesh(2,'Pond Skitter',[0,.82,.47],[0,.70,-.72],[0,1.02,-.13],both([.47,.76,.32],[.52,.72,.01],[.42,.69,-.31]));
 swept(m,[[-.74,.68,.83,.25],[-.63,.63,.91,.36],[-.46,.61,.94,.40],[-.38,.64,.91,.42]],
  (j,i,k)=>j===1?(i===4||i===5?7:0):i<2||i>7?2:3);
 swept(m,[[-.44,.59,.91,.40],[-.28,.57,1.02,.51],[.10,.56,1.09,.60],[.34,.62,.97,.54],[.48,.66,.85,.39]],
  (j,i,k)=>i<1||i>7?2:i===4&&j!==2?3:(i*3+j*k)%7===0?7:0);
 for(const mirror of [false,true]){
  const p=([x,y,z])=>point(m,mirror?[-x,y,z]:[x,y,z]);
  const a=p([.25,.73,-.55]),b=p([.43,.77,-.72]),c=p([.53,.72,-.82]),d=p([.16,.65,-.78]);
  qt(m,a,b,c,d,3,7);
 }
 models.push(m);
}
// Reference Wobblet: a deep chest pulls into a narrow throat below the head.
{
 const m=mesh(3,'Wobblet',[0,.879,.555],[0,.683,-.834],[0,1.013,-.265],both([.200,.568,.276],[.244,.574,-.553]));
 const section=[[-.43,0],[-.78,.12],[-.97,.31],[-1,.62],[-.84,.86],[-.45,1],[.46,1],[.84,.86],[1,.62],[.97,.31],[.78,.12],[.43,0]];
 const rows=[[-.971,.541,.724,.060],[-.849,.498,.889,.193],[-.620,.435,1.029,.329],[-.383,.356,1.099,.410],
 [-.121,.309,1.124,.482],[.116,.284,1.159,.520],[.266,.291,1.144,.512],
 [.384,.352,1.091,.433],[.491,.477,1.030,.286],[.587,.562,1.020,.264],[.668,.635,1.068,.225]];
 const around=section.flatMap((a,i)=>{const b=section[(i+1)%section.length],p=section[(i+section.length-1)%section.length],n=section[(i+2)%section.length];
  return [a,a.map((x,k)=>(x+b[k])*.34+(9*x+9*b[k]-p[k]-n[k])*.32/16)];});
 const ribs=rows.flatMap((a,i)=>{
  if(i===rows.length-1)return [a];
  const b=rows[i+1],p=rows[Math.max(0,i-1)],n=rows[Math.min(rows.length-1,i+2)];
  return [a,a.map((x,k)=>k===0?(x+b[k])*.5:(9*x+9*b[k]-p[k]-n[k])/16)];
 });
 loft(m,ribs.map(([z,lo,hi,w])=>around.map(([x,y])=>[w*x,lo+(hi-lo)*y,z])),
  (_j,i)=>i===0||i>=20?2:i<=2||i>=18?1:0);
 models.push(m);
}
// Tortoise: rim, smooth carapace and dark plastron are separate elements with a crown carved in pentagons.
{
 const m=mesh(4,'Glimmerback',[0,.85,.57],[0,.71,-.77],[0,1.29,-.05],both([.41,.72,.29],[.43,.72,-.43]));
 stack(m,[[.50,.33,.47,-.13],[.59,.52,.68,-.13],[.74,.60,.76,-.13],[.81,.58,.75,-.13]],12,(j,i,k)=>j===2?3:j===1?1:2);
 stack(m,[[.81,.58,.75,-.13],[.97,.52,.66,-.16],[1.13,.42,.51,-.17],[1.25,.25,.32,-.18],[1.29,.09,.14,-.18]],12,
  (j,i,k)=>j===0?3:j===3?1:((i+3*j)%5===0?7:(i+2*j+k)%5===0?1:0));
 models.push(m);
}
// Crane: asymmetric chest crest with angled keel, tapered rear, and sharply raised neck saddle.
{
 const m=mesh(5,'Reedhopper',[0,1.28,.41],[0,.94,-.73],[0,1.22,-.44],both([.21,.93,-.14]));
 const section=[[-.12,0],[-.84,.29],[-1,.70],[-.52,.88],[-.11,1],[.11,1],[.52,.88],[1,.70],[.84,.29],[.12,0]];
 const rows=[[-.83,.92,1.02,.085],[-.66,.84,1.15,.22],[-.31,.76,1.23,.31],[.01,.73,1.17,.27],[.22,.84,1.19,.19],[.35,.99,1.33,.15],[.43,1.12,1.40,.13]];
 loft(m,rows.map(([z,lo,hi,w])=>section.map(([x,y])=>[x*w,lo+(hi-lo)*y,z])),(j,i,k)=>i===0||i===9?1:(j+i+k)%8===0?7:i===4?3:0);
 models.push(m);
}
// Ray: swept diamond wings are the torso, not its limbs. Sew a narrow ridge into the center.
{
 const m=mesh(6,'Frillfin',[0,.83,.52],[0,.67,-.64],[0,.98,-.05],both([.44,.67,.07],[.39,.66,-.30]));
 const outline=[[0,.71,.76],[.26,.70,.63],[.57,.72,.33],[.90,.75,.04],[1.07,.77,-.16],[.97,.66,-.38],[.62,.68,-.33],[.27,.67,-.47],[0,.66,-.71],[-.27,.67,-.47],[-.62,.68,-.33],[-.97,.66,-.38],[-1.07,.77,-.16],[-.90,.75,.04],[-.57,.72,.33],[-.26,.70,.63]];
 const outer=outline.map(p=>point(m,p)), inner=outline.map(([x,y,z])=>point(m,[x*.43,.82+y*.06,z*.67+.02]));
 const high=point(m,[0,.99,-.04]), low=point(m,[0,.58,.04]);
 for(let i=0;i<outer.length;i++){
  const k=(i+1)%outer.length;
  const lower=[0,.46,0],upper=[0,1.08,0];
  outward(m,outer[i],outer[k],inner[k],i%3===1?3:0,lower);
  outward(m,outer[i],inner[k],inner[i],i%4===1?7:0,lower);
  outward(m,inner[i],inner[k],high,i%4===3?7:0,lower);
  outward(m,outer[k],outer[i],low,i%3?1:2,upper);
 }
 models.push(m);
}
// Pangolin: rolling barrel covered with overlapping pointed armoured scales, a collar and low belly.
{
 const m=mesh(7,'Burrowling',[0,.86,.48],[0,.69,-.86],[0,1.18,-.19],both([.39,.70,.28],[.43,.68,-.42]));
 swept(m,[[-.92,.60,.87,.16],[-.73,.53,1.00,.37],[-.44,.53,1.10,.44],[-.05,.54,1.07,.45],[.27,.59,.97,.39],[.49,.67,.88,.29]],(j,i,k)=>i<2||i>7?1:i===4?7:0);
 for(let row=0;row<4;row++)for(let c=-2;c<=2;c++){
  const z=.29-row*.273+(c%2)*.065,x=c*.164,y=1.015-Math.abs(c)*.073-(row===3?.07:0);
  const a=point(m,[x-.093,y,z+.14]),b=point(m,[x+.097,y,z+.13]),d=point(m,[x,y-.045,z-.204]),h=point(m,[x,y+.1,z-.018]);
  tri(m,a,b,h,1);tri(m,b,d,h,(row+c)%3===0?7:3);tri(m,d,a,h,(row+c+5)%2===0?3:0);
 }
 models.push(m);
}
// Dung beetle: separate paired wing covers accented by a black seam; distinct head plate and thorax.
{
 const m=mesh(8,'Pebbleback',[0,.86,.48],[0,.72,-.88],[0,1.20,-.23],both([.40,.73,.30],[.46,.73,.00],[.38,.72,-.39]));
 swept(m,[[-.94,.64,.89,.13],[-.79,.59,.964,.31],[-.42,.60,1.08,.47],[-.11,.57,1.05,.41],[.14,.61,.94,.43],[.46,.68,.91,.27]],(j,i,k)=>i<2||i>7?2:0);
 for(const s of [-1,1]){
  const rows=[[-.93,.775,1.034,.106,s*.12],[-.71,.72,1.165,.223,s*.226],[-.42,.73,1.19,.246,s*.264],[-.21,.76,1.16,.223,s*.245],[-.08,.81,1.07,.162,s*.183]];
  swept(m,rows,scutes);
 }
 swept(m,[[-.09,.59,.94,.34],[.10,.58,1.10,.46],[.27,.62,1.06,.40],[.41,.70,.979,.31]],(j,i,k)=>i===3||i===7?3:i<2||i>7?2:i===4&&j===1?7:0);
 models.push(m);
}
// Gecko: explicit shoulder and hip flare, pinched waist, climbing belly, irregular side scales.
{
 const m=mesh(9,'Skybud',[0,.928,.62],[0,.78,-.95],[0,1.14,.00],both([.39,.82,.31],[.37,.78,-.58]));
 swept(m,[[-1.0,.68,.83,.11],[-.83,.64,.965,.27],[-.57,.58,1.04,.398],[-.38,.64,1,.335],[-.11,.70,1.01,.235],[.1,.68,1.08,.31],[.31,.65,1.12,.444],[.52,.73,1.04,.30],[.64,.81,1.0,.17]],(j,i,k)=>i===0||i>7?1:((i+j*3+k)%8<=1?7:j===3&&i===4?3:0));
 // The low triangular shoulder ridge and pelvis flanges make the undulating outline legible.
 for(const s of [-1,1]){
   const a=point(m,[s*.26,.88,.09]),b=point(m,[s*.40,1.02,.32]),c=point(m,[s*.46,.85,.30]),d=point(m,[s*.36,.80,.44]);
   qt(m,a,b,c,d,3,0);
 }
 models.push(m);
}
function valid(m){
 if(!m.sockets.legs.length||m.vertices.some(v=>v.length!==3||v.some(x=>!Number.isFinite(x))))throw Error(m.id);
 for(const [a,b,c,k] of m.faces){
   if(new Set([a,b,c]).size!==3||Math.min(a,b,c)<0||Math.max(a,b,c)>=m.vertices.length||!Number.isInteger(k)||k<0||k>7)throw Error(m.id+' index');
   const [x,y,z]=m.vertices[a],A=m.vertices[b].map((v,i)=>v-[x,y,z][i]),B=m.vertices[c].map((v,i)=>v-[x,y,z][i]);
   if(Math.hypot(A[1]*B[2]-A[2]*B[1],A[2]*B[0]-A[0]*B[2],A[0]*B[1]-A[1]*B[0])<1e-7)throw Error(m.id+' zero face');
 }
}
for(const m of models)valid(m);
writeFileSync(new URL('../dist/parts-torsos.json',import.meta.url),'[\n'+models.map(m=>JSON.stringify(m)).join(',\n')+'\n]\n');
console.log(models.map(x=>[x.id,x.vertices.length,x.faces.length,x.sockets.legs.length]));

