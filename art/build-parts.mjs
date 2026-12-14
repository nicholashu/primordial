import {writeFileSync} from 'node:fs';
const t=Math.PI*2, out=[];
function piece(id,label,kind,sockets={}){
 const q={id,label,kind,vertices:[],faces:[],sockets};
 out.push(q);return q;
}
function surface(q,rings,mat){
 const n=rings[0].length;
 const offset=q.vertices.length;q.vertices.push(...rings.flat().map(v=>v.map(x=>+x.toFixed(4))));
 const tri=(a,b,c,k)=>q.faces.push([a+offset,b+offset,c+offset,k]);
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){
  const k=(i+1)%n,a=j*n+i,b=(j+1)*n+i,c=(j+1)*n+k,d=j*n+k;
  const m=typeof mat==='function'?mat(i,j):mat;
  if((i+j)%2){tri(a,b,d,m);tri(b,c,d,m);}else{tri(a,b,c,m);tri(a,c,d,m);}
 }
 for(const j of [0,rings.length-1])for(let i=1;i<n-1;i++)tri(j*n,j*n+i,j*n+i+1,typeof mat==='function'?mat(i,j):mat);
}
const rim=[[-.54,0],[-.89,.16],[-1,.47],[-.82,.80],[-.47,1],[.46,1],[.82,.80],[1,.47],[.89,.16],[.54,0]];
const prism=[[-.80,-1],[.8,-1],[1,-.8],[1,.8],[.8,1],[-.8,1],[-1,.8],[-1,-.8]];
function jaw(q,rows,m=0){
 surface(q,rows.map(([z,low,high,w,roll=0])=>rim.map(([x,y])=>[x*w,low+(high-low)*y,z-roll*(y-.5)])),(i,j)=>[0,1,8,9].includes(i)?(j<2?2:1):m);
 return q;
}
// Two separate lips and a real dark palate, cut from the same authored head rings.
function hingedJaw(q,rows,{line=.32,hinge=.10,angle=.40}={},m=0){
 const left=[],right=[],upper=[],lower=[];
 // Curl the corners up and round off the centre of the snout. Both lips share this cut.
 const [end,lo,hi,width]=rows.at(-1),beak=q.id==='head-crane';
 if(!beak)rows=[...rows,[end+.023,lo+.002,hi-.009,width*.42]];
 for(const [index,[z,low,high,w,roll=0]] of rows.entries()){
  const at=([x,y])=>[x*w,low+(high-low)*y,z-roll*(y-.5)];
  const j=line<.47?1:2, [ax,ay]=rim[j],[bx,by]=rim[j+1],x=ax+(bx-ax)*(line-ay)/(by-ay);
  const lift=beak?0:([-.011,.008,.023,.007][rows.length-index-1]??0);
  const seam=line+lift/(high-low);
  const l=at([x,seam]),r=at([-x,seam]);left.push(l);right.push(r);
  // Keep the side of the muzzle above the lifted edge on shallow heads.
  const brow=rim.slice(j+1,9-j).map(([x,y])=>at([x,Math.max(y,seam+.057)]));
  upper.push([l,...brow,r]);
  lower.push([r,...rim.slice(9-j).map(at),...rim.slice(0,j+1).map(at),l]);
 }
 surface(q,upper,i=>i===upper[0].length-1?5:m);
 const start=q.vertices.length;
 surface(q,lower,(i,j)=>i===lower[0].length-1?5:beak?4:j<2?2:1);
 // Tongue: a small scalloped highlight sitting on the lower palate.
 const i=rows.length-2,a=left[i-1],b=right[i-1],c=left[i],d=right[i];
 const p=(u,v,lift=.005)=>a.map((x,k)=>{
  const h=x+(b[k]-x)*u,j=c[k]+(d[k]-c[k])*u;
  return +(h+(j-h)*v+(k===1?lift:0)).toFixed(4);
 });
 const tongue=[[.37,.19],[.63,.19],[.71,.58],[.62,.89],[.50,.94],[.38,.89],[.29,.58]];
 poly(q,[p(.5,.55,.014),...tongue.map(([u,v])=>p(u,v))],tongue.map((_,i)=>[0,i+1,(i+1)%tongue.length+1,3]));
 const near=rows.reduce((a,b)=>Math.abs(b[0]-hinge)<Math.abs(a[0]-hinge)?b:a);
 q.jaw={start,end:q.vertices.length,max:angle,pivot:[+(near[1]+(near[2]-near[1])*line).toFixed(4),hinge]};
 return q;
}
function foot(q,rows,choice=0){
 surface(q,rows.map(([x,y,z,w,d])=>prism.map(([u,v])=>[x+u*w,y,z+v*d])),(i,j)=>j>rows.length-3?choice:i===0||i===6?7:0);return q;
}
function tip(q,a,b,ra,rb,m=0,n=6){
 const [dx,dy,dz]=b.map((v,i)=>v-a[i]),l=Math.hypot(dx,dy,dz)||1,d=[dx/l,dy/l,dz/l],ref=Math.abs(d[1])>.88?[1,0,0]:[0,1,0];
 const cross=(v,w)=>[v[1]*w[2]-v[2]*w[1],v[2]*w[0]-v[0]*w[2],v[0]*w[1]-v[1]*w[0]];
 const u=cross(d,ref),v=cross(d,u);
 surface(q,[[a,ra],[b,rb]].map(([p,r])=>Array.from({length:n},(_,i)=>p.map((x,k)=>x+r*(u[k]*Math.cos(i*t/n)+v[k]*Math.sin(i*t/n))))),m);
}
function egg(q,center,radii,m=0,n=8,l=5){
 const [x,y,z]=center,[a,b,c]=radii;
 surface(q,Array.from({length:l+1},(_,j)=>Array.from({length:n},(_,i)=>{
  const u=j*Math.PI/l,v=i*t/n, s=Math.max(.002,Math.sin(u));
  return [x+a*s*Math.cos(v),y+b*Math.cos(u),z+c*s*Math.sin(v)];
 })),m);
}
function poly(q,points,faces){const j=q.vertices.length;q.vertices.push(...points);q.faces.push(...faces.map(([a,b,c,k])=>[a+j,b+j,c+j,k]));}
const layout=(x,y,z,gaze,aY,aZ,mid)=>({eye:[x,y,z],gaze,antenna:[.15,aY,aZ],mid});
// These supports belong to the two side eyes. A cyclops has a smooth brow instead.
function pairedSockets(q,build){
 const start=q.vertices.length;
 for(const side of [-1,1])build(side);
 q.pairedSockets=[start,q.vertices.length];
}
// Project the artist's face details onto the actual mesh; expressions stay with every head swap.
function facialSurface(q,baseCount=q.faces.length){
 const v=q.vertices;const base=q.faces.slice(0,baseCount);
 return (x,y,angle=0,lift=.009)=>{
  const c=Math.cos(angle),s=Math.sin(angle); let front=-Infinity;
  for(const [ia,ib,ic] of base){
   const [a,b,d]=[ia,ib,ic].map(i=>{const [x,y,z]=v[i];return [c*x-s*z,y,s*x+c*z];});
   const den=(b[1]-d[1])*(a[0]-d[0])+(d[0]-b[0])*(a[1]-d[1]);
   if(Math.abs(den)<1e-8)continue;
   const u=((b[1]-d[1])*(x-d[0])+(d[0]-b[0])*(y-d[1]))/den;
   const w=((d[1]-a[1])*(x-d[0])+(a[0]-d[0])*(y-d[1]))/den;
   if(u>=-1e-6&&w>=-1e-6&&u+w<=1+1e-6)front=Math.max(front,a[2]*u+b[2]*w+d[2]*(1-u-w));
  }
  if(!Number.isFinite(front))return null;
  return [c*x+s*(front+lift),y,-s*x+c*(front+lift)];
 };
}
function stamp(q,sample,x,y,rx,ry,angle,slot){
 const m=sample(x,y,angle,.006);if(!m)return;
 const shell=Array.from({length:8},(_,i)=>sample(x+rx*Math.cos(i*t/8),y+ry*Math.sin(i*t/8),angle,.006));
 for(let i=0;i<shell.length;i++){
  const a=shell[i],b=shell[(i+1)%shell.length];
  if(a&&b)poly(q,[m,a,b],[[0,1,2,slot]]);
 }
}
function happy(q,{width,cheekY,cheekX,cheekR=.038,noseY,freckles=false,tilt=.53}){
 const sample=facialSurface(q);
 for(const s of [-1,1]){
  stamp(q,sample,s*cheekX,cheekY,cheekR*1.23,.024,s*tilt,8);
  if(freckles){
   stamp(q,sample,s*(cheekX+.022),cheekY+.031,.011,.009,s*tilt,6);
   stamp(q,sample,s*(cheekX-.013),cheekY+.035,.008,.007,s*tilt,6);
  }
  if(noseY!=null)stamp(q,sample,s*width*.29,noseY,.011,.009,0,9);
 }
}

let q=piece('head-wedge','Lantern wedge','head',layout(.281,.296,.415,.51,.401,.249,[0,.296,.586]));
hingedJaw(q,[[-.26,-.33,.079,.25],[-.071,-.23,.245,.29],[.15,-.037,.423,.32],[.322,.006,.442,.363],[.470,.018,.365,.353],[.609,.023,.267,.317,.024],[.720,.051,.176,.265,.026],[.733,.070,.149,.216,.020]],{line:0.39,hinge:0.27,angle:0.49});
happy(q,{width:.225,cheekY:.172,cheekX:.011,cheekR:.047,noseY:.144,freckles:true,tilt:.54});
q=piece('head-frog','Tree frog','head',layout(.313,.296,.300,.39,.392,.185,[0,.328,.47]));
hingedJaw(q,[[-.195,-.167,.21,.24],[-.023,-.133,.326,.36],[.176,-.105,.371,.437],[.347,-.088,.314,.394],[.469,-.068,.216,.321],[.521,-.047,.166,.224]],{line:0.38,hinge:0.08,angle:0.45});
pairedSockets(q,s=>egg(q,[s*.335,.272,.208],[.124,.142,.142],0,9,5));
happy(q,{width:.252,cheekY:.126,cheekX:.090,cheekR:.046,noseY:.146,tilt:.49});
q=piece('head-crab','Crab claws','head',layout(.233,.301,.32,.29,.216,.14,[0,.22,.391]));
hingedJaw(q,[[-.23,-.14,.21,.29],[.075,-.11,.248,.365],[.265,-.086,.215,.362],[.384,-.071,.157,.304],[.417,-.047,.109,.241]],{line:0.44,hinge:0.12,angle:0.34},0);
pairedSockets(q,s=>tip(q,[s*.205,.191,.203],[s*.236,.312,.302],.057,.034,0));
for(const s of [-1,1]){
 // A little two-fingered claw on each cheek, flattened in depth and clear of the mouth.
 const claw=[[-.037,-.030],[.022,-.049],[.080,-.028],[.105,.012],[.083,.038],[.045,.015],[.040,.055],[-.005,.058],[-.040,.029]];
 surface(q,[[-.039,.83],[.018,1],[.058,.80]].map(([z,k])=>claw.map(([x,y])=>[s*(.333+x*k),.043+y*k,.293+z+x*.17])),(i,j)=>j===0?2:i<3?1:3);
}
happy(q,{width:.19,cheekY:.106,cheekX:.09,cheekR:.029,tilt:.49});
q=piece('head-crane','Crane beak','head',{...layout(.186,.353,.322,.42,.414,.14,[0,.388,.293]),antenna:[.105,.414,.14]});
// Square chick cheeks with a long, straight, tapered crane beak and an independent lower jaw.
jaw(q,[[-.20,-.144,.252,.185],[-.043,-.092,.406,.240],[.157,-.013,.458,.276],[.277,.028,.415,.250],[.355,.085,.309,.177]]);
hingedJaw(q,[[.303,.105,.291,.160],[.403,.092,.277,.145],[.550,.101,.226,.108,.010],[.703,.111,.188,.066,.012],[.816,.120,.156,.027,.009],[.839,.126,.143,.012,.005]],{line:0.44,hinge:0.34,angle:0.29},4);
happy(q,{width:.162,cheekY:.196,cheekX:.016,cheekR:.034,tilt:.54});
q=piece('head-axolotl','Axolotl gills','head',layout(.28,.185,.301,.37,.272,.204,[0,.208,.461]));
hingedJaw(q,[[-.237,-.129,.184,.248],[-.061,-.121,.253,.351],[.156,-.105,.287,.404],[.322,-.061,.243,.391],[.474,-.042,.153,.289],[.511,-.023,.115,.224]],{line:0.37,hinge:0.12,angle:0.44},1);
for(const s of [-1,1])for(let i=0;i<3;i++){
 const a=[s*.29,.069+i*.085,.024],b=[s*(.51+i*.031),.014+i*.177,-.11-i*.038];
 tip(q,a,b,.042,.020,3,5);
 for(let k=0;k<3;k++){
  const f=(k+1)/4,u=a.map((x,j)=>x+(b[j]-x)*f);
  tip(q,u,[u[0]+s*.13,u[1]+.077,u[2]-.055],.020,.007,3,5);
 }
}
happy(q,{width:.235,cheekY:.084,cheekX:.052,cheekR:.043,freckles:true});
q=piece('head-pangolin','Pangolin shovel','head',{...layout(.186,.245,.273,.42,.359,.106,[0,.299,.326]),antenna:[.118,.350,.102]});
// A squared, stepped brow slopes into a short tapered muzzle rather than a long spike.
hingedJaw(q,[[-.229,-.177,.284,.233],[-.069,-.139,.364,.293],[.114,-.099,.382,.306],[.260,-.080,.337,.268],[.385,-.060,.221,.198,.052],[.482,-.049,.146,.131,.034],[.521,-.032,.115,.094,.020]],{line:0.37,hinge:0.225,angle:0.40},0);
happy(q,{width:.160,cheekY:.105,cheekX:.023,cheekR:.040,freckles:true,tilt:.50});
const pangolinFace=facialSurface(q);
stamp(q,pangolinFace,0,.078,.045,.024,0,9);
q=piece('head-gecko','Gecko eyes','head',layout(.313,.249,.315,.39,.36,.149,[0,.30,.48]));
hingedJaw(q,[[-.174,-.205,.259,.267],[.019,-.135,.338,.391],[.217,-.099,.326,.427],[.399,-.066,.241,.369],[.517,-.043,.163,.265],[.547,-.026,.121,.183]],{line:0.37,hinge:0.12,angle:0.45});
pairedSockets(q,s=>egg(q,[s*.324,.231,.244],[.132,.124,.133],0,9,5));
happy(q,{width:.237,cheekY:.105,cheekX:.076,cheekR:.041,noseY:.137,freckles:true,tilt:.52});
q=piece('head-beetle','Beetle mandibles','head',layout(.207,.224,.28,.35,.34,.11,[0,.27,.43]));
hingedJaw(q,[[-.17,-.13,.27,.20],[.05,-.12,.34,.29],[.29,-.09,.27,.322],[.48,-.073,.16,.23]],{line:0.34,hinge:0.12,angle:0.44},7);
for(const s of [-1,1]){
 tip(q,[s*.182,.023,.37],[s*.36,.005,.56],.091,.08,2);
 tip(q,[s*.36,.005,.56],[s*.126,-.014,.811],.08,.027,4);
 tip(q,[s*.126,-.014,.811],[s*.055,-.011,.69],.027,.007,1);
}
happy(q,{width:.153,cheekY:.071,cheekX:.087,cheekR:.027,tilt:.55});
q=piece('head-tortoise','Tortoise beak','head',layout(.202,.208,.39,.39,.33,.19,[0,.25,.57]));
hingedJaw(q,[[-.26,-.17,.17,.17],[.06,-.132,.228,.211],[.31,-.085,.29,.275],[.47,-.071,.29,.258],[.61,-.054,.215,.181],[.66,-.033,.102,.118]],{line:0.46,hinge:0.25,angle:0.43},0);
happy(q,{width:.153,cheekY:.085,cheekX:-.031,cheekR:.031,noseY:.136,tilt:.49});
q=piece('head-meerkat','Meerkat ears','head',{...layout(.18,.272,.315,.38,.425,.133,[0,.337,.381]),antenna:[.083,.425,.133]});
// Broad cheek squares under the eyes, with a short two-step muzzle and seated side ears.
hingedJaw(q,[[-.210,-.170,.308,.230],[-.045,-.143,.438,.280],[.128,-.109,.457,.285],[.277,-.081,.404,.267],[.387,-.045,.260,.205,.039],[.468,-.027,.162,.146,.030],[.495,-.015,.125,.109,.020]],{line:0.38,hinge:0.21,angle:0.39});
for(const s of [-1,1]){
 egg(q,[s*.237,.389,.057],[.091,.103,.064],0,8,4);
 egg(q,[s*.246,.405,.107],[.055,.061,.022],1,8,4);
}
happy(q,{width:.151,cheekY:.122,cheekX:.013,cheekR:.039,tilt:.51});
const meerkatFace=facialSurface(q);
stamp(q,meerkatFace,0,.092,.050,.024,0,9);

foot(piece('legs-plank','Square feet','legs'),[[0,1,0,.141,.182],[.051,.70,-.045,.141,.148],[.133,.35,.014,.114,.122],[.172,.056,.133,.112,.145],[.172,.031,.133,.111,.143]]);
foot(piece('legs-web','Webbed paddles','legs'),[[0,1,0,.187,.166],[.13,.61,-.13,.167,.163],[.20,.27,-.14,.102,.116],[.26,.05,.08,.208,.244],[.26,.031,.08,.205,.242]],1);
foot(piece('legs-stilt','Crane stilts','legs'),[[0,1,0,.106,.145],[.06,.73,-.128,.084,.095],[.16,.43,-.145,.050,.050],[.15,.10,-.020,.051,.062],[.15,.03,.08,.055,.093]],4);
foot(piece('legs-crab','Jointed crab legs','legs'),[[0,1,0,.101,.106],[.31,.90,-.015,.103,.105],[.44,.67,.064,.068,.078],[.60,.24,.125,.064,.064],[.67,.03,.22,.062,.068]],3);
foot(piece('legs-gecko','Gecko toe pads','legs'),[[0,1,0,.176,.158],[.18,.63,-.13,.133,.106],[.244,.33,-.06,.09,.110],[.27,.03,.01,.092,.102]]);
q=out.at(-1);for(let i=-1;i<2;i++){tip(q,[.25+i*.061,.043,.041],[.27+i*.092,.039,.21-Math.abs(i)*.04],.033,.032,1,5);egg(q,[.27+i*.092,.039,.21-Math.abs(i)*.04],[.045,.036,.049],1,5,3);}
foot(piece('legs-digger','Heavy digging claws','legs'),[[0,1,0,.167,.174],[.107,.69,-.117,.163,.159],[.164,.36,-.093,.146,.124],[.20,.057,.046,.168,.181],[.20,.031,.048,.164,.177]]);
q=out.at(-1);for(let i=-1;i<2;i++)tip(q,[.20+i*.077,.058,.18],[.20+i*.10,.035,.268],.044,.010,6,4);
foot(piece('legs-pads','Soft climbing pads','legs'),[[0,1,0,.110,.121],[.102,.68,-.081,.111,.13],[.104,.28,-.09,.084,.095],[.166,.081,.063,.155,.154],[.166,.030,.069,.116,.15]],1);
foot(piece('legs-turtle','Stout tortoise legs','legs'),[[0,1,0,.151,.156],[.126,.74,-.063,.135,.13],[.132,.36,-.072,.102,.097],[.184,.031,.022,.134,.15]],2);

piece('tail-none','None','tail');
q=piece('tail-bud','Tail bud','tail');tip(q,[0,0,0],[0,-.059,-.23],.136,.096,0,7);tip(q,[0,-.059,-.23],[0,.005,-.41],.096,.050,7,6);
q=piece('tail-fin','Ray fan','tail');tip(q,[0,0,0],[0,.015,-.24],.114,.070,0);poly(q,[[0,.015,-.20],[-.34,.062,-.58],[-.13,-.02,-.55],[0,.02,-.43],[.13,-.02,-.55],[.34,.062,-.58],[0,.115,-.40]],[[0,1,6,3],[1,2,6,2],[2,3,6,7],[3,4,6,7],[4,5,6,2],[5,0,6,3]]);
q=piece('tail-stinger','Curled stinger','tail');tip(q,[0,0,0],[0,.11,-.29],.111,.080,0);tip(q,[0,.11,-.29],[0,.37,-.43],.080,.051,7);tip(q,[0,.37,-.43],[0,.53,-.37],.051,.015,3);
q=piece('tail-gecko','Gecko whip','tail');tip(q,[0,0,0],[0,-.048,-.28],.136,.11,0,7);tip(q,[0,-.048,-.28],[-.13,-.13,-.56],.11,.074,7);tip(q,[-.13,-.13,-.56],[-.26,-.052,-.79],.074,.043,3);tip(q,[-.26,-.052,-.79],[-.23,-.015,-.96],.043,.010,3);
q=piece('tail-armour','Armoured club','tail');tip(q,[0,0,0],[0,-.015,-.29],.11,.085,0);tip(q,[0,-.015,-.29],[0,.035,-.56],.085,.055,2);egg(q,[0,.032,-.58],[.161,.102,.148],7,8,4);

piece('back-none','None','back');
q=piece('back-spines','Coral plates','back');
for(const [z,h,w] of [[-.62,.18,.20],[-.34,.36,.28],[-.03,.41,.28]]){
 poly(q,[[-.103,-.06,z-w],[.106,-.064,z+w*.52],[-.006,h,z-w*.45],[.029,h*.36,z+.02]],[[0,2,3,3],[2,1,3,6],[1,0,3,2],[2,1,0,3]]);
}
q=piece('back-shell','Ridge shell','back');egg(q,[0,-.015,-.24],[.385,.27,.56],7,10,5);
q=piece('back-wings','Gecko sails','back');for(const s of [-1,1])poly(q,[[s*.12,-.05,.08],[s*.55,.36,.04],[s*.87,.52,-.47],[s*.39,.105,-.54],[s*.28,.15,-.25]],[[0,1,4,3],[1,2,4,1],[2,3,4,7],[3,0,4,2]]);
q=piece('back-armour','Stone scales','back');for(let j=0;j<4;j++)for(const s of [-1,1]){const z=.02-j*.20;poly(q,[[s*.038,-.05,z+.12],[s*.35,-.11,z+.04],[s*.23,.077,z-.07],[s*.03,.12,z-.13]],[[0,1,2,2],[2,0,3,7],[0,1,3,1],[1,2,3,3]]);}
q=piece('back-frill','Axolotl fronds','back');for(const s of [-1,1])for(let j=0;j<3;j++)tip(q,[s*.15,-.085,.15-j*.19],[s*(.41-j*.049),.16-j*.025,.03-j*.24],.068,.021,3,5);

piece('crest-none','None','crest');
q=piece('crest-lanterns','Lanterns','crest');
// One continuous stem, with a softened elbow and a little teardrop of light.
surface(q,[[0,0,0,.042],[.022,.092,-.02,.029],[.091,.293,-.077,.022],[.148,.414,-.117,.021],[.225,.452,-.163,.021]].map(([x,y,z,r])=>
 Array.from({length:7},(_,i)=>[x+r*Math.cos(t*i/7),y-r*.44*Math.cos(t*i/7),z+r*Math.sin(t*i/7)])),4);
egg(q,[.231,.453,-.164],[.089,.088,.078],4,8,5);
egg(q,[.210,.487,-.106],[.032,.031,.018],6,7,4);
q=piece('crest-sprouts','Sprouts','crest');
tip(q,[0,0,0],[.114,.192,-.079],.05,.029,0);
egg(q,[.121,.208,-.086],[.079,.081,.072],3,8,5);
egg(q,[.099,.233,-.031],[.023,.022,.015],6,6,4);
q=piece('crest-antlers','Antlers','crest');
const fork=[.095,.20,-.076];
tip(q,[0,0,0],fork,.058,.043,2);
egg(q,fork,[.044,.041,.043],1,7,4);
for(const bud of [[.203,.356,-.15],[.031,.309,-.158]]){
 tip(q,fork,bud,.042,.026,1);
 egg(q,bud,[.028,.031,.029],1,7,4);
}
q=piece('crest-fins','Fins','crest');
// A swept blade with a raised rib so the silhouette survives a front view.
surface(q,[[0,0,0,.043,.045],[.064,.098,-.124,.056,.072],[.15,.196,-.36,.071,.112],[.223,.29,-.58,.046,.086],[.26,.352,-.693,.012,.025]]
 .map(([x,y,z,w,h])=>[[x-w,y,z],[x,y+h,z],[x+w,y,z],[x,y-h,z]]),
 (i,j)=>j>=3?4:i<2?3:2);
q=piece('crest-leaves','Leaves','crest');
tip(q,[0,0,0],[.139,.23,-.091],.035,.025,0);
poly(q,[
 [.13,.21,-.08],[.156,.33,-.094],[.188,.431,-.22],[.241,.475,-.37],[.31,.43,-.555],
 [.32,.352,-.374],[.281,.278,-.237],[.21,.232,-.127],[.241,.362,-.253],
],[[0,1,8,0],[1,2,8,1],[2,3,8,0],[3,4,8,1],[4,5,8,0],[5,6,8,2],[6,7,8,0],[7,0,8,2]]);
q=piece('eye-round','Round','eye');
egg(q,[0,0,-.013],[.134,.139,.097],1,12,7);
egg(q,[0,.004,.046],[.111,.114,.056],5,12,7);
egg(q,[-.036,.049,.092],[.032,.030,.013],6,7,4);
egg(q,[.046,-.034,.092],[.014,.014,.009],6,6,4);
q=piece('eye-slit','Slit','eye');
egg(q,[0,0,-.012],[.128,.129,.084],4,10,6);
egg(q,[0,.003,.043],[.052,.105,.043],5,8,6);
egg(q,[-.018,.046,.078],[.022,.022,.011],6,7,4);
egg(q,[.020,-.035,.077],[.01,.01,.006],6,6,4);
q=piece('eye-sleepy','Sleepy','eye');
egg(q,[0,0,-.012],[.115,.079,.071],0,9,5);
surface(q,Array.from({length:7},(_,index)=>{
 const s=index/3-1;
 return Array.from({length:6},(_,k)=>[.098*s,.011-.039*s*s+.013*Math.cos(k*t/6),.066-.041*s*s+.012*Math.sin(k*t/6)]);
}),5);
writeFileSync(new URL('../dist/parts-appendages.json',import.meta.url),JSON.stringify(out)+'\n');
console.log(out.length+' independently indexed pieces');
