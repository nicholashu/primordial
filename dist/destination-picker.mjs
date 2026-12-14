// Shared layout and keyboard navigation for the course and habitat pickers.
export function element(tag,cls,text=''){
 return Object.assign(document.createElement(tag),{className:cls,textContent:text});
}

export function destinationCard({name,brief,art,profile,stat,action}){
 const card=element('button','picker-card'),picture=element('span','picker-art');
 const info=element('span','picker-info'),stats=element('span','picker-stats');
 card.type='button';
 picture.append(art);
 stats.append(element('span','picker-stat',stat),action);
 info.append(element('strong','picker-name',name),element('span','picker-brief',brief),profile,stats);
 card.append(picture,info);
 card.addEventListener('keydown',event=>{
  const step={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[event.key];
  if(!step)return;
  event.preventDefault();
  const cards=[...card.parentElement.querySelectorAll('.picker-card:enabled')];
  cards[(cards.indexOf(card)+step+cards.length)%cards.length].focus();
 });
 return card;
}

export function landscape(){
 const image=document.createElement('canvas');
 image.width=144;image.height=88;image.setAttribute('aria-hidden','true');
 const g=image.getContext('2d');
 const box=(color,x,y,w,h)=>{g.fillStyle=color;g.fillRect(Math.round(x),Math.round(y),w,h);};
 function shape(color,...points){
  g.fillStyle=color;g.beginPath();g.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
  g.closePath();g.fill();
 }
 function stamp(x,y,size,draw){
  g.save();g.translate(x,y);g.scale(size,size);draw();g.restore();
 }
 function sparkle(x,y,color){
  box(color,x-1,y,3,1);box(color,x,y-2,1,5);
 }
 return {image,g,box,shape,stamp,sparkle};
}
