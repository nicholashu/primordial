// Fit the painted silhouette, not an attachment's invisible origin or mesh
// vertices that the rasterizer did not use. Leave transparent margins intact.
export function inkBounds(rgba,width,height,{threshold=20}={}){
 let left=width, right=-1, top=height, bottom=-1;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(rgba[(y*width+x)*4+3]>=threshold){
  left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
 }
 return right<0?null:{left,right,top,bottom};
}
export function centerThumbnail(ctx){
 const {width,height}=ctx.canvas;
 const image=ctx.getImageData(0,0,width,height), ink=inkBounds(image.data,width,height);
 if(!ink)return;
 const dx=Math.round((width-1-ink.left-ink.right)/2),dy=Math.round((height-1-ink.top-ink.bottom)/2);
 if(!dx&&!dy)return;
 ctx.clearRect(0,0,width,height);
 ctx.putImageData(image,dx,dy);
}
