import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assemble,indexPieces,PART_IDS} from '../dist/assembly.mjs';
import {PARTS,specimen} from '../dist/creator.mjs';
import {idlePortraitPose} from '../dist/idle-motion.mjs';
import {eyePlacements,eyeStalk,positionEye} from '../dist/eye-styles.mjs';

const load=kind=>JSON.parse(readFileSync(new URL('../dist/parts-'+kind+'.json',import.meta.url)));
const pieces=indexPieces(load('torsos'),load('appendages'));
const palette=[[.4,.3,.4],[.7,.6,.7],[.2,.1,.2],[.9,.5,.4]];

test('both sides of every crest intersect the head at rest and in motion',()=>{
 const gaps=[];
 for(const headPiece of PART_IDS.headPiece){
  for(const crest of PARTS.crest.filter(style=>style!=='None')){
   for(const [pose,head] of [['rest',1],['antennae',.75],['tilt',1.35]]){
    const design=specimen({headPiece,crest,head});
    const {skull,left,right}=assembledFaces(design,idlePortraitPose(pose,design));
    for(const [side,faces] of Object.entries({left,right})){
     if(!faces.some(face=>skull.some(other=>intersect(face,other))))gaps.push([headPiece,crest,pose,side].join(' '));
    }
   }
  }
 }
 assert.deepEqual(gaps,[]);
});

const meshTriangles=({vertices,faces})=>faces.map(face=>face.slice(0,3).map(i=>vertices[i]));
test('each eye meets the face, or a stalk that meets the face',()=>{
 const gaps=[];
 for(const headPiece of PART_IDS.headPiece){
  const head=pieces.get(headPiece),skull=meshTriangles(head);
  for(const style of PARTS.eyes){
   const mesh=pieces.get(style==='Slit'?'eye-slit':style==='Sleepy'?'eye-sleepy':'eye-round');
   for(const eye of eyePlacements(head.sockets,style,head)){
    const socket=eye.stalk?meshTriangles(eyeStalk(eye.stalk)):skull;
    const surface=meshTriangles({...mesh,vertices:mesh.vertices.map(v=>positionEye(v,eye))});
    if(eye.stalk&&!socket.some(face=>skull.some(other=>intersect(face,other))))gaps.push(headPiece+' stalk');
    if(!surface.some(face=>socket.some(other=>intersect(face,other))))gaps.push(headPiece+' '+style);
   }
  }
 }
 assert.deepEqual(gaps,[]);
});

function assembledFaces(design,pose){
 const skull=[],left=[],right=[];
 const headVertices=new Set(pieces.get(design.headPiece).vertices);
 const crestVertices=new Set(pieces.get('crest-'+design.crest.toLowerCase()).vertices);
 let source;
 assemble(pieces,{design,palette,...pose,
  surface(vertex){source=vertex;},
  emit(first,second,third){
   if(headVertices.has(source))skull.push([first,second,third]);
   if(crestVertices.has(source)){
    const side=first[0]+second[0]+third[0]<0?left:right;
    side.push([first,second,third]);
   }
  }
 });
 return {skull,left,right};
}

const subtract=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

function edgeHitsFace(start,end,[origin,b,c]){
 const direction=subtract(end,start),ab=subtract(b,origin),ac=subtract(c,origin);
 const normal=cross(direction,ac),det=dot(ab,normal);
 if(Math.abs(det)<1e-12)return false;
 const offset=subtract(start,origin),u=dot(offset,normal)/det;
 if(u<0||u>1)return false;
 const perp=cross(offset,ab),v=dot(direction,perp)/det;
 if(v<0||u+v>1)return false;
 const distance=dot(ac,perp)/det;
 return distance>=0&&distance<=1;
}

function intersect(first,second){
 for(let axis=0;axis<3;axis++){
  const a=first[0][axis],b=first[1][axis],c=first[2][axis];
  const d=second[0][axis],e=second[1][axis],f=second[2][axis];
  if(Math.min(a,b,c)>Math.max(d,e,f)||Math.max(a,b,c)<Math.min(d,e,f))return false;
 }
 return first.some((vertex,index)=>edgeHitsFace(vertex,first[(index+1)%3],second))||
  second.some((vertex,index)=>edgeHitsFace(vertex,second[(index+1)%3],first));
}
