export function curvePoint(x,y){
 const xx=x*x,yy=y*y;
 return [x*(.986-.058*yy-.018*xx),y*(.981-.045*xx-.017*yy)];
}
export function curveInverse(x,y){
 let a=x,b=y;
 for(let i=0;i<5;i++){
  a=x/(.986-.058*b*b-.018*a*a);
  b=y/(.981-.045*a*a-.017*b*b);
 }
 return [a,b];
}
export function drawCurve(context,source,on){
 const w=source.width,h=source.height;
 context.clearRect(0,0,w,h); context.imageSmoothingEnabled=false;
 if(!on){context.drawImage(source,0,0);return;}
 const columns=13,rows=11;
 const p=(x,y)=>{const q=curvePoint(x/w*2-1,y/h*2-1);return[(q[0]+1)*w/2,(q[1]+1)*h/2];};
 for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
  const x=Math.floor(w*col/columns),y=Math.floor(h*row/rows),nx=Math.floor(w*(col+1)/columns),ny=Math.floor(h*(row+1)/rows);
  const a=p(x,y),b=p(nx,y),c=p(nx,ny),d=p(x,ny);
  const loX=Math.min(a[0],b[0],c[0],d[0]),loY=Math.min(a[1],b[1],c[1],d[1]);
  const hiX=Math.max(a[0],b[0],c[0],d[0]),hiY=Math.max(a[1],b[1],c[1],d[1]);
  context.drawImage(source,x,y,nx-x,ny-y,loX,loY,hiX-loX+.65,hiY-loY+.65);
 }
}
