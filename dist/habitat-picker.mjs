import {destinationCard,element,landscape} from './destination-picker.mjs';
import {HABITATS,COURSE,newBurrow,routePoints} from './burrow.mjs';

const descriptions=[
 'Slip under the roots or paddle through mud.',
 'Walk the ridge or wade through deep reeds.',
 'Duck under the arch or climb loose stone.',
];

function habitatArt(stage){
 const {image,g,box,shape,stamp,sparkle}=landscape();
 const night=stage===2,marsh=stage===1;
 const [top,horizon,distant,near,water,light]=[
  ['#697dcc','#ffdfa2','#937fb5','#557387','#338f98','#99f3dc'],
  ['#ed825f','#ffe994','#bf7672','#82516a','#b65f70','#ffcf79'],
  ['#191845','#8f70cf','#6557ac','#413774','#5642a3','#9f98ff'],
 ][stage];
 const sky=g.createLinearGradient(0,0,0,49);
 sky.addColorStop(0,top);sky.addColorStop(1,horizon);
 box(sky,0,0,144,88);
 for(let i=0;i<(night?46:4);i++){
  const x=(i*41+11)%144,y=(i*i*23+17)%39;
  if(night)box('#f5dcff',x,y,1,1);
  else shape('#fff4d58c',x-10,y,x,y-3,x+5,y-3,x+9,y-6,x+18,y-6,x+23,y-2,x+33,y);
 }
 const sunX=[94,59,69][stage];
 for(let y=-12;y<=12;y++){
  const r=Math.round(Math.sqrt(150-y*y));
  box(night?'#cfecff':'#fff4b0',sunX-r,23+y,2*r,1);
 }
 shape(distant,0,52,0,32,21,16,37,33,56,25,82,42,102,22,116,29,129,12,144,31,144,52);
 shape(near,0,53,0,25,31,41,49,32,70,46,98,36,110,39,132,23,144,29,144,54);
 box(water,0,48,144,40);
 for(let i=0;i<96;i++){
  const x=(i*61)%144,y=49+(i*23)%39;
  box(Math.abs(x-sunX)<16?'#fff4a7':light,x,y,1+i%9,1);
 }
 function reed(x,y,h){
  box('#3a4146',x,y-h,2,h);
  box('#743855',x-1,y-h-7,4,10);
  box('#ffc36b',x-1,y-h-7,1,9);
  shape('#61803d',x,y,x-8,y-15,x-4,y-12,x+1,y-3,x+9,y-21,x+5,y-4);
 }
 if(marsh){
  // Broken stone causeway catches the sunset between banks of rushes.
  for(const [x,z,w] of [[25,48,23],[116,51,27],[5,60,34],[131,66,37],[16,84,40],[106,87,45]]){
   shape('#674556',x-w,z+3,x-w*.7,z-2,x+w*.5,z-4,x+w,z+2);
   for(let j=0;j<11;j++)reed(x-w*.7+j*w*.12,z,3+(z-42)*(.25+(j%4)*.13));
  }
  for(const [x,y,w] of [[75,50,6],[69,54,8],[58,59,10],[53,65,13],[63,73,17],[79,85,23]]){
   shape('#593957',x-w,y,x+w,y,x+w-3,y+5,x-w+3,y+5);
   shape('#ffa765',x-w,y,x-w*.6,y-w*.24,x+w*.6,y-w*.29,x+w,y,x+w*.22,y+w*.12,x-w*.7,y+w*.12);
   box('#ffeb93',x-w*.46,y-w*.17,w*.74,1);
  }
  for(const [x,y] of [[33,17],[45,21],[97,14]])shape('#713e65',x-5,y-2,x,y,x+4,y-3,x,y+2);
 }else{
  // Each arch has its own silhouette and light-facing planes.
  const rock=night?'#5f5698':'#774657',shadow=night?'#30265b':'#462a43',rim=night?'#a0b6f7':'#ad704e';
  const bank=night?'#867bd9':'#89bc58',shade=night?'#413e81':'#367557';
  shape(shade,0,88,0,45,36,41,68,50,74,60,34,67,0,80);
  shape(shade,144,88,144,39,113,44,96,53,117,64,66,84,53,88);
  shape(bank,0,49,29,42,63,49,71,54,38,59,0,56);
  shape(bank,144,52,120,44,98,53,117,60,144,56);
  if(!night){
   box('#a6f3e2',103,36,13,21);box('#60bfc4',106,36,5,21);
   box('#40775a',96,32,33,5);box('#a1cd58',92,31,38,3);
   shape('#d8fee2',94,58,102,54,111,56,117,54,124,58);
  }
  stamp(night?93:41,59,night?1.04:1.13,()=>{
   shape(shadow,-39,3,-30,-24,-12,-39,11,-38,27,-23,37,1,14,3,12,-14,3,-21,-9,-19,-15,-9,-16,2);
   shape(rock,-34,-2,-32,-22,-13,-40,9,-39,25,-23,33,-3,22,-7,13,-22,1,-28,-14,-23,-22,-8);
   shape(rim,-32,-22,-13,-40,9,-39,20,-28,0,-34,-19,-28);
   shape(rock,-42,4,-28,-16,-24,-32,-16,-26,-22,-4,-12,4,-26,1);
   if(night){
    shape('#c7edff',-19,-33,-12,-42,7,-42,18,-32,3,-36,-4,-32,-8,-37);
    shape('#968ddd',7,-38,17,-25,14,-23,0,-31);
   }else{
    shape('#568944',-34,-28,-24,-41,-10,-42,-7,-48,11,-42,21,-36,26,-27,5,-32,-1,-28,-12,-33);
    shape('#acd953',-34,-28,-24,-41,-10,-42,-7,-48,11,-42,15,-38,-5,-40,-14,-36);
    for(const x of [-13,-10,7,13])box('#60934d',x,-34,2,19+x%7);
   }
  });
  for(let i=0;i<7;i++){
   const x=(night?69:81)+Math.sin(i*1.4)*15,y=57+i*4.8,w=4+i;
   shape(rock,x-w,y,x-2,y-4,x+w,y-1,x+w*.7,y+2,x-w*.8,y+2);
   shape(rim,x-w,y,x-2,y-4,x+w,y-1,x,y);
  }
  shape(shade,0,88,0,70,20,69,58,88);
  shape(shade,144,88,144,65,128,72,89,88);
  for(const [x,y,h] of [[4,84,46],[17,81,28],[30,85,22],[116,88,17],[132,82,38],[144,85,49]]){
   if(night){
    shape('#22204e',x-h*.32,y,x-h*.14,y-h*.41,x-h*.23,y-h*.4,x,y-h,x+h*.24,y-h*.4,x+h*.13,y-h*.41,x+h*.3,y);
    shape('#7379c4',x,y-h,x+h*.24,y-h*.4,x+h*.13,y-h*.41,x+h*.3,y,x+1,y-h*.37);
   }else{
    shape('#194e49',x-9,y,x-9,y-h*.71,x,y-h*.27,x+9,y-h,x+5,y);
    shape('#e25b76',x-7,y-h*.57,x-8,y-h*.89,x-3,y-h*.76,x,y-h,x+6,y-h*.79,x+10,y-h*.89,x+6,y-h*.59,x,y-h*.43);
    shape('#ffbc77',x-3,y-h*.65,x,y-h*.88,x+4,y-h*.61,x,y-h*.48);
   }
  }
 }
 for(const [x,y] of [[46,49],[80,63],[93,75],[31,62],[106,44]])sparkle(x,y,'#fffaa2');
 return image;
}

// Two branches mirror the actual assisted routes from the near bank to the seed.
function routeMap(stage,cleared){
 const map=element('canvas','');map.width=224;map.height=36;map.setAttribute('aria-hidden','true');
 const g=map.getContext('2d'),h=HABITATS[stage],start=newBurrow();
 const point=([x,z])=>[7+210*(start.z-z)/(start.z-COURSE.seed.z),18+x*5];
 for(const route of [h.left,h.right]){
  const points=routePoints(start,route,stage).map(point);
  g.beginPath();g.moveTo(7,18);
  for(const [x,y] of points)g.lineTo(x,y);
  g.lineWidth=6;g.lineJoin='round';g.strokeStyle='#65527e';g.stroke();
  g.lineWidth=2;g.strokeStyle=cleared.has(route)?'#b6f57e':'#ede0ff';g.stroke();
  for(const [x,y] of points.slice(1,-1))if(x>56&&x<170){
   g.fillStyle='#ffda80';g.fillRect(Math.round(x)-2,Math.round(y)-2,4,4);
  }
 }
 g.fillStyle='#dbf980';g.fillRect(3,14,8,8);
 g.fillStyle='#ffcb68';g.fillRect(213,13,8,10);g.fillStyle='#fff6bd';g.fillRect(214,14,4,5);
 return map;
}

export function habitatCard(stage,cleared,locked){
 const action=locked?'Locked':cleared.size?'Replay':'Enter';
 const stat=locked?'Need '+stage+(stage===1?' seed':' seeds'):cleared.size+' / 2 routes';
 const card=destinationCard({name:HABITATS[stage].name,brief:descriptions[stage],art:habitatArt(stage),
  profile:routeMap(stage,cleared),stat,action:element('span','',action)});
 card.disabled=locked;
 card.setAttribute('aria-label',action+' '+HABITATS[stage].name+', '+stat);
 return card;
}
