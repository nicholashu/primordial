import {curvePoint} from './crt.mjs';

// Warp a regular mesh once. The texture stays pixel sharp, and the same
// curvePoint math drives the rig overlay and the inverse used by tap-to-move.
export function glassMesh(columns=32,rows=24){
 const data=new Float32Array(columns*rows*6*4);
 let offset=0;
 function point(i,j){
  const u=i/columns,v=j/rows,[x,y]=curvePoint(u*2-1,v*2-1);
  data[offset++]=x;data[offset++]=y;data[offset++]=u;data[offset++]=v;
 }
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
  point(i,j);point(i+1,j);point(i,j+1);
  point(i+1,j);point(i+1,j+1);point(i,j+1);
 }
 return data;
}

export function createGlass(gl,scene,shader){
 const pass=gl.createProgram();
 const position=gl.getAttribLocation(scene,'p');
 gl.attachShader(pass,shader(gl.VERTEX_SHADER,`
 attribute vec4 vertex;
 varying vec2 uv;
 void main(){gl_Position=vec4(vertex.xy,0.,1.);uv=vertex.zw;}`));
 gl.attachShader(pass,shader(gl.FRAGMENT_SHADER,`
 precision mediump float;
 uniform sampler2D image;
 varying vec2 uv;
 void main(){gl_FragColor=texture2D(image,uv);}`));
 gl.bindAttribLocation(pass,position,'vertex');
 gl.linkProgram(pass);
 if(!gl.getProgramParameter(pass,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pass));
 const mesh=glassMesh(),quad=gl.createBuffer(),frame=gl.createFramebuffer();
 const depth=gl.createRenderbuffer(),texture=gl.createTexture();
 gl.bindBuffer(gl.ARRAY_BUFFER,quad);
 gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
 gl.bindTexture(gl.TEXTURE_2D,texture);
 for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
 for(const p of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,p,gl.CLAMP_TO_EDGE);
 gl.bindTexture(gl.TEXTURE_2D,null);
 let width=0,height=0,ready=false;
 return {
  begin(w,h){
   if(!w||!h)return false;
   gl.bindFramebuffer(gl.FRAMEBUFFER,frame);
   if(width!==w||height!==h){
    width=w;height=h;
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
    gl.bindTexture(gl.TEXTURE_2D,null);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
   }
   if(!ready)gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   return ready;
  },
  present(){
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);
   gl.clear(gl.COLOR_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);
   gl.useProgram(pass);
   gl.bindTexture(gl.TEXTURE_2D,texture);
   gl.bindBuffer(gl.ARRAY_BUFFER,quad);
   // geometryRenderer rebinds the position pointer on its next draw.
   gl.vertexAttribPointer(position,4,gl.FLOAT,false,0,0);
   gl.drawArrays(gl.TRIANGLES,0,mesh.length/4);
   gl.bindTexture(gl.TEXTURE_2D,null);
   gl.useProgram(scene);
   gl.enable(gl.DEPTH_TEST);
  }
 };
}
