import {destinationCard,element as el,landscape} from './destination-picker.mjs';

function postcard(id){
 const {image,g,box,shape,stamp,sparkle}=landscape(),tide=id==='tide',caps=id==='caps';
 const sky=g.createLinearGradient(0,0,0,47);
 sky.addColorStop(0,tide?'#1a225c':caps?'#9f557d':'#689cea');
 sky.addColorStop(1,tide?'#9485df':caps?'#ffcf80':'#ffebc1');
 g.fillStyle=sky;g.fillRect(0,0,144,88);
 const sun=tide?90:caps?60:97;
 for(let y=-10;y<=10;y++){
  const half=Math.round(Math.sqrt(110-y*y));
  box(tide?'#b7fdfa':'#fff5b3',sun-half,22+y,half*2,1);
 }
 if(!tide){
  for(const [x,y,size] of [[-7,11,.9],[83,24,.8],[112,11,1.2],[37,29,.6]]){
   stamp(x,y,size,()=>shape('#fff3d3c9',0,6,7,4,12,4,16,1,25,0,29,3,37,3,42,6));
  }
 }
 // Layers of broken ridges, with the sunny face toward the valley.
 const ridge=tide?['#585897','#48437e','#333265']:caps?['#d58371','#ac5972','#673c5b']:['#968ac6','#797fb1','#517d77'];
 shape(ridge[0],0,56,0,28,20,34,36,21,54,32,63,30,78,43,110,26,130,29,144,18,144,56);
 shape(ridge[1],0,57,0,17,25,27,31,39,52,34,73,46,89,42,107,31,116,33,144,24,144,57);
 shape(ridge[2],0,63,0,31,18,38,26,45,43,42,62,49,87,47,109,41,121,43,144,31,144,63);
 let seed=128;
 const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 if(tide){
  box('#398cb5',0,49,144,39);
  shape('#3ecdd2',0,55,79,51,118,59,144,62,144,88,0,88);
  shape('#278eb3',0,58,54,59,70,63,40,71,5,72,0,74);
  shape('#3161a4',144,64,82,68,55,76,107,75,67,88,144,88);
  for(let i=0;i<75;i++){
   const x=random()*144;
   box('#c4ffff97',x,random()*35,1,1);
   box('#acfcf590',x,51+random()*37,2+Math.floor(random()*10),1);
  }
  for(const [x,y] of [[31,12],[57,20],[114,9],[70,68],[89,57]])sparkle(x,y,'#e1fdff');
  function crystal(x,y,s){
   stamp(x,y,s,()=>{
    shape('#293368',-17,0,-10,-7,1,-6,14,-4,20,0,7,3,-10,2);
    shape('#524ba7',-8,0,-12,-22,-6,-35,1,-24,3,-4);
    shape('#7ac8fc',-12,-22,-6,-35,-6,-23,-8,0);
    shape('#c7fbff',-12,-22,-6,-35,1,-24,-6,-20);
    shape('#2585af',1,0,3,-16,11,-23,13,-13,9,-1);
    shape('#62f6ea',1,0,3,-16,11,-23,7,-13);
    shape('#e3ffff',3,-16,11,-23,13,-13,7,-13);
   });
  }
  crystal(62,52,.29);crystal(100,52,.45);crystal(44,58,.55);crystal(131,64,1.3);crystal(21,79,1.65);
 }else{
  const [ground,shade,bright,path]=caps?['#b75150','#85365a','#f48345','#ffc47c']:['#91b94b','#438259','#c0d24c','#ffd66b'];
  box(ground,0,48,144,40);
  shape(bright,0,52,49,46,100,49,144,44,144,58,101,70,0,57);
  shape(shade,0,88,0,58,38,64,62,78,101,78,134,55,144,55,144,88);
  shape(path,74,48,81,48,54,57,99,65,112,70,86,88,46,88,90,70,42,59,42,55);
  shape('#fff1a595',90,70,112,70,86,88,72,88);
  for(let i=0;i<170;i++){
   const x=random()*144,y=49+random()*40;
   box(i%2?'#fff3ad8f':'#42265c45',x,y,1+Math.floor(random()*3),1);
  }
  function mushroom(){
   shape('#ffe395',-6,0,-3,-17,-6,-29,6,-28,4,-15,9,0);
   shape('#cd7a66',-6,0,-3,-17,-6,-29,4,-28,1,-9,-1,0);
   shape('#632c54',-20,-28,-5,-33,21,-29,10,-24,-7,-23);
   shape('#ef6143',-20,-28,-14,-37,-3,-43,9,-41,18,-35,21,-29,2,-27);
   shape('#ff9c47',-16,-34,-3,-43,9,-41,14,-37,2,-38);
   shape('#bd3854',-20,-28,-11,-30,6,-32,9,-41,18,-35,21,-29,2,-27);
   box('#ffedba',-9,-36,4,3);box('#ffedba',1,-39,3,2);box('#ffedba',7,-34,5,3);
  }
  function flower(){
   shape('#385f4d',-1,0,-4,-16,1,-16,2,-7,11,-11,7,-4);
   shape('#82b748',-1,-3,-10,-4,-13,-12,-4,-9);
   shape('#d94c69',-2,-10,-11,-15,-12,-22,-7,-24,-6,-30,0,-33,5,-29,6,-24,13,-25,12,-18,5,-12);
   shape('#ff9e91',-12,-22,-7,-24,-2,-18,-6,-30,0,-33,5,-29,2,-18,13,-25,7,-15,-2,-15);
   shape('#ffe574',-6,-19,-3,-23,3,-23,6,-19,1,-15,-4,-16);
  }
  for(const [x,y,size] of [[95,50,.33],[31,53,.56],[116,60,.68],[135,68,1.49],[14,75,1.42],[35,85,.83],[115,90,.61]]){
   stamp(x,y,size,caps?mushroom:flower);
  }
  for(const [x,y] of [[67,52],[60,59],[92,68],[74,79]])sparkle(x,y,'#fffeda');
 }
 return image;
}

// Plot actual bends from start (left) to finish (right).
function profile(course){
 const map=document.createElement('canvas');
 map.setAttribute('aria-hidden','true');map.width=224;map.height=36;
 const g=map.getContext('2d');
 const x=d=>7+d/course.length*210;
 const range=Math.max(1,...course.path.map(([,center])=>Math.abs(center)));
 const y=center=>18+center/range*11;
 g.beginPath();
 for(const [d,center] of course.path)g.lineTo(x(d),y(center));
 g.lineJoin='round';g.lineWidth=7;g.strokeStyle='#65527e';g.stroke();
 g.lineWidth=2;g.strokeStyle='#ede0ff';g.stroke();
 for(const {d} of course.rails){
  g.fillStyle='#fcaa60';g.fillRect(Math.round(x(d))-1,2,3,32);
 }
 for(const {x:center,d} of course.goals){
  g.fillStyle='#ffdc81';g.fillRect(Math.round(x(d))-2,Math.round(y(center))-2,5,5);
 }
 g.fillStyle='#dbf980';g.fillRect(3,y(course.path[0][1])-4,8,8);
 const finish=Math.round(y(course.path.at(-1)[1]));
 for(let i=0;i<9;i++){
  g.fillStyle=i%2?'#281e39':'#fff5d6';g.fillRect(212+i%3*3,finish-4+Math.floor(i/3)*3,3,3);
 }
 return map;
}

export function createCoursePicker(courses,circuit,onChoose){
 const dialog=el('dialog','ui-dialog');
 dialog.id='wild-picker';dialog.setAttribute('aria-labelledby','wild-picker-title');
 const header=el('div','ui-dialog-head');
 const title=el('h2','ui-title','Choose a course');
 title.id='wild-picker-title';
 const close=el('button','ui-command','Close');
 close.type='button';close.addEventListener('click',()=>dialog.close());
 header.append(title,close);
 const list=el('div','picker-cards');
 let selected=0;
 const options=courses.map((course,index)=>{
  const best=el('span','wild-best');
  const button=destinationCard({...course,art:postcard(course.id),profile:profile(course),stat:course.length+' m',action:best});
  button.dataset.course=course.id;
  list.append(button);
  button.addEventListener('click',()=>{
   selected=index;dialog.close();onChoose(index);
  });
  return {button,best};
 });
 const all=el('button','ui-command picker-action'),record=el('span','picker-value');
 all.type='button';all.dataset.course=circuit.id;all.dataset.tone='primary';
 all.append(el('strong','',circuit.name+' · '+circuit.length+' m'),record);
 all.addEventListener('click',()=>{dialog.close();onChoose(circuit);});
 dialog.append(header,list,all);
 document.getElementById('console').append(dialog);
 return (records={})=>{
  record.textContent=records[circuit.id]?'Best '+records[circuit.id].toFixed(2)+'s':'All three · One clock';
  options.forEach(({best},i)=>{
   const time=records[courses[i].id];
   best.textContent=Number.isFinite(time)?'Best '+time.toFixed(2)+'s':'Unplayed';
  });
  dialog.showModal();options[selected].button.focus();
 };
}
