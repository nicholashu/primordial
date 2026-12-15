// Positions and colours are interleaved. Only the final creature vertices have
// coat data, so clear any old markings before the new creature's starting point.
export function geometryRenderer(gl,program){
 const background=gl.createBuffer(),foreground=gl.createBuffer(),coat=gl.createBuffer();
 const pos=gl.getAttribLocation(program,'p'),color=gl.getAttribLocation(program,'c'),rest=gl.getAttribLocation(program,'rest');
 gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(color);
 function bind(buffer){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);
  gl.vertexAttribPointer(color,3,gl.FLOAT,false,24,12);
 }
 function plain(){
  gl.disableVertexAttribArray(rest);
  gl.vertexAttrib4f(rest,0,0,0,0);
 }
 let resident=null,vertices=new Float32Array(0),surface=new Float32Array(0);
 return (scene,verts,coords)=>{
  // Keep one resident backdrop, even when cycling through every habitat.
  if(scene){
   bind(background);
   if(scene!==resident){
    gl.bufferData(gl.ARRAY_BUFFER,scene,gl.STATIC_DRAW);
    resident=scene;
   }
   plain();
   gl.drawArrays(gl.TRIANGLES,0,scene.length/6);
  }
  if(!verts.length)return;
  bind(foreground);
  if(vertices.length<verts.length)vertices=new Float32Array(verts.length*2);
  vertices.set(verts);
  gl.bufferData(gl.ARRAY_BUFFER,vertices.subarray(0,verts.length),gl.DYNAMIC_DRAW);
  if(coords.length){
   const size=verts.length/6*4,start=size-coords.length;
   if(surface.length<size)surface=new Float32Array(size*2);
   surface.fill(0,0,start);
   surface.set(coords,start);
   gl.bindBuffer(gl.ARRAY_BUFFER,coat);
   gl.bufferData(gl.ARRAY_BUFFER,surface.subarray(0,size),gl.DYNAMIC_DRAW);
   gl.enableVertexAttribArray(rest);
   gl.vertexAttribPointer(rest,4,gl.FLOAT,false,0,0);
  }else plain();
  gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
 };
}
