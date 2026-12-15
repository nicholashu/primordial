import {turntable} from './hud-spin.mjs';
import {clearGameData,DISCOVERIES_KEY,RESET_SIGNAL} from './game-data.mjs';
import {wildPlay} from './wild-play.mjs';
import {habitatCard} from './habitat-picker.mjs';
import {centerThumbnail} from './picker-thumbnail.mjs';
import {TERRAIN_RANGE,freewalkRoof,terrainStart,terrainEnd,stepFreewalkTerrain,drawFreewalkTerrain} from './freewalk-terrain.mjs';
import {LEAPFEN,PRACTICE_LEDGE,newJumpCourse,traverseJumps,drawJumpCourse} from './jump-course.mjs';
import {GROUNDED,jumpRoom,startJump,advanceJump,isJumpKey,jumpBlockReason} from './jump.mjs';
import {makeReplayGhost} from './replay-ghost.mjs';
import {TRAIL_PIGMENTS,earnedPigments} from './trail-rewards.mjs';
import {fireflyTrail,catchFirefly,caughtCount,drawFireflies,pathToFirefly} from './fireflies.mjs';
import {attachMotionPreferences} from './motion-prefs.mjs';
import {crossingSnapshot,readCrossing,writeCrossing,compareBuilds} from './trail-compare.mjs';
import {courseFromHash,courseHints,courseNames} from './course-data.mjs';
import {newFreewalkActivities,stepFreewalkActivities,drawFreewalkActivities} from './freewalk-activities.mjs';
import {createEvolutionLab} from './evolution-lab.mjs';
import {makeBuildHistory,specimenEnvelopeJSON,parseSpecimenEnvelope} from './build-history.mjs';
import {makeSpecimenCard} from './field-cards.mjs';
import {FIELD_PORTRAIT,FIELD_CARD_CAMERA,fieldPortraitFraming,fieldCardPose,zoomPortraitFrame,portraitGesture} from './field-portrait.mjs';
import {makeFieldFX,makeFieldMarks} from './field-fx.mjs';
import {campaignFraming,trialFraming} from './camera-framing.mjs';
import {makeRoamWorld} from './roam-world.mjs';
import {makeTrialWorld} from './trial-world.mjs';
import {readCampaign,recordCampaignCrossing,writeCampaign} from './campaign-save.mjs';
import {COURSE,HABITATS,HABITAT_PROFILE,newBurrow,burrowTraits,advanceBurrow,routePoints,routeApproachPoints,routeNames,CROUCH_SCALE,crossingSurface,laneAt} from './burrow.mjs';
import {BASIN_LIP,makeBurrowScenery} from './burrow-art.mjs';
import {createIdleMotion,idleBob,idleKneeFlex,idlePortraitChoices,idlePortraitPose} from './idle-motion.mjs';
import {installGameSelects} from './game-select.mjs';
import {bindRail,partPicker,eyeRailItems} from './picker.mjs';
import {newStepState,stepFeet,worldToCreature} from './feet.mjs';
import {createRigEditor,applyRigLegPart} from './rig-ui.mjs';
import {assemble,markingColour,loadPieces,PART_IDS,partDefaults,creatureRig} from './assembly.mjs';
import {BODIES} from './bodies.mjs';
import {TAU,clamp,length,lerp,mixed,limitToIsland,stepCreature,pickSeed,wrap,turnYaw,dragTurn,cameraMove} from './core.mjs';
import {TRACK,TRACK_END,evolve} from './gait.mjs';
import {drawReferenceWobblet} from './wobblet.mjs';
import {curvePoint,curveInverse,drawCurve} from './crt.mjs';
import {DEFAULT,FORMS,PARTS,COLLECTION_LIMIT,readSpecimens,saveSpecimen,shuffleSpecimen,specimen} from './creator.mjs';
let partsLibrary=null;
try{partsLibrary=await loadPieces();}catch(e){console.warn('Creature mesh library unavailable:',e);}
const screenCanvas=document.querySelector('#scene');
const frameContext=screenCanvas.getContext('2d');
const noiseTile=document.createElement('canvas');
noiseTile.width=noiseTile.height=43;
{
 const n=noiseTile.getContext('2d');let k=0x4570119;
 for(let y=0;y<43;y++)for(let x=0;x<43;x++){
  k=(Math.imul(k,1664525)+1013904223)>>>0;
  const l=k>>>24;
  n.fillStyle=l%4===0?'rgba(35,18,74,.13)':l%4===1?'rgba(253,173,100,.12)':l%4===2?'rgba(173,122,186,.075)':'rgba(255,243,200,.055)';
  n.fillRect(x,y,1,1);
 }
}
function displayScene(){
 drawCurve(frameContext,canvas,crt);
 // Keep the dither on the stationary field-card artwork only. In motion,
 // the handpainted mesh colours travel with the parts, not the display.
}
const canvas=document.createElement('canvas');
const gl=canvas.getContext('webgl',{alpha:true,antialias:false,preserveDrawingBuffer:true});
const $=s=>document.querySelector(s);
const ctx=gl?null:canvas.getContext('2d',{alpha:true});
let buffer,program,coatBuffer,coatLocation;
const u={},coatCoords=[];
function coatTriangle(a,b,c,material){
 coatCoords.push(...a,material,...b,material,...c,material);
}
function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
if(gl){
program=gl.createProgram();
gl.attachShader(program,shader(gl.VERTEX_SHADER,`
attribute vec3 p; attribute vec3 c; varying vec3 col; varying float depth;
attribute vec4 rest; varying vec4 coat;
uniform vec3 eye,right,up,forward; uniform vec2 scale,pixels,offset;
void main(){vec3 q=p-eye; float z=dot(q,forward); vec2 xy=vec2(dot(q,right),dot(q,up))*scale;
if(z>.2){xy=(floor(xy/z*pixels+.5)/pixels)*z;}
gl_Position=vec4(xy+offset*z,1.002*z-.19,z);col=c;depth=z;coat=rest;}`));
gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`
precision mediump float; varying vec3 col; varying float depth; uniform vec3 fogColor;
varying vec4 coat; uniform vec3 markings;
float grain(vec3 point){
 vec3 cell=fract(floor(point)*vec3(.1031,.1137,.0973));
 cell+=dot(cell,cell.yzx+9.83);
 return fract((cell.x+cell.y)*cell.z)-.5;
}
void main(){
 vec3 paint=col;
 if(coat.w>.5){
  vec3 pos=coat.xyz;
  float fleck=grain(pos*56.)*.095+grain(pos*21.)*.084+grain(pos*9.)*.068;
  if(coat.w>1.5){
   vec3 p=vec3(abs(pos.x),pos.yz);
   float spot=min(distance(p,vec3(.33,.937,-.39))-.128,distance(p,vec3(.342,.88,-.066))-.086);
   spot=min(spot,distance(p,vec3(.249,.954,-.694))-.092);
   spot=min(spot,distance(p,vec3(.18,1.053,-.184))-.093);
   spot=min(spot,distance(p,vec3(.264,.94,.162))-.078);
   float edge=coat.w>2.5?max(p.x-.112,.87-p.y):spot;
   paint=mix(paint,markings*(.86+.14*smoothstep(.82,1.05,p.y)),.91*(1.-smoothstep(-.013,.01,edge+fleck*.19)));
  }
  paint+=fleck*vec3(1.,.87,.72);
 }
 vec3 pix=mix(paint,fogColor,smoothstep(10.,28.,depth)*.63);
gl_FragColor=vec4(clamp(pix,0.,1.),1.);}`));
gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
const pa=gl.getAttribLocation(program,'p'),ca=gl.getAttribLocation(program,'c');
gl.enableVertexAttribArray(pa);gl.vertexAttribPointer(pa,3,gl.FLOAT,false,24,0);
gl.enableVertexAttribArray(ca);gl.vertexAttribPointer(ca,3,gl.FLOAT,false,24,12);
coatBuffer=gl.createBuffer();coatLocation=gl.getAttribLocation(program,'rest');
for(const k of ['eye','right','up','forward','scale','pixels','offset','fogColor','markings'])u[k]=gl.getUniformLocation(program,k);
}
const rgb=(i)=>[(i>>16&255)/255,(i>>8&255)/255,(i&255)/255];
const unit=a=>{let d=length(...a)||1;return a.map(v=>v/d)};
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const sun=unit([-.45,1,.55]);
const verts=[];
let workshopStageEnd=0,workshopBodyStart=0;
function tri(a,b,c,color,lit=true){
  const n=unit(cross(sub(b,a),sub(c,a)));const l=lit?.87+Math.max(0,dot(n,sun))*.21-Math.max(0,-dot(n,sun))*.19:1;
  const shade=color.map((v,i)=>clamp(v*l+(i===0?.013:0),0,1));
  verts.push(...a,...shade,...b,...shade,...c,...shade);
}
function quad(a,b,c,d,col,lit=true){tri(a,b,c,col,lit);tri(a,c,d,col,lit)}
function position(x,y,z,ox,oy,oz,yaw,tilt=0){
 const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 const py=y*ct-z*st,pz=y*st+z*ct;
 return [ox+x*c+pz*s,oy+py,oz+pz*c-x*s];
}
function orb(x,y,z,rx,ry,rz,col,yaw=0,tilt=0,n=10,l=6){
 const at=(i,j)=>{const t=TAU*i/n,ph=Math.PI*j/l;
 return position(Math.sin(ph)*Math.cos(t)*rx,Math.cos(ph)*ry,Math.sin(ph)*Math.sin(t)*rz,x,y,z,yaw,tilt)};
 for(let j=0;j<l;j++)for(let i=0;i<n;i++){
  const a=at(i,j),b=at(i,j+1),c=at(i+1,j+1),d=at(i+1,j);
  const shade=col.map(v=>v*(.97+((i+j)%3)*.035));
  if(j<l-1)tri(a,c,b,shade);if(j>0)tri(a,d,c,shade);
 }
}
function disc(x,y,z,r,s,col,n=20){
 for(let i=0;i<n;i++){const a=i/n*TAU,b=(i+1)/n*TAU;tri([x,y,z],[x+r*Math.cos(b),y,z+s*Math.sin(b)],[x+r*Math.cos(a),y,z+s*Math.sin(a)],col,false);}
}
function stalk(a,b,ra,rb,col,n=5){
 const axis=unit(sub(b,a)),v=unit(cross(axis,Math.abs(axis[1])>.9?[1,0,0]:[0,1,0])),w=cross(v,axis);
 const p=(q,r,i)=>q.map((x,j)=>x+r*(v[j]*Math.cos(i/n*TAU)+w[j]*Math.sin(i/n*TAU)));
 for(let i=0;i<n;i++){quad(p(a,ra,i),p(b,rb,i),p(b,rb,i+1),p(a,ra,i+1),col);tri(b,p(b,rb,i+1),p(b,rb,i),col);}
}
let seed=5321;const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sand=[0x8f954e,0x8f9b54,0x7c8947,0xa3a859,0x8f9751].map(rgb),fol=[0x688c43,0x9eb54f,0x466b4d,0xb4aa5c].map(rgb),stone=[0x82779d,0xa390b6,0x655679].map(rgb);
const rings=[0,1.25,2.55,3.55,4.0,4.55]; const island= rings.map((r,i)=>Array.from({length:36},(_,j)=>{
 const t=j*TAU/36,R=(r+(rng()-.5)*Math.min(.26,r/3))*(1+.04*Math.sin(t*3+.7));
 return [Math.cos(t)*R,i===5?-.24:i===4?-.048:i===3?.005:i===0?-.012:(rng()-.5)*.025,Math.sin(t)*R];
}));
const foliage=Array.from({length:50},()=>{let a=rng()*TAU,r=2.3+rng()*1.8;return {x:Math.cos(a)*r,z:Math.sin(a)*r,s:.1+rng()*.24,t:rng(),h:rng()}});
const decor=[[-3.05,-1.5,.31],[-2.8,-1.88,.23],[2.8,1.26,.42],[3.24,1.27,.22],[.9,-3.25,.34],[1.22,-3.3,.16],[-.3,3.56,.23],[-.68,3.39,.31],[-3.6,.2,.18],[2.78,-2,.26]];
const seeds=[{x:-1.6,z:.9},{x:1.75,z:.25},{x:.74,z:-1.78}].map(o=>({...o,found:false}));
const paletteDefs=[
 [0x8db565,0xe7d783,0x536d4a,0xf2a151,'Fern','#8fab64'],
 [0xd78776,0xffd8a1,0x8b535b,0xefe080,'Coral','#e5816b'],
 [0x9569c1,0xffdcad,0xf6c691,0xf6ab50,'Iris','#a26dcc'],
 [0x6db8a3,0xd0df9d,0x4e8c86,0xf2a377,'Lagoon','#6ea99c'],
 [0xf2ac75,0xffdbac,0x736298,0xd65c55,'Spore','#ecab76'],
 [0xd481b6,0xecc8c5,0x895d9d,0xbfe876,'Bloom','#cf749f'],
 [0x8bacdc,0xd7d8ef,0x595688,0xe9a389,'Dusk','#6886c4'],
 [0xe5aa69,0xffd48e,0x765f9f,0xee847d,'Ember','#dfa36b'],
];
for(const reward of TRAIL_PIGMENTS)paletteDefs[reward.id]=[...reward.rgb,reward.label,reward.swatch];
const palettes=paletteDefs.map(p=>p.slice(0,4).map(rgb));
for(const sectionId of ['#full-colours']){
 const field=document.createElement('fieldset'), legend=document.createElement('legend'),row=document.createElement('div');
 legend.textContent='COLOUR';row.className='swatches';field.append(legend,row);
 [4,2,5,1,7,0,3,6].forEach((i)=>{const item=paletteDefs[i];const b=document.createElement('button');b.type='button';b.className='sw';b.dataset.pal=String(i);b.style.setProperty('--sw',item[5]);b.title=item[4];b.setAttribute('aria-label',item[4]);b.setAttribute('aria-pressed',String(i===4));row.append(b);});$(sectionId).append(field);
}
const drawTools={tri,quad,stalk,disc,orb};
const burrowArt=HABITATS.map((_,i)=>makeBurrowScenery(drawTools,i));
const roamWorld=makeRoamWorld(drawTools);
const campaignWorld=[
 {shore:BASIN_LIP,hue:[.30,.37,.54],rotation:.09},
 {shore:BASIN_LIP,hue:[.31,.50,.51],rotation:1.08},
 {shore:BASIN_LIP,hue:[.53,.39,.58],rotation:-.69},
].map(options=>makeRoamWorld(drawTools,options));
const trialWorld=makeTrialWorld(drawTools,TRACK.map(s=>({...s,at:s.at-TRACK_END/2,end:s.end-TRACK_END/2})));
const portraitLayout=matchMedia('(max-width:780px) and (orientation:portrait), (max-aspect-ratio:3/4) and (orientation:portrait)');

const courseMeshes=[],legacyCourseMeshes=[],legacyBurrowArt=[];
const sandbox=courseFromHash(location.hash);
const sandboxArt=sandbox?makeBurrowScenery(drawTools,0,sandbox):null;
let sandboxMesh=null;
const inSandbox=()=>!!sandbox&&!labReplay;
function drawCourse(){
 // The environment stays in world space. Bake its lighting once for either renderer.
 if(inSandbox()){
  if(!sandboxMesh){campaignWorld[0].backdrop();sandboxArt.backdrop();sandboxMesh=verts.slice();}
  else for(let i=0;i<sandboxMesh.length;i++)verts[i]=sandboxMesh[i];
  campaignWorld[0].effects(t);sandboxArt.effects(t,creature.found);
  return;
 }
 const legacy=stage<2&&labReplay&&labReplay.result.courseProfile!==HABITAT_PROFILE;
 const meshes=legacy?legacyCourseMeshes:courseMeshes;
 const art=legacy?(legacyBurrowArt[stage]??=makeBurrowScenery(drawTools,stage,undefined,{legacy:true})):burrowArt[stage];
 if(!meshes[stage]){campaignWorld[stage].backdrop();art.backdrop();meshes[stage]=verts.slice();}
 else{const bake=meshes[stage];for(let i=0;i<bake.length;i++)verts[i]=bake[i];}
 campaignWorld[stage].effects(t);art.effects(t,creature.found,creature.restStone);
 if(!labReplay&&!creature.found&&!assistedCrossing&&activeGuidance!=='assist')drawFireflies(fireflies,drawTools,t,motionPrefs.reduced());
}
const LAB_POSE=1.08;
let orbitPointer=null,burrowYaw=0;
let labHeading=LAB_POSE,labTarget=LAB_POSE,spinPointer=null;
let form=3,pal=4,stretch=.59,wander=false,goal=null,t=0,cycle=0,angle=.28,targetAngle=.28,zoom=1,close=true;
let design=specimen(DEFAULT),screen='lab',crt=true;
let creature={x:0,z:.1,face:.17,power:0};
let campaign=null,stage=0,campaignWrite=0,campaignSaved=true,replaying=false,resettingGame=false;
const level=()=>inSandbox()?{
 name:sandbox.title,left:sandbox.left,right:sandbox.right,leftName:courseNames[sandbox.left],rightName:courseNames[sandbox.right],
 brief:'Test course · Find the glow seed on the far bank.',tips:{
  align:'Line up with the centre of the lane.',bank:'The bank blocks the middle. Use either crossing.',
  mud:'Back on dry ground. Spread the load with broader feet, more legs, or a smaller body.',
  balance:'This ridge needs feet on both sides.',grip:'The loose stone needs a more stable build with grippier feet.',
 },
}:HABITATS[stage];
const expedition=$('#expedition-journal');
const yardSpawn=()=>({x:0,z:2.26,face:Math.PI,power:0});
let yardPlayer=yardSpawn(),yardState=newJumpCourse(),practiceState=newJumpCourse(),trailLineUp=null,trailStatus='';
let roamPlayer=creature,burrowPlayer=newBurrow(),habitat='burrow',coursePoints=[],chosenLane=null,noticeUntil=0;
const isBurrow=()=>screen==='play'&&habitat==='burrow';
const inWild=()=>screen==='play'&&habitat==='wild';
let fireflies=[],trailRoute=null;
function courseInitial(){
 if(assistedCrossing)return 'Choose a route for a guided crossing.';
 if(inSandbox())return 'Pick an entrance, then steer to the seed.';
 return 'Pick a route. Steer or tap 3 fireflies for '+TRAIL_PIGMENTS[stage].label+' dye.';
}
function courseNote(text,kind='hint'){
 const area=$('#burrow-message'),status=$('#burrow-status');
 if(status.textContent!==text)status.textContent=text;
 if(area.dataset.kind!==kind)area.dataset.kind=kind;
}
function furthest(){const next=campaign?.medals.findIndex(r=>!r)??0;return next<0?HABITATS.length-1:next;}
function persistCampaign(immediate=false){
 if(!campaign||labReplay||sandbox||resettingGame)return;
 campaign.design=specimen({...design,name:$('#specimen-name').value});
 clearTimeout(campaignWrite);
 const store=()=>{
  campaignSaved=writeCampaign(db,campaign);
  $('#expedition-saving').textContent=campaignSaved?'Saved in this browser.':'Saving is blocked. Progress will be lost when you close or reload.';
 };
 if(immediate)store();else campaignWrite=setTimeout(store,180);
}
function syncCampaignButton(){
 const h=$('#hatch'),unlocked=furthest();h.disabled=!partsLibrary;
 document.body.dataset.seedTrophy=campaign?.finished?'earned':'locked';
 syncTrailPigments();
 const journal=campaign?.finished&&!replaying;
 const destination=HABITATS[replaying?stage:unlocked];
 $('#hatch-action').textContent=sandbox?'Test course':journal?'Journal':replaying||retryCrossing?'Return':unlocked?'Continue expedition':'Expedition';
 $('#hatch-place').textContent=sandbox?sandbox.title:journal?'3 seeds found':destination.name;
 h.title=$('#hatch-place').textContent;
}
function showRecords(records){
 $('#journal-records').hidden=!records;
 $('#habitat-cards').hidden=records;
 $('#expedition-title').textContent=records?'Trail journal':'Choose a habitat';
 $('#journal-toggle').setAttribute('aria-expanded',String(records));
 $('#journal-toggle strong').textContent=records?'Choose a habitat':'Trail journal';
 $('#expedition-workshop').hidden=!records&&screen==='lab';
 $('#expedition-saving').hidden=!records&&campaignSaved;
 expedition.querySelector('.journal-scroll').scrollTop=0;
}
function openJournal(){
 if(!partsLibrary)return;
 const count=campaign?.medals.filter(Boolean).length??0;
 const earned=earnedPigments(campaign);
 $('#expedition-rewards').textContent=earned.length?'Pigments earned: '+earned.map(p=>p.label).join(', ')+'. Equip them in Colour.':'Catch all three fireflies on a winning route or clear both routes for a pigment.';
 $('#expedition-count').textContent=String(count)+' / 3 GLOW SEEDS';
 $('#expedition-copy').textContent=count===3?'Expedition complete! You found all three glow seeds.':'Find a glow seed to unlock the next habitat. Your first winning build for each route is saved here.';
 const cards=$('#habitat-cards');
 cards.replaceChildren();
 const list=$('#expedition-entries');
 list.replaceChildren(...HABITATS.map(({name},i)=>{
  const li=document.createElement('li'),heading=document.createElement('div'),label=document.createElement('h3'),note=document.createElement('small');
  heading.className='journal-habitat';label.textContent=name;
  const medal=campaign?.medals[i],history=(campaign?.crossings??[]).filter(row=>row.stage===i);
  const routes=new Set([medal,...(campaign?.discovered?.[i]??[]),...history.map(h=>h.route)].filter(Boolean));
  const missing=[...routes].filter(route=>!history.some(build=>build.route===route));
  const button=habitatCard(i,routes,i>furthest());
  button.addEventListener('click',()=>{expedition.close();launchHabitat(i,true);});
  cards.append(button);
  if(!routes.size)return null;
  note.textContent=routes.size+' / 2 routes cleared';
  heading.append(label,note);li.append(heading);
  if(history.length){
   const tray=document.createElement('div');tray.className='expedition-specimens';
   for(const row of history){
    const variant=document.createElement('div'),thumb=document.createElement('div'),data=document.createElement('div'),title=document.createElement('strong'),route=document.createElement('small'),use=document.createElement('button');
    variant.className='journal-build';thumb.className='journal-build-thumb';thumb.setAttribute('aria-hidden','true');data.className='journal-build-copy';
    const specimenName=row.design.name||names[row.design.form];
    title.textContent=specimenName;route.textContent=routeNames(i)[row.route]+(campaign?.fireflies?.includes(row.route)?' · 3 fireflies':'');
    drawBodyThumb(thumb,row.design.form,row.design);
    use.type='button';use.textContent='Use build';use.setAttribute('aria-label','Use '+specimenName+' from '+route.textContent);
    use.addEventListener('click',()=>{expedition.close();selectScreen('lab');editingId='';showDesign(row.design,true);$('#creator-status').textContent='Loaded the first winning build from '+route.textContent+'.';});
    data.append(route,title);variant.append(thumb,data,use);tray.append(variant);
   }
   li.append(tray);
  }
  if(missing.length){const legacy=document.createElement('p');legacy.className='legacy-trail';legacy.textContent='No saved build for '+missing.map(route=>routeNames(i)[route]).join(', ')+'.';li.append(legacy);}
  return li;
 }).filter(Boolean));
 $('#expedition-saving').textContent=campaignSaved?'Saved in this browser.':'Saving is blocked. Progress will be lost when you close or reload.';
 showRecords(false);
 if(!expedition.open)expedition.showModal();
 cards.children[furthest()].focus({preventScroll:true});
}
let assistedCrossing=false,activeGuidance=null,retryCrossing=null;
function launchHabitat(index=furthest(),fresh=false){
 if(!partsLibrary)return;
 if(sandbox){launchSandbox();return;}
 if(!campaign)campaign={medals:[null,null,null],stage:0,finished:false,design};
 if(index!==stage||fresh||burrowPlayer.found){
  retryCrossing=null;
  fireflies=fireflyTrail(index);trailRoute=null;
  replaying=!!campaign.medals[index];
  const clean=newBurrow();if(isBurrow())creature=clean;
  stage=index;burrowYaw=0;burrowPlayer=clean;
  if(isBurrow())angle=targetAngle=0;
 }
 syncCampaignButton();persistCampaign(true);selectScreen('play');
}
function launchSandbox(){
 if(!sandbox||!partsLibrary)return;
 if(labReplay)restoreLabReplay();
 retryCrossing=null;
 const clean=newBurrow(sandbox);burrowYaw=0;burrowPlayer=clean;
 if(isBurrow())creature=clean;
 selectScreen('play','burrow');
}
const terrainIcons={tunnel:'M2 18V12a12 10 0 0 1 24 0v6h-6v-6a6 5 0 0 0-12 0v6z',crosswind:'M2 18v-6q0-8 12-8t12 8v6m-18 0v-6q0-3 6-3t6 3v6',ridge:'M2 17 11 7h6l9 10M11 7l-6 10m12-10 6 10',mud:'M2 4h24M5 10h17M2 16h24',reeds:'M3 17h22M9 17V5m0 7L5 8m13 9V3m0 8 5-4',scree:'M2 17l6-6 4 4 6-10 8 12'};
function routeHint(route){
 const traits=burrowTraits(partsLibrary,design);
 if(route==='mud'||route==='reeds')return traits[route]?'Wide feet ready':'Aim for stones';
 if(route==='scree')return traits.scree?'Grip ready':'Try digging claws';
 if(route==='ridge')return !traits.balanced?'Balance legs':traits.ridge?'Follow slabs':'Reduce size';
 const limit=route==='tunnel'?COURSE.height:1.01;
 if(traits.width>(route==='tunnel'?COURSE.width:1.48))return 'Reduce size';
 if(traits.height*CROUCH_SCALE>limit)return 'Lower height';
 return traits.height>limit?'Crouch to fit':route==='tunnel'?'Follow bends':'Stay centred';
}
function syncFireflies(){
 const counter=$('#fly-count');
 counter.hidden=inSandbox()||assistedCrossing||activeGuidance==='assist'||creature.found;
 counter.textContent=caughtCount(fireflies,trailRoute)+' / 3 fireflies';
}
function courseHud(){
 const h=level();
 $('#burrow-stage').textContent=inSandbox()?'COURSE BUILDER / PLAYTEST':'HABITAT 0'+(stage+1)+' / 03';
 $('#burrow-title').textContent=h.name;
 $('#burrow-left-name').textContent=h.leftName;$('#burrow-right-name').textContent=h.rightName;
 const hintLeft=inSandbox()?courseHints[h.left]:routeHint(h.left),hintRight=inSandbox()?courseHints[h.right]:routeHint(h.right);
 $('#burrow-tunnel-hint').textContent=hintLeft;$('#burrow-mud-hint').textContent=hintRight;
 const prefix=assistedCrossing?'Assisted run: ':'Walk to entrance: ';
 $('#burrow-tunnel').title=prefix+h.leftName;$('#burrow-mud').title=prefix+h.rightName;
 const assist=$('#route-assist');assist.setAttribute('aria-pressed',String(assistedCrossing));assist.textContent=assistedCrossing?'Assist on':'Assist off';assist.disabled=creature.found;
 $('#retry-crossing').hidden=!retryCrossing||creature.found;
 for(const [control,terrain] of [['tunnel',h.left],['mud',h.right]]){
  const button=$('#burrow-'+control),path=button.querySelector('svg path');
  if(path.getAttribute('d')!==terrainIcons[terrain])path.setAttribute('d',terrainIcons[terrain]);
  const side=control==='tunnel'?'Left':'Right',hint=control==='tunnel'?hintLeft:hintRight;
  if(inSandbox())button.setAttribute('aria-label',side+' route: '+courseNames[terrain]+'. '+hint);
  else button.removeAttribute('aria-label');
 }
 for(const k of ['tunnel','mud'])delete $('#burrow-'+k).dataset.fit;
 $('#burrow-seed').textContent=creature.found?'Glow seed found!':inSandbox()?h.brief:'Reach the glow seed';
 syncFireflies();
 const next=$('#burrow-restart');next.hidden=!creature.found&&!inSandbox();next.textContent=inSandbox()?'Restart course':stage<2?'Next habitat':'Finish expedition';
 for(const [lane,id] of [['left','tunnel'],['right','mud']]){
  const button=$('#burrow-'+id);button.setAttribute('aria-pressed',String(chosenLane===lane));button.disabled=creature.found;
 }
}
function clearRoute(){coursePoints=[];chosenLane=null;activeGuidance=null;}
function routeTo(lane,assist=assistedCrossing){
 if(!isBurrow()||creature.found)return;
 const h=level(),route=h[lane];
 if(!inSandbox())trailRoute=route;
 goal=null;keys.clear();chosenLane=lane;activeGuidance=assist?'assist':'approach';
 coursePoints=assist?routePoints(creature,route,stage,inSandbox()?sandbox:undefined,lane):routeApproachPoints(creature,lane);noticeUntil=0;
 courseNote(assist?'Assist: crossing via '+h[lane+'Name']+'.':coursePoints.length?'Walking to '+h[lane+'Name']+' entrance.':'Already on this route. Steer to cross.');
 if(!coursePoints.length)clearRoute();courseHud();
}
function nextHabitat(){
 if(inSandbox()){launchSandbox();return;}
 if(!isBurrow()||!creature.found)return;
 if(stage>=2){openJournal();return;}
 launchHabitat(stage+1,true);
}

let crouchOn=false,crouchVisual=0,jumpState=GROUNDED;
let walkMeters=0,ridge=false,hudTick=0,bestGen=0,bestScore=0;
let labReplay=null;
let race=null,raceGen=0,raceTime=0,racePhase=0,raceTilt=0,racePaused=false,raceComplete=false,raceReplay=false;
const trackX=x=>x-TRACK_END/2;const keys=new Set();let camera;
const names=FORMS;
const copy=BODIES.map(b=>b.tip);
function cameraState(){
 const lab=screen==='lab',play=screen==='play',portrait=portraitLayout.matches;
 const aspect=canvas.width/canvas.height;
 if(inWild()){
  const sin=Math.sin(angle),cos=Math.cos(angle),{x,z}=creature;
  const eye=[x+sin*5,4.28,z+cos*5],target=[x-sin*2.45,.64,z-cos*2.45];
  const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  const focal=2.05*clamp(aspect/1.08,.5,1);
  return {eye,forward,right,up,scale:[focal/aspect,focal]};
 }
 if(isBurrow()||screen==='trials'){
  const {eye,target,focal}=isBurrow()?campaignFraming({x:creature.x,z:creature.z,yaw:angle,aspect,portrait,view:!labReplay&&!inSandbox()?'trail':'follow'}):trialFraming(aspect);
  const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  return {eye,forward,right,up,scale:[focal/aspect,focal]};
 }
 const r=lab?(portrait?5.17:4.82):5.48,h=lab?2.17:2.45;
 const follow=.84;
 const origin=lab?[portrait?0:1.26,portrait?.94:1.04,0]:[creature.x*follow,portrait?1.24:1.05,creature.z*follow];
 const eye=[(lab?0:origin[0])+Math.sin(angle)*r+(lab&&!portrait?.81:0),h,origin[2]+Math.cos(angle)*r],forward=unit(sub(origin,eye));
 const right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
 const baseFocal=lab?(portrait?2.27:2.51):2.19;
 const focal=baseFocal*(play?clamp(aspect/.87,.52,1):lab&&portrait?clamp(aspect/1.10,.60,1):1);return {eye,forward,right,up,scale:[focal/aspect,focal]};
}
const sceneMeshes={};
const backTrack=()=>rgb(0x705b45);
function bakeScene(key,emit){
 if(!sceneMeshes[key]){emit();sceneMeshes[key]=verts.slice();}
 else{const mesh=sceneMeshes[key];for(let i=0;i<mesh.length;i++)verts[i]=mesh[i];}
}
const inJumpYard=()=>screen==='play'&&habitat==='jumpyard';
function drawRoam(){
 bakeScene('roam',()=>{
 roamWorld.backdrop();
 for(let i=1;i<island.length;i++)for(let j=0;j<36;j++){
  const k=(j+1)%36,a=island[i-1][j],b=island[i-1][k],c=island[i][k],d=island[i][j];
  const col=i===5?rgb(j%5===0?0xa59c5d:0x777448):sand[(i*3+j)%sand.length];
  tri(a,b,c,col);tri(a,c,d,i<5?sand[(i+j+1)%sand.length]:col);
 }
 for(let j=0;j<36;j++){const a=island[5][j],b=island[5][(j+1)%36];let a2=a.map((v,k)=>k===1?-.31:v*1.012),b2=b.map((v,k)=>k===1?-.31:v*1.012);quad(a,a2,b2,b,rgb(j%3===0?0x837486:0x6b5e7d),false);}
 for(const [x,z,s] of decor){disc(x,.021,z,s*1.35,s*.76,rgb(0x676c42),8);orb(x,.1,z,s,.18+s*.26,s*.76,stone[Math.round(Math.abs(x)*3)%3],x,0,7,4);}
 for(const g of foliage){
  const {x,z,s,t:k,h}=g;if(Math.hypot(x,z)>4.1)continue;const c=fol[Math.floor(k*4)];
  if(k<.13){stalk([x,.01,z],[x+s*.1,s*.85,z],s*.1,s*.067,rgb(0xc6af6b));orb(x+s*.1,s*.8,z,s*.52,s*.22,s*.43,rgb(h>.55?0xe6965c:0xe5b467),0,0,6,4);}
  else for(let i=0;i<4;i++){const a=(i+2*k)*1.7,dx=Math.cos(a)*s*.45,dz=Math.sin(a)*s*.45,y=s*(.45+i*.17);tri([x-dz*.26,.018,z+dx*.26],[x+dz*.26,.018,z-dx*.26],[x+dx,y,z+dz],c,false);}
 }
 for(const [x,z,sz] of [[-3.08,.67,.63],[2.95,.61,.50],[-2.11,-1.9,.43],[1.97,-1.95,.52],[-1.34,2.82,.55],[2.5,2.48,.34]]){
  const top=[x,.55*sz+.08,z];
  stalk([x,.02,z],top,.032,.024,rgb(0x52743d),5);
  for(let i=0;i<5;i++){const a=i*TAU/5;const e=[x+Math.cos(a)*sz*.48,top[1]+.13*sz,z+Math.sin(a)*sz*.48];const v=[x+Math.cos(a+.29)*sz*.31,top[1]+.16*sz,z+Math.sin(a+.29)*sz*.31];const w=[x+Math.cos(a-.29)*sz*.31,top[1]+.09*sz,z+Math.sin(a-.29)*sz*.31];
   tri(top,v,e,rgb(0xf485c9),false);tri(top,e,w,rgb(0xcd579c),false);}
  orb(...top,.12*sz,.10*sz,.12*sz,rgb(0xffd06c),0,0,6,4);
 }
 });
 roamWorld.effects(t);fieldMarks.draw(t,drawTools);
 if(inJumpYard()){
  quad([-1.26,.027,2.9],[1.26,.027,2.9],[1.26,.027,-2.93],[-1.26,.027,-2.93],rgb(0x796d68),false);
  for(const x of [-1.14,1.14]){
   for(let z=-2.78;z<2.9;z+=.39)disc(x,.036,z,.035,.094,rgb(0xa8d2a3),5);
   stalk([x,.034,-2.53],[x,.78,-2.53],.035,.028,rgb(0x514359),5);
   orb(x,.78,-2.53,.09,.068,.09,rgb(0xc8dfa2),0,0,6,4);
  }
  drawJumpCourse(LEAPFEN,drawTools,yardState.cleared);return;
 }
 drawJumpCourse([PRACTICE_LEDGE],drawTools,practiceState.cleared);
 drawFreewalkTerrain(drawTools,t);

 drawFreewalkActivities(freewalkState,t,{disc,orb,quad,tri});
 for(let i=0;i<3;i++){const o=seeds[i];if(o.found)continue;
  const b=.34+.12*Math.sin(t*2.3+i);disc(o.x,.027,o.z,.24,.19,rgb(0x8c8a4d),10);
  orb(o.x,b,o.z,.107,.17,.107,rgb(0xffd765),t*2,0,5,4);orb(o.x,b,o.z,.052,.09,.052,rgb(0xfff8a7),-t,0,5,4);
  for(let k=0;k<3;k++){const a=t*1.8+k*TAU/3;orb(o.x+Math.cos(a)*.23,b-.04+k*.07,o.z+Math.sin(a)*.23,.021,.026,.021,rgb(0xfff0a0),0,0,4,3);}
 }
}
function drawTrial(){
 bakeScene('trial',()=>{
 trialWorld.backdrop();
  const colors=[0xbb965d,0x8a8462,0xaa9d87].map(rgb);
  TRACK.forEach((segment,i)=>{const a=trackX(segment.at),b=trackX(segment.end);
   quad([a,.043,-.48],[a,.043,.48],[b,.043,.48],[b,.043,-.48],colors[i],false);
   for(const z of [-.49,.43])quad([a,.047,z],[a,.047,z+.063],[b,.047,z+.063],[b,.047,z],rgb(0xeccd87),false);
   for(let j=1;j<5;j++){const xx=a+(b-a)*j/5,zz=-.31+j%3*.30;disc(xx,.049,zz,.041+i*.01,.027,stone[i],5);}
  });
  for(const at of [0,TRACK_END]){const x=trackX(at);
   stalk([x,.06,-.61],[x,.60,-.61],.035,.026,backTrack());
   stalk([x,.06,.59],[x,.60,.59],.035,.026,backTrack());
   stalk([x,.54,-.61],[x,.54,.59],.031,.031,rgb(0xf8d182));
  }
 });
 trialWorld.effects(t);
}
function drawStage(){
 const n=24,R=[2.12,2.05,1.93,1.78],Y=[-.327,-.225,-.036,.012];
 for(let j=0;j<n;j++){
  const a=j*TAU/n,b=(j+1)*TAU/n;
  const p=(i,t)=>[R[i]*Math.cos(t),Y[i],R[i]*Math.sin(t)*.51];
  quad(p(0,a),p(0,b),p(1,b),p(1,a),rgb(j%2?0x513f68:0x3d3154));
  quad(p(1,a),p(1,b),p(2,b),p(2,a),rgb(j%2?0x786087:0x624d72));
  quad(p(2,a),p(2,b),p(3,b),p(3,a),rgb(j%2?0xd291bd:0xb57aa7),false);
  tri([0,.014,0],p(3,b),p(3,a),rgb(j%2?0x726186:0x665779),false);
  if(j>=3&&j<=6){const v=(t,y)=>[2.135*Math.cos(t),y,2.135*Math.sin(t)*.51];quad(v(a+.018,-.245),v(b-.018,-.245),v(b-.018,-.309),v(a+.018,-.309),rgb(j===5?0x82f8e6:0x4bcabb),false);}
 }
 disc(0,.022,0,1.24,.665,rgb(0x776388),48);
 disc(0,.026,0,1.07,.59,rgb(0x685778),48);
}
let audioSurface=null;
let stepState=newStepState(),frameDelta=0,walkTest=null,lastChomp=-Infinity,lastFieldStep=0,lastFieldHint='';
const landedFeet=new Map();
const idleMotion=createIdleMotion();
function drawCreature(){
 const workshop=screen==='lab';
 const {x,z,face,power}=workshop?{x:0,z:0,face:labHeading,power:0}:creature;
 const view=(workshop?.92:1)*(BODIES[form].preview??1),sz=design.size*view;
 const ht=design.height*view*(workshop?1:lerp(1,CROUCH_SCALE,crouchVisual));
 const sunk=screen==='play'?(creature.sink??0)*.76:screen==='trials'?-.035:0;
 const lift=screen==='play'&&!labReplay?jumpState.height:0;
 const transform=([a,b,c])=>position(a*sz,b*ht,c*sz,x,-sunk+lift+(workshop?.016:0),z,face,race?raceTilt:0);
 const shadowSize=1-.46*Math.min(1,lift/.52);
 if(workshop){
  // Feathered shadow is on the floor, not painted across the character.
  const lightShift=[.15*sz,.064*sz];
  [[.93,.62,0x655375],[.79,.51,0x584665],[.66,.415,0x4e3c5a],[.50,.325,0x43334e]].forEach(([w,d,c],i)=>
   disc(x+lightShift[0],.032+i*.001,z+lightShift[1],w*sz,d*sz,rgb(c),32));
 }else if(sunk<.13)disc(x-.18*sz,.035,z-.05*sz,.71*sz*shadowSize,.43*sz*shadowSize,rgb(0x414638),18);
 labReplay?.ghost?.draw(drawTools,labReplay.clock,camera?.eye);
 const elapsed=(performance.now()-lastChomp)/1000;
 const reduced=motionPrefs.reduced();
 const resting=!document.hidden&&!spinPointer&&!labReplay&&!race&&power<.12&&lift===0&&document.body.dataset.rigEdit!=='on';
 const expression=idleMotion.tick(t,{design,screen,seedAge:elapsed,reduced,active:resting});
 const breath=idleBob(t,resting&&!reduced);
 const pose={design,surface:gl?coatTriangle:null,palette:palettes[pal],time:t,phase:race?racePhase:cycle,power,...expression,breath,kneeFlex:idleKneeFlex(breath,resting&&!reduced),
  emit:(a,b,c,col,lit)=>tri(transform(a),transform(b),transform(c),col,lit)};
 if(partsLibrary){
  if(workshop){
   for(const foot of creatureRig(partsLibrary,design).legs){
    const [fx,,fz]=transform(foot.foot);
    disc(fx+.026*sz,.040,fz+.019*sz,.205*sz,.164*sz,rgb(0x5b4868),14);
    disc(fx+.014*sz,.041,fz+.010*sz,.167*sz,.137*sz,rgb(0x4b3957),14);
    disc(fx,.042,fz,.124*sz,.108*sz,rgb(0x3b2c48),14);
   }
  }
  if(workshop)workshopBodyStart=verts.length;
  if(!workshop){
   if(lift>0){
    if(stepState.last)stepState=newStepState();
    const tuck=Math.min(.11,lift*.25);
    pose.activeFeet=new Map(creatureRig(partsLibrary,design).legs.map(l=>[l.id,[l.foot[0],l.foot[1]+tuck,l.foot[2]]]));
    assemble(partsLibrary,pose);return;
   }
   const anchors=creatureRig(partsLibrary,design).legs.map(l=>({...l,foot:[l.foot[0]*sz,0,l.foot[2]*sz]}));
   const root={x,z,face,scale:sz};
   const feet=stepFeet(stepState,anchors,root,frameDelta);
   if(!reduced)pose.lean=stepState.lean;
   if(screen==='play'&&!labReplay){
    for(const [id,f] of feet){
     if(f.planted&&landedFeet.get(id)===false&&power>.20){
      const surface=isBurrow()?crossingSurface(f.point[0],f.point[2],stage,inSandbox()?sandbox:undefined):audioSurface;
      const wet=surface==='mud'||surface==='reeds'||surface==='water';
      if(isBurrow()||inWild())fieldMarks.contact({x:f.point[0],z:f.point[2],at:t,kind:wet?'ripple':surface==='scree'?'skid':'foot',y:wet?.038:surface==='scree'?.07:.017});
      if(t>lastFieldStep+.18){lastFieldStep=t;fieldFX.play(wet?'wetStep':surface==='scree'?'scree':'step');}
     }
     const under=isBurrow()?crossingSurface(f.point[0],f.point[2],stage,inSandbox()?sandbox:undefined):null;
     if(isBurrow()&&f.planted&&under!=='mud'&&under!=='reeds'&&sunk<.12)disc(f.point[0],under==='scree'?.069:.039,f.point[2],.12*sz,.083*sz,rgb(0x393342),7);
     landedFeet.set(id,f.planted);
    }
   }
   pose.activeFeet=new Map([...feet].map(([id,f])=>[id,worldToCreature(f.point,root).map((x,i)=>x/(i===1?ht:sz))]));
   if(walkTest)walkTest.status.textContent=[...feet.values()].filter(f=>f.planted).length+' / '+feet.size+' feet planted';
  }
  assemble(partsLibrary,pose);return;
 }
 if(workshop)workshopBodyStart=verts.length;
 drawReferenceWobblet({...pose,step:Math.sin(pose.phase),
  line:(a,b,ra,rb,col,n)=>stalk(transform(a),transform(b),ra*sz,rb*sz,col,n),
  bead:(p,[a,b,c],col,n,l)=>orb(...transform(p),a*sz,b*ht,c*sz,col,face,0,n,l)});
}
function softwareDraw(a,fog,layers){
 const w=canvas.width,h=canvas.height,pro=[];
 ctx.clearRect(0,0,w,h);
 const [dx,dy]=a.offset??[0,0];
 for(let i=0;i<verts.length;i+=18){
  const q=[];let depth=0;
  for(let j=0;j<18;j+=6){const v=[verts[i+j]-a.eye[0],verts[i+j+1]-a.eye[1],verts[i+j+2]-a.eye[2]],z=dot(v,a.forward);
   if(z<=.20)break;
   q.push([Math.round((1+dx+dot(v,a.right)*a.scale[0]/z)*w*.5),Math.round((1-dy-dot(v,a.up)*a.scale[1]/z)*h*.5)]);depth+=z;
  }
  if(q.length<3)continue;
  const area=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[1][1]-q[0][1])*(q[2][0]-q[0][0]);
  if(Math.abs(area)<1)continue;
  const mix=clamp((depth/3-10)/18,0,1)*.62;
  const col=mixed(verts.slice(i+3,i+6),fog,mix).map(x=>Math.round(255*x));
  const layer=layers?(i<layers[0]?0:i<layers[1]?1:2):0;
  pro.push({q,depth,col,layer});
 }
 // With a painter renderer the stage top must never paint over a planted foot.
 pro.sort((a,b)=>a.layer-b.layer||b.depth-a.depth);
 ctx.lineJoin='round';ctx.lineWidth=.66;
 for(const {q,col} of pro){const style='rgb('+col.join(',')+')';ctx.strokeStyle=ctx.fillStyle=style;ctx.beginPath();ctx.moveTo(...q[0]);ctx.lineTo(...q[1]);ctx.lineTo(...q[2]);ctx.closePath();ctx.fill();ctx.stroke();}
}
const sceneFog=()=>inWild()?wild.course.fog:screen==='trials'?[.53,.40,.47]:isBurrow()?[[.43,.47,.62],[.40,.55,.60],[.54,.45,.66]][inSandbox()?0:stage]:screen==='play'?[.43,.48,.63]:[.60,.53,.45];
function render(){
 if(screen==='play'&&habitat==='roam'&&!document.hidden)spinPortrait?.(t,motionPrefs.reduced());
 camera=cameraState();
 anatomy.redraw();
 coatCoords.length=0;
 verts.length=0;if(screen==='lab'){drawStage();workshopStageEnd=verts.length;}else if(isBurrow())drawCourse();else if(screen==='trials')drawTrial();else if(inWild())wild.draw(bakeScene,drawTools,t,motionPrefs.reduced());else drawRoam();
 if(screen==='play'&&!labReplay)fieldMarks.draw(t,drawTools);
 drawCreature();
 drawGeometry(camera,sceneFog(),screen==='lab'?[workshopStageEnd,workshopBodyStart]:null);displayScene();
}
function drawGeometry(view,fog,layers,recipe=design){
 if(!gl){softwareDraw(view,fog,layers);return;}
 gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const {eye,right,up,forward,scale,offset=[0,0]}=view;
 for(const [key,val] of Object.entries({eye,right,up,forward}))gl.uniform3fv(u[key],val);
 gl.uniform3fv(u.fogColor,fog);gl.uniform2fv(u.scale,scale);gl.uniform2fv(u.offset,offset);const snap=view.offset ? .70 : .54;gl.uniform2f(u.pixels,canvas.width*snap,canvas.height*snap);
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.DYNAMIC_DRAW);
 if(coatCoords.length){
  const surface=new Float32Array(verts.length/6*4);
  surface.set(coatCoords,surface.length-coatCoords.length);
  gl.bindBuffer(gl.ARRAY_BUFFER,coatBuffer);
  gl.bufferData(gl.ARRAY_BUFFER,surface,gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(coatLocation);
  gl.vertexAttribPointer(coatLocation,4,gl.FLOAT,false,0,0);
  gl.uniform3fv(u.markings,markingColour(recipe,palettes[recipe.pal]));
 }else gl.disableVertexAttribArray(coatLocation);
 gl.drawArrays(gl.TRIANGLES,0,verts.length/6);
}
function fieldCardPortrait(recipe,pose=FIELD_CARD_CAMERA,gesture='chomp'){
 if(!partsLibrary)return screenCanvas;
 const {width,height,time,eye,target}=FIELD_PORTRAIT;
 const {yaw,zoom}=fieldCardPose(pose);
 const portrait=document.createElement('canvas');portrait.width=width;portrait.height=height;
 const ink=portrait.getContext('2d');if(!ink)return screenCanvas;
 const oldW=canvas.width,oldH=canvas.height;
 try{
  canvas.width=width;canvas.height=height;
  verts.length=0;coatCoords.length=0;
  const triangles=[],view=BODIES[recipe.form].preview??1;
  const sz=recipe.size*view,ht=recipe.height*view;
  const orient=([x,y,z])=>position(x*sz,y*ht,z*sz,0,0,0,yaw);
  assemble(partsLibrary,{design:recipe,surface:gl?coatTriangle:null,palette:palettes[recipe.pal],time,phase:0,power:0,...idlePortraitPose(gesture,recipe),
   emit:(a,b,c,col,lit)=>triangles.push([orient(a),orient(b),orient(c),col,lit])});
  const points=triangles.flatMap(([a,b,c])=>[a,b,c]),floor=Math.min(...points.map(p=>p[1]));
  const wide=Math.max(...points.map(p=>Math.abs(p[0])));
  for(const p of points)p[1]-=floor-.047;
  drawStage();
  const platform=clamp(wide*.63,.58,1.05);
  for(let i=0;i<verts.length;i+=6){verts[i]*=platform;verts[i+2]*=platform;}
  const stageEnd=verts.length;
  disc(0,.035,0,.72*sz,.40*sz,rgb(0x45394c),20);
  const bodyStart=verts.length;
  for(const [a,b,c,col,lit] of triangles)tri(a,b,c,col,lit);
  const forward=unit(sub(target,eye)),right=unit(cross(forward,[0,1,0])),up=cross(right,forward);
  const frame={eye,forward,right,up};
  const bounds=Array.from({length:verts.length/6},(_,i)=>verts.slice(i*6,i*6+3));
  drawGeometry({...frame,...zoomPortraitFrame(fieldPortraitFraming(bounds,frame),zoom)},[.60,.53,.45],[stageEnd,bodyStart],recipe);
  ink.imageSmoothingEnabled=false;ink.drawImage(canvas,0,0);
  ink.globalCompositeOperation='source-atop';ink.fillStyle=ink.createPattern(noiseTile,'repeat');ink.fillRect(0,0,width,height);
  return portrait;
 }finally{
  canvas.width=oldW;canvas.height=oldH;
 }
}
function resize(){
 const b=screenCanvas.getBoundingClientRect(),w=Math.round(clamp(b.width*.78,280,650)),h=Math.round(w*b.height/Math.max(1,b.width));
 if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;screenCanvas.width=w;screenCanvas.height=h;}
}
new ResizeObserver(resize).observe(screenCanvas);
const moves=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'];const has=(a,b)=>keys.has(a)||keys.has(b);
const messages=['Find the three glow seeds.','One seed! Two more to find.','Two seeds! One more to find.','All three seeds found. Nice work!'];
function setClose(v){close=v;$('#view').setAttribute('aria-pressed',String(v));$('#view').textContent=v?'◎ Close-up':'◎ Habitat';}
function wanderMode(value){if(value)setClose(false);wander=value;goal=null;$('#mode').textContent=wander?'AUTONOMOUS WALK':'HABITAT 01';}
let portraitId=-1,spinPortrait=null;
function refreshHud(){
 if(screen==='play'&&portraitId!==form){
  const panel=$('.hud-portrait');
  if(panel){
   spinPortrait=partsLibrary?turntable(panel,partsLibrary,design,palettes[design.pal]):null;
   if(!spinPortrait){panel.replaceChildren();drawBodyThumb(panel,form,design);}
   portraitId=form;
  }
 }
 const n=seeds.filter(s=>s.found).length;
 $('#hud-discoveries').textContent=Object.keys(freewalkState.completed).length+'/3';
 $('#hud-food').textContent=n+'/3';$('#hud-check').textContent=n===3?'✓':'□';
 $('#hud-name').textContent=design.name||names[form];$('#hud-lineage').textContent='GEN '+String(bestGen||1).padStart(2,'0');
 $('#hud-walk').textContent=walkMeters>=5?'✓':'□';$('#hud-ridge').textContent=ridge?'✓':'□';
 $('#hud-motion').style.width=(20+creature.power*80)+'%';$('#hud-charge').style.width=(n/3*100)+'%';$('#hud-fit').style.width=(bestScore?Math.min(100,bestScore/6):18)+'%';
 $('#hud-progress').textContent=(bestGen||0)+' / 6';$('#hud-evolution').style.width=(bestGen/6*100)+'%';
 $('#map-dot').style.left=(50+creature.x*10).toFixed(1)+'%';$('#map-dot').style.top=(50+creature.z*10).toFixed(1)+'%';
}
function resetSeeds(){walkMeters=0;ridge=false;seeds.forEach(s=>s.found=false);$('#seeds').textContent='◇ ◇ ◇';$('#status').textContent=messages[0];refreshHud();}
function selectScreen(next,wantedHabitat='burrow'){
 if(!['lab','play','trials'].includes(next))return;
 const leavingReplay=!!labReplay;if(labReplay)restoreLabReplay();
 if(screen==='play'&&!leavingReplay){
  if(habitat==='burrow'){
   burrowPlayer=creature;burrowYaw=targetAngle;
   if(next==='lab'&&creature.z<COURSE.near&&creature.z>COURSE.far){
    const bank=creature.z>(COURSE.near+COURSE.far)*.5?COURSE.near+.42:COURSE.far-.42;
    burrowPlayer={...creature,z:bank,sink:0,power:0};
   }
  }else if(habitat==='jumpyard')yardPlayer=creature;else if(habitat==='roam')roamPlayer=creature;
 }
 if(race&&next!=='trials')endTrial();
 if(wander)wanderMode(false);
 goal=null;trailLineUp=null;keys.clear();clearRoute();orbitPointer=null;delete screenCanvas.dataset.spinning;
 if(next!=='lab'&&anatomy.active())makerTab('shape');
 if(next!=='play'&&walkTest){walkTest.status.hidden=true;walkTest=null;}
 stepState=newStepState();audioSurface=null;fieldMarks.clear();landedFeet.clear();lastFieldHint='';crouchOn=false;crouchVisual=0;jumpState=GROUNDED;
 screen=next;lastChomp=-Infinity;document.body.dataset.screen=screen;
 if(next==='play'){roamTraits=null;habitat=wantedHabitat;creature=inWild()?wild.state.player:habitat==='burrow'?burrowPlayer:habitat==='jumpyard'?yardPlayer:roamPlayer;}
 document.body.dataset.habitat=next==='play'?habitat:'';
 const toolbar=next==='trials'?$('.console-nav'):$('.console-tools');
 const workshopButton=$('[data-screen-link=lab]');
 if(workshopButton.parentElement!==toolbar)toolbar.prepend(workshopButton);
 document.body.dataset.course=inWild()?wild.course.id:next==='play'&&habitat==='burrow'?String(inSandbox()?0:stage):'';
 $('#wild-hud').hidden=!inWild();
 screenCanvas.setAttribute('aria-label',next==='play'?'Live habitat. Drag to orbit the camera, tap terrain to move, and press Space to jump.':'Live 3D creature. Drag in the workshop to rotate.');
 $('#burrow-hud').hidden=!isBurrow();$('#habitat-mode').hidden=next!=='play'||inWild();
 $('#habitat-camera').hidden=next!=='play';syncCrouch();jumpFeedback('',0);
 $('#habitat-mode').textContent=inSandbox()?'Course Builder':habitat==='burrow'?'Free Walk':habitat==='jumpyard'?'Free Walk':level().name;
 syncJumpTrail(true);
 $('#sandbox-exit').hidden=!sandbox;
 for(const b of document.querySelectorAll('[data-screen-link]'))b.setAttribute('aria-pressed',String(b.dataset.screenLink===screen));
 if(screen==='lab'){syncCampaignButton();setClose(true);targetAngle=.28;$('#mode').textContent='CREATURE LAB';$('#status').textContent='LIVE SPECIMEN · ROTATE TO INSPECT';}
 if(isBurrow()){
  setClose(false);angle=targetAngle=burrowYaw;noticeUntil=0;
  courseNote(creature.found?(inSandbox()?'Course cleared. Restart to try another route.':'The glow seed is yours. '+(stage<2?'The next habitat is open.':'Your expedition is complete.')):courseInitial(),creature.found?'win':'hint');
  courseHud();
 }else if(inWild()){
  setClose(false);angle=targetAngle=0;audioSurface=wild.course.id==='tide'?'water':'grass';
  $('#mode').textContent=wild.course.name;
 }else if(screen==='play'){setClose(false);targetAngle=.08;if(inJumpYard()){angle=.08;$('#mode').textContent='JUMP MARSH';$('#status').textContent='Clear the three marked rails.';}else{if(walkMeters===0)creature.face=.99;$('#mode').textContent='FREE WALK';$('#status').textContent=messages[seeds.filter(o=>o.found).length];}}
 if(screen==='trials'){setClose(false);angle=targetAngle=.16;creature={x:trackX(0),z:0,face:Math.PI/2,power:0};$('#mode').textContent='TIDEWALK TRIALS';$('#status').textContent='Select Run evolution to begin.';}
 if(next==='play')screenCanvas.focus({preventScroll:true});
 refreshHud();resize();window.scrollTo(0,0);
}
function showTrialLog(){
 const shown=raceComplete?6:raceGen;
 const cells=Array.from({length:6},(_,i)=>{
  const v=i<shown?race.trials[i]:null;
  const d=document.createElement('div');
  d.className='trial-chip'+(v&&v.kept?' best':'')+(i===raceGen&&!raceComplete?' current':'');
  d.textContent='G'+String(i+1).padStart(2,'0')+(v?(v.kept?' ↑':' ·'):'');
  const score=document.createElement('b');score.textContent=v?Math.round(v.score)+(v.finish?' ✓':''):'—';d.append(score);return d;
 });
 $('#trial-log').replaceChildren(...cells);
}
function setRaceControls(on){
 for(const el of document.querySelectorAll('[data-part],#save-as-new,#head-range,#body-size,#body-height,#pigment-strength,#stride,#wander,#shuffle-specimen,#reset-specimen,#load-specimen'))el.disabled=on;
 for(const picker of [torsoPicker,...Object.values(partPickers)])picker.setDisabled(on||!partsLibrary&&picker!==torsoPicker);
 if(!on)$('#load-specimen').disabled=!$('#saved-specimens').value;
 $('#trial-step').hidden=!on||raceComplete;$('#trial-reset').hidden=!on;
 $('#trial-replay').disabled=!on||!raceComplete;
}
function setTrial(){
 raceTime=0;racePhase=0;raceTilt=0;racePaused=false;
 const n=(raceReplay?race.winner.gen:raceGen+1);
 $('#trial-index').textContent=String(n).padStart(2,'0')+' / 06';
 $('#trial-step').textContent='Pause';
 $('#mode').textContent=(raceReplay?'REPLAY':'TRIAL')+' / G'+String(n).padStart(2,'0');
 $('#status').textContent=raceReplay?'Replaying the winning gait.':'Testing the next gait on the same course.';
 $('#trial-note').textContent=raceReplay?'Winner replay.':'Generation '+n+' is on the course.';
 showTrialLog();
}
function beginTrial(){
 selectScreen('trials');wanderMode(false);setClose(false);targetAngle=.10;keys.clear();
 race=evolve({form,stride:stretch});raceGen=0;raceComplete=false;raceReplay=false;creature={x:trackX(0),z:0,face:Math.PI/2,power:0};
 setRaceControls(true);setTrial();
 if(portraitLayout.matches)window.scrollTo(0,0);
}
function endTrial(){
 race=null;raceComplete=false;raceReplay=false;raceTilt=0;setRaceControls(false);
 creature={x:0,z:.1,face:.17,power:0};setClose(true);resetSeeds();$('#mode').textContent='HABITAT 01';
 showEmpty();$('#trial-distance').textContent='0.00 m';$('#trial-index').textContent='01 / 06';$('#trial-marker').style.left='0%';$('#trial-best').textContent='—';$('#trial-ground').textContent='Packed sand';
 $('#trial-note').textContent='Try your creature as it is, then change its leg length and run again. Distance, slipping and balance all count.';
}
function showEmpty(){const log=$('#trial-log');log.replaceChildren(...Array.from({length:6},(_,i)=>{const d=document.createElement('div');d.className='trial-chip';d.textContent='G0'+(i+1)+' / —';return d;}));}
function updateTrial(dt){
 if(raceComplete||racePaused)return;
 raceTime+=dt*2.75;
 const run=raceReplay?race.winner:race.trials[raceGen],frames=run.frames;
 const i=Math.min(frames.length-1,Math.floor(raceTime*30)),a=frames[i],b=frames[i+1]||a;
 const progress=clamp((raceTime-a.t)*30,0,1),distance=lerp(a.x,b.x,progress);
 creature.x=trackX(distance);creature.z=lerp(a.tilt,b.tilt,progress)*.22;creature.face=Math.PI/2;creature.power=clamp(lerp(a.v,b.v,progress)*1.7,0,1);
 raceTilt=lerp(a.tilt,b.tilt,progress);racePhase=lerp(a.phase,b.phase,progress);
 $('#trial-distance').textContent=distance.toFixed(2)+' m';
 $('#trial-ground').textContent=a.ground;
 $('#trial-marker').style.left=(100*distance/TRACK_END).toFixed(1)+'%';
 if(raceTime<run.time+.45)return;
 if(!raceReplay)$('#trial-best').textContent=Math.round(run.bestScore);
 if(!raceReplay&&raceGen<5){raceGen++;setTrial();return;}
 raceComplete=true;creature.power=0;bestGen=race.winner.gen;bestScore=race.winner.score;refreshHud();setRaceControls(true);showTrialLog();
 $('#mode').textContent='TRIAL COMPLETE';
 $('#status').textContent='Best gait: generation '+race.winner.gen+'.';
 const change=Math.round(race.winner.score)-Math.round(race.trials[0].score);
 $('#trial-note').textContent='Generation '+race.winner.gen+' scored '+Math.round(race.winner.score)+' (+'+change+' vs. the starting gait). '+(race.winner.finish?'It finished the course in '+race.winner.time.toFixed(1)+' s.':'It reached '+race.winner.distance.toFixed(2)+' m.');
}
function syncCrouch(){
 const b=$('#burrow-crouch'),pressed=crouchOn||creature.crouched===true,underRoof=pressed&&!crouchOn;
 b.hidden=screen!=='play'||inJumpYard()||inWild()||!!labReplay;b.disabled=underRoof||(isBurrow()&&!!creature.found);
 b.setAttribute('aria-pressed',String(pressed));
 b.querySelector('span').textContent=underRoof?'Under roof':pressed?'Stand':'Crouch';
}
function toggleCrouch(){
 if(screen!=='play'||inJumpYard()||inWild()||(isBurrow()&&creature.found)||labReplay||(!crouchOn&&creature.crouched===true))return;
 crouchOn=!crouchOn;syncCrouch();
}
const jumpControl=$('#habitat-jump');
function spaceAbove(){return jumpRoom(creature,{burrow:isBurrow(),stage,layout:inSandbox()?sandbox:undefined})&&(habitat!=='roam'||!freewalkRoof(creature.x,creature.z,.18));}
function syncJumpTrail(force=false){
 const panel=$('#jump-trail'),yard=inJumpYard();
 panel.hidden=screen!=='play'||isBurrow()||inWild()||!!labReplay;
 if(panel.hidden)return;
 const state=yard?yardState:practiceState,goalCount=yard?LEAPFEN.length:1;
 const note=state.cleared.length===goalCount?(yard?'Course cleared. Try a different build.':'Practice clear. Try Jump Marsh next.'):
  state.blocked?'Jump while moving to clear the rail.':
  yard?'Head down the lane. Jump each ledge.':'Try hopping over the low gold rail.';
 const linedUp=!yard&&Math.hypot(creature.x-PRACTICE_LEDGE.x,creature.z-(PRACTICE_LEDGE.z+.78))<.20;
 const key=[yard,state.cleared.length,note,!!trailLineUp,linedUp].join('|');
 if(!force&&key===trailStatus)return;trailStatus=key;
 $('#jump-trail-title').textContent=yard?'Jump Marsh':'Practice rail';
 $('#jump-trail-score').textContent=state.cleared.length+' / '+goalCount;
 $('#jump-trail-note').textContent=note;
 $('#jump-lineup').textContent=yard?'Retry course':trailLineUp?'Lining up…':linedUp?'Run at rail':'Line up';
 $('#jump-yards').textContent=yard?'Free Walk':'Jump Marsh';
 $('#jump-run').hidden=!yard;
 $('#terrain-range').hidden=yard;
}
function openJumpYard(){
 yardPlayer=yardSpawn();yardState=newJumpCourse();selectScreen('play','jumpyard');
}
$('#jump-lineup').addEventListener('click',()=>{
 if(inJumpYard()){openJumpYard();return;}
 if(screen==='play'&&!isBurrow()){
  const at=[PRACTICE_LEDGE.x,PRACTICE_LEDGE.z+.78];
  if(Math.hypot(creature.x-at[0],creature.z-at[1])<.20){trailLineUp=null;goal=[PRACTICE_LEDGE.x,PRACTICE_LEDGE.z-.76];}
  else{trailLineUp=at;goal=at;}
  syncJumpTrail(true);
 }
});
$('#jump-yards').addEventListener('click',()=>inJumpYard()?selectScreen('play','roam'):openJumpYard());
$('#jump-run').addEventListener('click',()=>{if(inJumpYard()){trailLineUp=null;goal=[0,-2.83];}});

// Pointer-operated course buttons shouldn't keep Space bound to their old action.
screenCanvas.tabIndex=-1;
document.addEventListener('click',e=>{
 const b=e.target instanceof Element?e.target.closest('button'):null;
 if(e.detail>0&&b&&screen==='play'&&!document.querySelector('dialog[open]')){
  screenCanvas.focus({preventScroll:true});
 }
});
let terrainTarget=null,terrainMessage='';
const terrainNote=$('#terrain-readout'),terrainCross=$('#terrain-cross');
for(const control of document.querySelectorAll('[data-terrain-test]'))control.addEventListener('click',()=>{
 if(screen!=='play'||habitat!=='roam')return;
 const site=TERRAIN_RANGE.find(s=>s.id===control.dataset.terrainTest);if(!site)return;
 const [x,z]=terrainStart(site);
 creature=roamPlayer={x,z,face:Math.PI,power:0,sink:0,lastDry:[x,z],crouched:crouchOn};
 terrainTarget=site;for(const b of document.querySelectorAll('[data-terrain-test]'))b.setAttribute('aria-pressed',String(b===control));terrainCross.hidden=false;goal=null;trailLineUp=null;jumpState=GROUNDED;
 goal=null;stepState=newStepState();landedFeet.clear();targetAngle=0;
 terrainMessage=site.name+' · ready. Move through or steer yourself.';
 terrainNote.textContent=terrainMessage;
});
terrainCross.addEventListener('click',()=>{
 if(screen==='play'&&habitat==='roam'&&terrainTarget){trailLineUp=null;goal=terrainEnd(terrainTarget);}
});
function roamTerrain(candidate,dt){
 const before=creature;
 const state=stepFreewalkTerrain(creature,candidate,roamTraits??=burrowTraits(partsLibrary,design),{dt,crouch:crouchOn});
 creature=state.player;
 if(state.surface!==audioSurface){
  if(state.surface==='water')fieldFX.play('splash');
  else if(state.surface==='mud')fieldFX.play('mud');
  audioSurface=state.surface;
 }
 if(before.crouched!==creature.crouched)syncCrouch();
 if(state.rescued){goal=null;trailLineUp=null;fieldFX.play(state.surface==='water'?'splash':'mud');}
 else if(state.surface==='tunnel'&&state.feedback?.startsWith('Roof'))goal=null;
 if(state.feedback){
  const label=state.feedback+(state.surface==='water'||state.surface==='mud'?' · '+Math.round((state.peakSink??creature.sink)*100)+'% sink':'');
  if(label!==terrainMessage){terrainMessage=label;terrainNote.textContent=label;}
  if(state.rescued)$('#status').textContent=state.feedback;
 }
}
const jumpNote=$('#jump-feedback');
let jumpNoteUntil=0,touchJumpAt=-Infinity;
function jumpFeedback(label,seconds){
 jumpNote.textContent=label;jumpNote.hidden=!label;jumpNoteUntil=t+seconds;
}
function requestJump(){
 if(screen!=='play'||(inWild()&&wild.state.finished)||labReplay||document.querySelector('dialog[open]')||jumpState.airborne)return;
 const room=spaceAbove(),sink=creature.sink??0,blocked=jumpBlockReason({room,sink});
 if(blocked){jumpFeedback(blocked,2.4);return;}
 if(walkTest){walkTest.status.hidden=true;walkTest=null;}
 // Crouch never locks the player out on clear ground: jump stands up first.
 if(crouchOn||creature.crouched){
  crouchOn=false;creature={...creature,crouched:false};syncCrouch();
 }
 const next=startJump(jumpState,{room,sink});
 if(next===jumpState)return;
 jumpState=next;
 jumpControl.dataset.airborne='true';jumpFeedback('Jump!',.36);
 fieldMarks.contact({x:creature.x,z:creature.z,at:t,kind:'hop',y:.058,strength:1.35});
 fieldFX.play('jump');
}
function stepFieldJump(dt){
 const room=spaceAbove();
 jumpState=advanceJump(jumpState,dt,{room});
 const airborne=String(jumpState.airborne);
 if(jumpControl.dataset.airborne!==airborne)jumpControl.dataset.airborne=airborne;
 if(!jumpNote.hidden&&t>=jumpNoteUntil)jumpNote.hidden=true;
 if(!jumpState.landed)return;
 stepState=newStepState();landedFeet.clear();
 const s=isBurrow()?crossingSurface(creature.x,creature.z,stage,inSandbox()?sandbox:undefined):audioSurface;
 fieldMarks.contact({x:creature.x,z:creature.z,at:t,kind:s==='mud'||s==='reeds'||s==='water'?'ripple':'hop',y:s==='scree'?.067:.049,strength:1.35});
 fieldFX.play(s==='water'?'splash':s==='mud'||s==='reeds'?'wetStep':'land');
}
jumpControl.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
 // Fire on contact so the second thumb can jump while the first steers.
 touchJumpAt=performance.now();e.preventDefault();requestJump();
});
jumpControl.addEventListener('click',e=>{
 if(e.detail===0||performance.now()-touchJumpAt>850)requestJump();
});
function updateBurrow(dt,side,up){
 let [dx,dz]=cameraMove(side,up,angle);
 if(side||up){if(chosenLane||coursePoints.length){clearRoute();courseHud();}goal=null;}
 else{
  const p=coursePoints[0]??goal;
  if(p){dx=p[0]-creature.x;dz=p[1]-creature.z;if(Math.hypot(dx,dz)<.050){if(coursePoints.length)coursePoints.shift();else goal=null;dx=dz=0;}}
  if(activeGuidance==='approach'&&!coursePoints.length){
   const hint=routeHint(level()[chosenLane]);
   clearRoute();courseNote(hint+'. '+(inSandbox()?'Steer or tap the ground to cross.':'Steer or tap a firefly.'));courseHud();
  }
 }
 const old=creature;
 creature=advanceBurrow(old,dx,dz,dt,1.95+stretch*.68,burrowTraits(partsLibrary,design),stage,inSandbox()?sandbox:undefined,{crouch:crouchOn,lift:jumpState.height});burrowPlayer=creature;
 if(old.crouched!==creature.crouched)syncCrouch();
 cycle+=dt*(7+stretch*4)*creature.power;
 const f=creature.feedback;
 if(!inSandbox()&&!old.found&&!assistedCrossing&&activeGuidance!=='assist'&&f!=='stone-reset'&&f!=='mud'){
  const fly=catchFirefly(fireflies,creature,t);
  if(fly){
   trailRoute=fly.route;
   const count=caughtCount(fireflies,trailRoute);
   fieldFX.play('fly'+count);syncFireflies();
   courseNote(count===3?'All three! Tap the seed or steer to it.':count+' of 3 caught. Follow the fireflies.','clear');
  }
 }
 if(f){
  const notes={
   high:'Bonk! Lower its Height or bend the spine to fit under the root.',
   wide:'Too wide between the roots. Try narrower legs or a smaller body.',
   align:'Line up with the two blue lamps to enter the tunnel.',
   bend:stage===1?'Off the stone spine. Follow the pale slabs.':'Roots block the straight line. Follow the gold stones around the bend.',
   'stone-reset':'Back on your last firm stone. Try the next step or retreat.',
   bank:'The roots block the middle. Go around through either crossing.',
   sinking:'Uh-oh, sinking! Back up to dry ground.',
   mud:'Back on dry ground. Try Webbed paddles in the creature editor.',
   ...level().tips,
   ...(f==='high'&&!crouchOn?{high:'Bonk! Try Crouch, or build a lower creature.'}:{}),
  };
  const blocked=['high','wide','mud','balance','grip','stone-reset'].includes(f);
  if(blocked&&f!==lastFieldHint&&!creature.found){
   const lane=chosenLane??(laneAt(old.x)==='tunnel'?'left':laneAt(old.x)==='mud'?'right':null);
   saveLastCrossing(f,lane?level()[lane+'Name']:'',old.crouched||crouchOn);if(lane){retryCrossing=lane;courseHud();}
  }
  if((blocked||f==='sinking')&&f!==lastFieldHint)fieldFX.play(f==='mud'||f==='sinking'||f==='stone-reset'?'mud':f==='grip'?'scree':'bonk');
  if((f==='grip'||f==='mud'||f==='balance'||f==='stone-reset')&&f!==lastFieldHint){
   fieldMarks.contact({x:old.x,z:old.z,at:t,kind:(f==='mud'||f==='stone-reset')?'ripple':'skid',y:f==='mud'?.043:.07,strength:1.65});
  }
  lastFieldHint=f;
  if((blocked||f==='bank'||f==='align'||f==='bend')&&(chosenLane||coursePoints.length)){clearRoute();courseHud();}
  if(blocked)goal=null;
  if(!creature.found&&(blocked||f==='sinking'||t>noticeUntil)){courseNote(notes[f]??'Try another build or take the other route.',blocked?'blocked':'hint');noticeUntil=t+(blocked?4.5:1.1);}
 }else if(creature.via!==old.via&&creature.via&&!creature.found){
  courseNote('You made it across. Tap the glow seed or steer to it.','clear');noticeUntil=t+5;
 }
 if(!old.found&&creature.found){
  const shown=level(),via=creature.via;
  saveLastCrossing('win',via===shown.left?shown.leftName:via===shown.right?shown.rightName:'',creature.crouched||crouchOn);
  lastChomp=performance.now();fieldFX.play('seed');goal=null;retryCrossing=null;clearRoute();syncCrouch();
  if(inSandbox()){courseNote('Course cleared! Your expedition is unchanged.','win');courseHud();return;}
  if(!campaign)campaign={medals:[null,null,null],stage:0,finished:false,design};
  const previousPigments=earnedPigments(campaign);
  campaign=recordCampaignCrossing(campaign,stage,via??shown.left,design,caughtCount(fireflies,via));
  const newPigment=earnedPigments(campaign).find(p=>!previousPigments.some(x=>x.id===p.id));
  courseNote((stage===2?'Expedition complete.':HABITATS[stage+1].name+' unlocked.')+(newPigment?' '+newPigment.label+' dye earned!':''),'win');
  persistCampaign(true);syncCampaignButton();courseHud();
 }
}
function updateWild(dt,side,up){
 if(document.hidden||document.querySelector('dialog[open]'))return;
 if(wild.state.finished){
  stepFieldJump(dt);
  creature.face=motionPrefs.reduced()?.36:turnYaw(creature.face,.36,dt);
  return;
 }
 let [dx,dz]=cameraMove(side,up,angle);
 if(side||up)goal=null;
 else if(goal){
  dx=goal[0]-creature.x;dz=goal[1]-creature.z;
  if(Math.hypot(dx,dz)<.105){goal=null;dx=dz=0;}
 }
 stepFieldJump(dt);
 const traits=burrowTraits(partsLibrary,design);
 const speed=1.42+BODIES[form].speed+stretch*.68;
 wild.step({dx,dz,dt,speed,lift:jumpState.height,bearing:traits.bearing});
 const state=wild.state;
 creature=state.player;
 if(state.spring&&!jumpState.airborne&&!state.finished){
  requestJump();jumpState={...jumpState,speed:4.16};
 }
 if(state.blocked||state.finished)goal=null;
 cycle+=dt*(9+stretch*5)*creature.power*(state.boost>0?1.52:1);
}
function update(dt){
 frameDelta=dt;
 const reduced=motionPrefs.reduced();
 t+=dt;if(screen==='lab'&&!spinPointer)labHeading=reduced?labTarget:wrap(labHeading+wrap(labTarget-labHeading)*Math.min(1,dt*11));
 zoom=reduced?Number(close):lerp(zoom,close?1:0,Math.min(1,dt*5));
 const lower=screen==='play'&&!!creature.crouched?1:0;
 crouchVisual=reduced?lower:lerp(crouchVisual,lower,Math.min(1,dt*15));
 angle=reduced?targetAngle:angle+wrap(targetAngle-angle)*Math.min(1,dt*6);
 if(race){updateTrial(dt);return;}
 if(labReplay){updateLabReplay(dt);return;}
 if(screen!=='play')return;
 const v=Number(has('ArrowRight','d'))-Number(has('ArrowLeft','a')),w=Number(has('ArrowUp','w'))-Number(has('ArrowDown','s'));
 if(isBurrow()){updateBurrow(dt,v,w);stepFieldJump(dt);return;}
 if(inWild()){updateWild(dt,v,w);return;}
 let [dx,dz]=cameraMove(v,w,angle);
 if(v||w){trailLineUp=null;if(walkTest){walkTest.status.hidden=true;walkTest=null;}if(close)setClose(false);if(wander)wanderMode(false);goal=null;}
 else{
  if(walkTest){
   const dest=walkTest.turn>.5?-.94:.94,err=dest-creature.x;
   if(Math.abs(err)<.11){walkTest.turn=1-walkTest.turn;walkTest.count++;}
   if(walkTest.count>=3){walkTest.status.hidden=true;walkTest=null;}
   else{dx=err;dz=-creature.z;}
  }
  if(wander&&!goal){const near=seeds.filter(x=>!x.found).sort((a,b)=>length(a.x-creature.x,a.z-creature.z)-length(b.x-creature.x,b.z-creature.z))[0];if(near)goal=[near.x,near.z];}
  if(goal){dx=goal[0]-creature.x;dz=goal[1]-creature.z;if(length(dx,dz)<.075){dx=0;dz=0;goal=null;trailLineUp=null;}}
 }
 const before=creature,yard=inJumpYard(),oldCourse=yard?yardState:practiceState;
 const candidate=stepCreature(creature,dx,dz,dt,BODIES[form].speed+stretch*.7);
 const jumpTravel=traverseJumps(oldCourse,creature,candidate,jumpState.height,yard?LEAPFEN:[PRACTICE_LEDGE],{track:yard});
 if(yard)creature=jumpTravel.player;else roamTerrain(jumpTravel.player,dt);
 if(yard)yardState=jumpTravel.state;else practiceState=jumpTravel.state;
 if(jumpTravel.state.cleared.length>oldCourse.cleared.length)fieldFX.play('seed');
 stepFieldJump(dt);syncJumpTrail();
 if(yard){cycle+=dt*(7+stretch*4)*creature.power;return;}
 walkMeters+=length(creature.x-before.x,creature.z-before.z);if(creature.z<-2.15)ridge=true;
 cycle+=dt*(7+stretch*4)*creature.power;if(t-hudTick>.10){refreshHud();hudTick=t;}
 const trail=stepFreewalkActivities(freewalkState,{...creature,traits:roamTraits??=burrowTraits(partsLibrary,design),dt,t});
 if(trail.justCompleted){try{db?.setItem(DISCOVERIES_KEY,JSON.stringify(trail.completed));}catch{}fieldFX.play('seed');lastChomp=performance.now();}
 if(trail.feedback!==freewalkState.feedback)$('#status').textContent=trail.feedback??messages[seeds.filter(o=>o.found).length];
 freewalkState=trail;
 const picked=pickSeed(seeds,creature.x,creature.z);
 if(picked!==-1){lastChomp=performance.now();fieldFX.play('seed');seeds[picked].found=true;if(wander)goal=null;const n=seeds.filter(o=>o.found).length;
  $('#seeds').textContent=Array.from({length:3},(_,i)=>i<n?'◆':'◇').join(' ');$('#status').textContent=messages[n];
  refreshHud();if(n===3){if(wander)wanderMode(false);$('#mode').textContent='HABITAT COMPLETE';}
 }
}
window.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if(isJumpKey(e)&&screen==='play'&&!labReplay&&!(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,a,[contenteditable]'))&&(!(e.target instanceof HTMLElement&&e.target.closest('button:focus-visible'))||e.target===jumpControl||e.code==='KeyJ')){e.preventDefault();if(!e.repeat)requestJump();return;}if(e.key.toLowerCase()==='c'&&screen==='play'&&!inJumpYard()&&!(e.target instanceof HTMLInputElement)){if(!e.repeat)toggleCrouch();return;}if(e.key==='Escape'&&labReplay){endLabReplay();return;}if((e.key==='Escape'||e.key.toLowerCase()==='b')&&screen!=='lab'){selectScreen('lab');return;}if(e.key.toLowerCase()==='r'&&!(e.target instanceof HTMLInputElement)){turnPreview(1);return;}if(e.target instanceof HTMLInputElement||screen!=='play')return;const k=e.key.length===1?e.key.toLowerCase():e.key;if(!moves.includes(k))return;e.preventDefault();keys.add(k);});
window.addEventListener('keyup',e=>keys.delete(e.key.length===1?e.key.toLowerCase():e.key));window.addEventListener('blur',()=>keys.clear());
document.querySelectorAll('[data-key]').forEach(b=>{
 const key=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(key);});
 for(const event of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(event,()=>keys.delete(key));
});
function turnPreview(direction){
 if(screen==='lab')labTarget=wrap(labTarget+direction*Math.PI/4);
 else targetAngle=wrap(targetAngle+direction*Math.PI/4);
}
screenCanvas.addEventListener('pointerdown',e=>{
 if(e.button!==0||!e.isPrimary)return;
 if(screen==='play'){
  if(orbitPointer)return;
  const r=screenCanvas.getBoundingClientRect();
  orbitPointer={id:e.pointerId,x:e.clientX,y:e.clientY,width:r.width,yaw:angle,dragged:false};
  screenCanvas.setPointerCapture(e.pointerId);return;
 }
 if(screen!=='lab'||spinPointer)return;
 const bounds=screenCanvas.getBoundingClientRect();
 spinPointer={id:e.pointerId,x:e.clientX,angle:labHeading,width:bounds.width};
 screenCanvas.setPointerCapture(e.pointerId);
 screenCanvas.dataset.spinning='true';
 e.preventDefault();
});
screenCanvas.addEventListener('pointermove',e=>{
 if(screen==='play'&&orbitPointer?.id===e.pointerId){
  const d=orbitPointer;
  if(!d.dragged&&Math.hypot(e.clientX-d.x,e.clientY-d.y)<9)return;
  d.dragged=true;screenCanvas.dataset.spinning='true';
  targetAngle=angle=dragTurn(d.yaw,d.x-e.clientX,d.width);return;
 }
 if(screen!=='lab'||spinPointer?.id!==e.pointerId)return;
 labTarget=labHeading=dragTurn(spinPointer.angle,e.clientX-spinPointer.x,spinPointer.width);
});
function endSpin(e){
 if(spinPointer?.id!==e.pointerId)return;
 spinPointer=null;delete screenCanvas.dataset.spinning;
}
for(const event of ['pointerup','pointercancel','lostpointercapture'])screenCanvas.addEventListener(event,endSpin);
for(const event of ['pointercancel','lostpointercapture'])screenCanvas.addEventListener(event,e=>{
 if(orbitPointer?.id===e.pointerId){orbitPointer=null;delete screenCanvas.dataset.spinning;}
});
screenCanvas.addEventListener('pointerup',e=>{
 if(race||screen!=='play'||orbitPointer?.id!==e.pointerId)return;
 const dragged=orbitPointer.dragged;orbitPointer=null;delete screenCanvas.dataset.spinning;
 if(dragged||labReplay)return;
 const rect=screenCanvas.getBoundingClientRect();if(!camera)return;
 const px=(e.clientX-rect.left)/rect.width*2-1,py=1-(e.clientY-rect.top)/rect.height*2;
 const [u,v]=crt?curveInverse(px,py):[px,py];
 const xx=u/camera.scale[0],yy=v/camera.scale[1];
 const dir=camera.forward.map((v,i)=>v+camera.right[i]*xx+camera.up[i]*yy);
 if(dir[1]>=-.05)return;const at=-(camera.eye[1]-.02)/dir[1];
 const x=camera.eye[0]+dir[0]*at,z=camera.eye[2]+dir[2]*at;
 const distance=(point,height)=>{
  const delta=sub([point.x,height,point.z],camera.eye),depth=dot(delta,camera.forward);
  if(depth<=0)return Infinity;
  return Math.hypot((dot(delta,camera.right)*camera.scale[0]/depth-u)*rect.width/2,
   (dot(delta,camera.up)*camera.scale[1]/depth-v)*rect.height/2);
 };
 if(inWild()){goal=wild.target(distance)??[x,z];return;}
 if(isBurrow()&&!inSandbox()&&!creature.found){
  if(!assistedCrossing&&activeGuidance!=='assist'){
   const fly=fireflies.filter(point=>point.caught===null&&distance(point,.37)<22)
    .sort((first,second)=>distance(first,.37)-distance(second,.37))[0];
   if(fly){
    clearRoute();goal=null;trailRoute=fly.route;coursePoints=pathToFirefly(creature,fly,stage);courseHud();return;
   }
  }
  if(distance(COURSE.seed,.66)<Math.max(24,rect.height*.045)&&creature.z<0){
   const route=crossingSurface(creature.x,creature.z,stage);
   clearRoute();goal=null;coursePoints=route?routePoints(creature,route,stage):[[COURSE.seed.x,COURSE.seed.z]];courseHud();return;
  }
 }
 if(isBurrow()){if(creature.found)return;clearRoute();courseHud();goal=[clamp(x,-COURSE.half,COURSE.half),clamp(z,COURSE.front,COURSE.back)];return;}
 if(walkTest){walkTest.status.hidden=true;walkTest=null;}if(wander)wanderMode(false);if(close)setClose(false);goal=limitToIsland(x,z);
});
$('#view').addEventListener('click',()=>setClose(!close));
$('#camera').addEventListener('click',()=>turnPreview(1));
$('#orbit-left').addEventListener('click',()=>turnPreview(-1));
$('#orbit-right').addEventListener('click',()=>turnPreview(1));
$('#orbit-home').addEventListener('click',()=>{targetAngle=isBurrow()||inWild()?0:.17;});
$('#spin-prev').addEventListener('click',()=>turnPreview(-1));
$('#spin-next').addEventListener('click',()=>turnPreview(1));
$('#wander').addEventListener('click',()=>{if(screen!=='play'||isBurrow())selectScreen('play','roam');if(!wander&&seeds.every(s=>s.found))resetSeeds();wanderMode(!wander);});
$('#hatch').addEventListener('click',()=>{modeMenu.close();fieldFX.play('hatch');if(sandbox)launchSandbox();else if(replaying)launchHabitat(stage);else if(campaign?.finished)openJournal();else launchHabitat();});
$('#habitat-mode').addEventListener('click',()=>{if(sandbox){location.assign('./course-builder.html');return;}if(isBurrow()||inJumpYard())selectScreen('play','roam');else launchHabitat(stage);});
$('#route-assist').addEventListener('click',()=>{
 if(!isBurrow()||creature.found)return;
 assistedCrossing=!assistedCrossing;
 if(activeGuidance==='assist'&&!assistedCrossing){clearRoute();courseNote('Assist stopped. Steer to continue.');}
 else courseNote(courseInitial());
 courseHud();
});
$('#retry-crossing').addEventListener('click',()=>{if(retryCrossing)routeTo(retryCrossing,true);});
$('#burrow-crouch').addEventListener('click',toggleCrouch);
$('#burrow-tunnel').addEventListener('click',()=>routeTo('left'));
$('#burrow-mud').addEventListener('click',()=>routeTo('right'));
$('#burrow-edit').addEventListener('click',()=>selectScreen('lab'));
$('#burrow-restart').addEventListener('click',nextHabitat);
$('#sandbox-exit').addEventListener('click',()=>location.assign('./'));
$('#campaign-journal').addEventListener('click',openJournal);
$('#journal-toggle').addEventListener('click',()=>showRecords($('#journal-records').hidden));
$('#expedition-close').addEventListener('click',()=>expedition.close());
$('#journal-courses').addEventListener('click',()=>{expedition.close();wild.open();});
$('#expedition-workshop').addEventListener('click',()=>{replaying=false;expedition.close();syncCampaignButton();selectScreen('lab');});
window.addEventListener('pagehide',()=>persistCampaign(true));

for(const b of document.querySelectorAll('[data-screen-link]'))b.addEventListener('click',()=>b.dataset.screenLink==='play'?launchHabitat(stage):selectScreen(b.dataset.screenLink));
$('#crt-toggle').addEventListener('click',()=>{crt=!crt;document.body.dataset.crt=crt?'on':'off';$('#crt-toggle').setAttribute('aria-pressed',String(crt));try{window.localStorage.setItem('primordial.crt',String(crt));}catch{}});
$('#fullscreen').addEventListener('click',async()=>{
 try{if(document.fullscreenElement){await document.exitFullscreen();return;}
  if(!document.documentElement.requestFullscreen)throw new Error('Fullscreen unavailable.');
  await document.documentElement.requestFullscreen();
 }catch{
  if(screen==='lab')$('#creator-status').textContent='Fullscreen isn’t available here. You can still play.';
  if(isBurrow()&&!creature.found)courseNote('Fullscreen isn’t available here. You can still play.');
 }
});
document.addEventListener('fullscreenchange',()=>$('#fullscreen').setAttribute('aria-pressed',String(!!document.fullscreenElement)));
function choose(attr,value){document.querySelectorAll(`[${attr}]`).forEach(x=>x.setAttribute('aria-pressed',String(Number(x.getAttribute(attr))===value)));}
let db,savedDiscoveries;try{db=window.localStorage;savedDiscoveries=JSON.parse(db.getItem(DISCOVERIES_KEY));}catch{}
const settings=$('#game-settings'),dataOptions=$('#game-data-options'),dataConfirm=$('#game-data-confirm');
function showDataConfirmation(show){
 dataOptions.hidden=show;dataConfirm.hidden=!show;$('#game-data-error').hidden=true;
}
$('#game-settings-open').addEventListener('click',()=>{showDataConfirmation(false);settings.showModal();});
$('#game-settings-close').addEventListener('click',()=>settings.close());
$('#game-data-open').addEventListener('click',()=>{showDataConfirmation(true);$('#game-data-cancel').focus();});
$('#game-data-cancel').addEventListener('click',()=>{showDataConfirmation(false);$('#game-data-open').focus();});
settings.addEventListener('cancel',event=>{
 if(!dataConfirm.hidden){event.preventDefault();$('#game-data-cancel').click();}
});
function stopWritingGame(){
 resettingGame=true;clearTimeout(campaignWrite);
}
$('#game-data-clear').addEventListener('click',()=>{
 stopWritingGame();
 if(!clearGameData(db)){
  resettingGame=false;
  const error=$('#game-data-error');error.textContent='Unable to clear all game data. Check your browser storage settings and try again.';error.hidden=false;
  return;
 }
 if(location.hash)history.replaceState(null,'',location.pathname+location.search);
 location.reload();
});
window.addEventListener('storage',event=>{
 if(event.storageArea===db&&event.key===RESET_SIGNAL&&event.newValue){stopWritingGame();location.reload();}
});
const motionPrefs=attachMotionPreferences({body:document.body,storage:db});
for(const [key,values,set] of [
 ['scanlines',['off','low','normal','auto'],motionPrefs.setScanlines],
 ['motion',['reduced','full','auto'],motionPrefs.setMotion],
]){
 const slider=$('#'+key+'-preference'),value=$('#'+key+'-value');
 const sync=(id)=>{
  const label=id==='auto'?'System':id[0].toUpperCase()+id.slice(1);
  slider.value=String(values.indexOf(id));slider.setAttribute('aria-valuetext',label);value.textContent=label;
 };
 sync(motionPrefs.get()[key]);
 slider.addEventListener('input',()=>{const id=values[Number(slider.value)];if(id){set(id);sync(id);}});
}
let freewalkState=newFreewalkActivities(savedDiscoveries),roamTraits=null;
function syncTrailPigments(){
 const holder=$('#trail-pigments'),got=new Set(earnedPigments(campaign).map(p=>p.id));
 holder.replaceChildren(...TRAIL_PIGMENTS.map(p=>{
  const b=document.createElement('button');b.type='button';b.className='trail-swatch';b.disabled=!got.has(p.id);b.style.setProperty('--sw',p.swatch);
  b.textContent=p.label+(b.disabled?' · Locked':'');b.dataset.reward=String(p.id);b.setAttribute('aria-pressed',String(design.pal===p.id));
  b.addEventListener('click',()=>{if(!b.disabled)updateDesign({pal:p.id});});return b;
 }));
}

let collection=readSpecimens(db),editingId='',lastCrossing=readCrossing(db);
const crossingCompare=$('#crossing-compare'),compareOpen=$('#compare-crossing');
compareOpen.hidden=!lastCrossing;
function saveLastCrossing(outcome,route,crouched){
 const entry=crossingSnapshot({version:1,habitat:level().name,route,outcome,crouched,design});
 if(!entry)return;
 lastCrossing=entry;writeCrossing(db,entry);compareOpen.hidden=false;
}
function compareCell(tag,label){
 const cell=document.createElement(tag);cell.textContent=label;return cell;
}
compareOpen.addEventListener('click',()=>{
 const diff=compareBuilds(partsLibrary,lastCrossing,design);if(!diff)return;
 const {previous,draft,metrics,changes}=diff;
 $('#compare-caption').textContent=[previous.habitat,previous.route,previous.result,previous.crouched?'Crouching':'Standing'].filter(Boolean).join(' · ');
 for(const [id,value] of [['compare-before',previous.design],['compare-after',draft]]){
  const tile=$('#'+id);tile.replaceChildren();
  drawBodyThumb(tile,value.form,value);
  tile.append(compareCell('span',value.name||names[value.form]));
 }
 const rows=$('#compare-metrics');
 rows.replaceChildren(...metrics.map(m=>{
  const tr=document.createElement('tr'),th=compareCell('th',m.label);th.scope='row';
  tr.append(th,compareCell('td',m.previous),compareCell('td',m.current));return tr;
 }));
 const edits=$('#compare-changes');
 edits.open=false;edits.hidden=!changes.length;
 $('#compare-unchanged').hidden=!!changes.length;
 $('#compare-edits-label').textContent='Build changes ('+changes.length+')';
 $('#compare-edits').replaceChildren(...changes.map(change=>compareCell('li',change)));
 crossingCompare.showModal();
});
$('#compare-close').addEventListener('click',()=>crossingCompare.close());
crossingCompare.addEventListener('close',()=>compareOpen.focus({preventScroll:true}));
const buildHistory=makeBuildHistory(DEFAULT),fieldFX=makeFieldFX({storage:db}),fieldMarks=makeFieldMarks();
let historyGesture=null;
function syncHistory(){
 $('#build-undo').disabled=!buildHistory.canUndo();$('#build-redo').disabled=!buildHistory.canRedo();
}
function setHistoryGesture(e){historyGesture={group:'rig-'+e.pointerId+'-'+performance.now(),time:performance.now()};}
$('#rig-overlay').addEventListener('pointerdown',setHistoryGesture,true);
for(const event of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(event,()=>{historyGesture=null;});
$('#build-undo').addEventListener('click',()=>{showDesign(buildHistory.undo(),true,true,false);syncHistory();});
$('#build-redo').addEventListener('click',()=>{showDesign(buildHistory.redo(),true,true,false);syncHistory();});
const cardPreview=$('#gene-card-preview'),cardDistance=$('#gene-card-distance');
let cardPose=FIELD_CARD_CAMERA,cardGesture='chomp',cardFrame=0,cardPointer=null;
const fieldCardFont=document.fonts?.load('24px Primordial').catch(()=>null);
fieldCardFont?.then(()=>redrawFieldCard());
function syncCardGesture(direction=0){
 const choices=idlePortraitChoices(design);
 let index=choices.findIndex(c=>c.id===cardGesture);
 if(index<0)index=choices.findIndex(c=>c.id==='rest');
 const choice=choices[(index+direction+choices.length)%choices.length];
 cardGesture=choice.id;
 cardPreview.setAttribute('aria-label','Change creature pose: '+choice.label);
}
function advanceFieldCardPose(){syncCardGesture(1);redrawFieldCard();}
function makeFieldCardPreview(){
 const recipe=specimen({...design,name:$('#specimen-name').value});
 syncCardGesture();
 return makeSpecimenCard({design:recipe,viewCanvas:fieldCardPortrait(recipe,cardPose,cardGesture),stage});
}
function redrawFieldCard(){
 const panel=cardPreview.closest('[data-maker-panel]');
 if(cardFrame||panel.hidden)return;
 cardFrame=requestAnimationFrame(()=>{
  cardFrame=0;if(panel.hidden)return;
  try{
   const image=makeFieldCardPreview(),out=cardPreview.getContext('2d');
   out.clearRect(0,0,cardPreview.width,cardPreview.height);out.drawImage(image,0,0);
  }catch{
   const out=cardPreview.getContext('2d');
   out.fillStyle='#221c35';out.fillRect(0,0,cardPreview.width,cardPreview.height);
   out.fillStyle='#f0ddfb';out.font='28px Primordial,ui-monospace,monospace';out.fillText('Preview unavailable',45,80);
  }
 });
}
function setFieldCardPose(next){
 cardPose=fieldCardPose(next);
 const percent=Math.round(cardPose.zoom*100);
 cardDistance.value=String(percent);cardDistance.setAttribute('aria-valuetext',percent+' percent');
 $('#gene-card-zoom').value=percent+'%';redrawFieldCard();
}
const turnFieldCard=change=>setFieldCardPose({...cardPose,yaw:cardPose.yaw+change});
$('#gene-card-left').addEventListener('click',()=>turnFieldCard(-Math.PI/9));
$('#gene-card-right').addEventListener('click',()=>turnFieldCard(Math.PI/9));
$('#gene-card-reset').addEventListener('click',()=>setFieldCardPose(FIELD_CARD_CAMERA));
cardDistance.addEventListener('input',()=>setFieldCardPose({...cardPose,zoom:Number(cardDistance.value)/100}));
cardPreview.addEventListener('keydown',e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)advanceFieldCardPose();}
 else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turnFieldCard((e.key==='ArrowLeft'?-1:1)*Math.PI/9);}
 else if(e.key==='+'||e.key==='-'){e.preventDefault();setFieldCardPose({...cardPose,zoom:cardPose.zoom+(e.key==='+'?.05:-.05)});}
});
cardPreview.addEventListener('pointerdown',e=>{
 if(!e.isPrimary||e.button!==0)return;
 cardPointer={id:e.pointerId,x:e.clientX,y:e.clientY,yaw:cardPose.yaw,width:cardPreview.clientWidth,mode:'pending'};
 cardPreview.setPointerCapture(e.pointerId);
});
cardPreview.addEventListener('pointermove',e=>{
 const p=cardPointer;if(!p||p.id!==e.pointerId)return;
 const dx=e.clientX-p.x,dy=e.clientY-p.y;
 p.mode=portraitGesture(p.mode,dx,dy);
 if(p.mode==='turn')setFieldCardPose({...cardPose,yaw:dragTurn(p.yaw,dx,p.width)});
});
cardPreview.addEventListener('pointerup',e=>{
 const p=cardPointer;if(!p||p.id!==e.pointerId)return;
 cardPointer=null;
 const dx=e.clientX-p.x,dy=e.clientY-p.y,mode=portraitGesture(p.mode,dx,dy);
 if(mode==='pending')advanceFieldCardPose();
 else if(mode==='turn')setFieldCardPose({...cardPose,yaw:dragTurn(p.yaw,dx,p.width)});
});
// Assistive technology can activate the button without firing a pointer sequence.
cardPreview.addEventListener('click',e=>{if(e.detail===0&&!(e.pointerType))advanceFieldCardPose();});
for(const event of ['pointercancel','lostpointercapture'])cardPreview.addEventListener(event,e=>{if(cardPointer?.id===e.pointerId)cardPointer=null;});
async function saveFieldCard(){
 try{
  await fieldCardFont;
  makeFieldCardPreview().toBlob(blob=>{
   if(!blob){$('#creator-status').textContent='Could not make the field card.';return;}
   const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='primordial-field-card.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1600);
  },'image/png');
 }catch{$('#creator-status').textContent='The field card could not be generated on this browser.';}
}
$('#gene-card').addEventListener('click',saveFieldCard);
setFieldCardPose(FIELD_CARD_CAMERA);
function syncFx(){
 for(const [id,label,value] of [['sound-toggle','Sound',fieldFX.sound],['music-toggle','Music',fieldFX.music],['haptics-toggle','Haptics',fieldFX.haptics]]){
  const b=$('#'+id);b.textContent=label+(value?' on':' off');b.setAttribute('aria-pressed',String(value));
 }
 const quick=$('#sound-quick');
 quick.querySelector('span').textContent=fieldFX.sound?'ON':'OFF';
 quick.title=fieldFX.sound?'Turn sound off':'Turn sound on';
 quick.setAttribute('aria-label',quick.title);
 quick.setAttribute('aria-pressed',String(fieldFX.sound));
}
window.addEventListener('pointerdown',()=>{if(fieldFX.sound)fieldFX.unlock();});
window.addEventListener('keydown',()=>{if(fieldFX.sound)fieldFX.unlock();});
for(const id of ['sound-toggle','sound-quick'])$('#'+id).addEventListener('click',async ()=>{
 const active=!fieldFX.sound;
 const applied=fieldFX.setSound(active);
 syncFx();
 if(await applied && active)fieldFX.play('seed');
});
$('#music-toggle').addEventListener('click',()=>{fieldFX.setMusic(!fieldFX.music);syncFx();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)fieldFX.updateMusic(null);});
$('#haptics-toggle').addEventListener('click',()=>{fieldFX.setHaptics(!fieldFX.haptics);syncFx();});
syncFx();

function localDownload(name,text,type){
 const u=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1600);
}
$('#gene-export').addEventListener('click',()=>{
 try{localDownload('primordial-creature.json',specimenEnvelopeJSON({...design,name:$('#specimen-name').value}),'application/json');}
 catch{$('#creator-status').textContent='Could not export this creature.';}
});
$('#gene-import').addEventListener('click',()=>$('#gene-file').click());
$('#gene-file').addEventListener('change',async e=>{
 const f=e.target.files?.[0];e.target.value='';if(!f)return;
 try{
  if(f.size>128000)throw new Error('Creature file is too large.');
  let {design:d,name}=parseSpecimenEnvelope(await f.text());editingId='';showDesign({...d,name},true);
  $('#creator-status').textContent='Imported into the workshop. Your saved creatures are unchanged.';
 }catch(e){$('#creator-status').textContent=e.message||'Could not import this creature.';}
});
function updateCollection(){
 const sel=$('#saved-specimens');sel.replaceChildren();
 if(!collection.length)sel.add(new Option('No saved creatures',''));
 else for(const item of collection)sel.add(new Option(item.design.name,item.id));
 if(editingId)sel.value=editingId;
 $('#load-specimen').disabled=!sel.value||!!race;
}
function showDesign(raw,inspect=false,remember=true,record=remember,group){
 redrawFieldCard();
 design=specimen(raw);roamTraits=null;stepState=newStepState();({form,pal,stride:stretch}=design);
 torsoPicker.select(form);choose('data-pal',pal);for(const b of document.querySelectorAll('[data-reward]'))b.setAttribute('aria-pressed',String(Number(b.dataset.reward)===pal));
 for(const b of document.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',String(design[b.dataset.part]===b.dataset.value));
 $('#stride').value=Math.round(stretch*100);$('#strideVal').textContent=stretch<.4?'SHORT':stretch<.7?'MEDIUM':'LONG';
 $('#head-range').value=Math.round(design.head*100);$('#head-val').textContent=Math.round(design.head*100)+'%';
 for(const [id,k] of [['body-size','size'],['body-height','height'],['pigment-strength','pigment']]){const v=Math.round(design[k]*100);$('#'+id).value=v;$('#'+(k==='pigment'?'pigment':id)+'-val').textContent=v+'%';}
 for(const [key,picker] of Object.entries(partPickers))picker.select(design[key]);
 portraitId=-1;$('#body-label').textContent=names[form];
 $('#species').textContent=design.name||names[form];$('#speciesCopy').textContent=copy[form];$('#speciesNo').textContent=String(form+1).padStart(3,'0');
 $('#specimen-name').value=design.name;
 if($('#inspect-build').open)updateInspect();
 if(inspect&&!race){if(wander)wanderMode(false);setClose(true);}
 if(record){buildHistory.record(design,group);syncHistory();}
 if(remember)persistCampaign();
}
function updateInspect(){
 if(!partsLibrary)return;
 const traits=roamTraits??=burrowTraits(partsLibrary,design);
 const readings={height:traits.height.toFixed(2),width:traits.width.toFixed(2),feet:traits.feet+(traits.balanced?' · balanced':' · uneven stance'),bearing:traits.bearing.toFixed(2),grip:traits.grip.toFixed(2)};
 for(const [key,value] of Object.entries(readings))$('#inspect-'+key).textContent=value;
}
$('#inspect-build').addEventListener('toggle',()=>{if($('#inspect-build').open)updateInspect();});
function updateDesign(patch,inspect=true,group){
 showDesign({...design,name:$('#specimen-name').value,...patch},inspect,true,true,group);
}
function makerTab(value){
 const edit=value==='anatomy';
 if(anatomy.active()!==edit)anatomy.setOpen(edit);
 for(const b of document.querySelectorAll('[data-maker-tab]'))b.setAttribute('aria-pressed',String(b.dataset.makerTab===value));
 for(const section of document.querySelectorAll('[data-maker-panel]'))section.hidden=section.dataset.makerPanel!==value;
 if(value==='gene')redrawFieldCard();
 torsoPicker.reveal();for(const picker of Object.values(partPickers))picker.reveal();
}
for(const b of document.querySelectorAll('[data-maker-tab]'))b.addEventListener('click',()=>makerTab(b.dataset.makerTab));
$('#stride').addEventListener('input',e=>updateDesign({stride:Number(e.target.value)/100},true,{group:'stride'}));
for(const [id,k] of [['body-size','size'],['body-height','height'],['pigment-strength','pigment']])$('#'+id).addEventListener('input',e=>updateDesign({[k]:Number(e.target.value)/100},true,{group:k}));
$('#head-range').addEventListener('input',e=>updateDesign({head:Number(e.target.value)/100},true,{group:'head-scale'}));
const torsoRoot=$('#body-options').parentElement;
const torsoButtons=[...torsoRoot.querySelectorAll('[data-form]')];
const torsoPicker=bindRail(torsoRoot,{items:torsoButtons.map(b=>({id:Number(b.dataset.form),label:b.title})),pick:form=>updateDesign({form})});
const partFields={'head-piece':'headPiece','leg-piece':'legPiece','tail-piece':'tailPiece','back-piece':'backPiece','eye-piece':'eyes','crest-piece':'crest'};
const partPickers=Object.fromEntries(Object.entries(partFields).map(([id,key])=>[key,partPicker($('#'+id),{
 items:partsLibrary?(key==='eyes'?eyeRailItems(partsLibrary,PARTS.eyes):key==='crest'?PARTS.crest.map(label=>({...partsLibrary.get('crest-'+label.toLowerCase()),id:label,label})):PART_IDS[key].map(id=>partsLibrary.get(id))):[],pick:id=>updateDesign(key==='legPiece'?applyRigLegPart(design,id):{[key]:id}),
})]));
function drawBodyThumb(node,index,recipe=null){
 const canvas=document.createElement('canvas');canvas.width=96;canvas.height=64;canvas.setAttribute('aria-hidden','true');
 const g=canvas.getContext('2d');if(!g)return;

 const positions=[],pieces=[];
 const uv=([x,y,z])=>[z*.918+x*.4,-y+.10*z-.10*x,.92*x-.36*z];
 function poly(points,col,kind=0,width=1){const f=points.map(uv);positions.push(...f);pieces.push({f,col,kind,width,z:f.reduce((d,p)=>d+p[2],0)/f.length});}
 const palette=[rgb(0xa18ac4),rgb(0xe3d2f0),rgb(0x584569),rgb(0xe19bbc)];
 const model={design:recipe??specimen({...DEFAULT,form:index,...partDefaults(index),pal:2,crest:BODIES[index].crest,marks:'Plain'}),palette:recipe?palettes[recipe.pal]:palette,time:1,step:0,power:0,
  emit:(a,b,c,col)=>poly([a,b,c],col)};
 if(partsLibrary)assemble(partsLibrary,{...model,torsoOnly:!recipe});
 else drawReferenceWobblet({...model,
  line:(a,b,ra,rb,col)=>poly([a,b],col,1,(ra+rb)*.5),
  bead:(p,r,col)=>{const [x,y,z]=p;poly([[x,y+r[1],z],[x+r[0],y,z],[x,y-r[1],z],[x-r[0],y,z]],col);}
 });
 const bounds=[0,1].map(i=>[Math.min(...positions.map(p=>p[i])),Math.max(...positions.map(p=>p[i]))]);
 const [[xl,xh],[yl,yh]]=bounds,scale=Math.min(87/(xh-xl),57/(yh-yl));
 const plot=p=>[48+(p[0]-(xl+xh)/2)*scale,32+(p[1]-(yl+yh)/2)*scale];
 pieces.sort((a,b)=>b.z-a.z);
 g.lineJoin='round';g.lineCap='round';
 for(const {f,col,kind,width} of pieces){
  const [a,...rest]=f.map(plot);const tone='rgb('+col.map(v=>Math.round(v*255)).join(',')+')';
  g.beginPath();g.moveTo(...a);for(const p of rest)g.lineTo(...p);
  g.fillStyle=g.strokeStyle=tone;if(kind){g.lineWidth=Math.max(1,width*scale*1.5);g.stroke();}
  else{g.closePath();g.lineWidth=.45;g.fill();g.stroke();}
 }
 centerThumbnail(g);
 node.append(canvas);
}
for(const b of torsoButtons)drawBodyThumb(b.querySelector('.body-thumbnail'),Number(b.dataset.form));

for(const b of document.querySelectorAll('[data-pal]'))b.addEventListener('click',()=>updateDesign({pal:Number(b.dataset.pal)}));
for(const b of document.querySelectorAll('[data-part]'))b.addEventListener('click',()=>{
 const {part,value}=b.dataset;if(PARTS[part]?.includes(value))updateDesign({[part]:value});
});
$('#specimen-name').addEventListener('input',e=>{design=specimen({...design,name:e.target.value});$('#species').textContent=design.name||names[form];buildHistory.record(design,{group:'name'});syncHistory();persistCampaign();redrawFieldCard();});
$('#saved-specimens').addEventListener('change',e=>{$('#load-specimen').disabled=!e.target.value||!!race;});
$('#load-specimen').addEventListener('click',()=>{
 const item=collection.find(o=>o.id===$('#saved-specimens').value);
 if(!item||race)return;editingId=item.id;showDesign(item.design,true);$('#creator-status').textContent='Loaded '+item.design.name+'.';
});
function storeCurrent(asNew){
 if(race)return;
 if((asNew||!editingId)&&collection.length>=COLLECTION_LIMIT){$('#creator-status').textContent='Collection full. Load a creature to update it.';return;}
 const id=(!asNew&&editingId)||(crypto.randomUUID?.()||Date.now().toString(36));
 try{
  collection=saveSpecimen(db,collection,{...design,name:$('#specimen-name').value},id);
  editingId=id;showDesign(collection[0].design,false);updateCollection();$('#creator-status').textContent='Saved '+collection[0].design.name+' on this browser.';
 }catch{$('#creator-status').textContent='This browser blocked local saving.';}
}
$('#save-specimen').addEventListener('click',()=>storeCurrent(false));
$('#save-as-new').addEventListener('click',()=>storeCurrent(true));
$('#shuffle-specimen').addEventListener('click',()=>{editingId='';showDesign(shuffleSpecimen(),true);$('#creator-status').textContent='New random creature. Save it if you like it.';});
$('#reset-specimen').addEventListener('click',()=>{editingId='';showDesign(DEFAULT,true);makerTab('shape');$('#creator-status').textContent='Reset. Your saved creatures are unchanged.';});
const walkBadge=document.createElement('output');walkBadge.className='walk-badge';walkBadge.hidden=true;$('.view').append(walkBadge);
const anatomy=createRigEditor({
 enabled:!!partsLibrary,legOptions:partsLibrary?PART_IDS.legPiece.map(id=>partsLibrary.get(id)):[],getDesign:()=>design,apply:patch=>updateDesign(patch,true,historyGesture??undefined),
 preview:()=>{labTarget=1.58;labHeading=1.58;},
 onExit:()=>{makerTab('shape');$('[data-maker-tab="shape"]').focus({preventScroll:true});},
 getContext:()=>{
  if(!partsLibrary||!camera)return null;
  const layout=creatureRig(partsLibrary,design),b=screenCanvas.getBoundingClientRect(),factor=.92*(BODIES[form].preview??1);
  const project=p=>{
   const world=position(p[0]*design.size*factor,p[1]*design.height*factor,p[2]*design.size*factor,0,0,0,labHeading);
   const q=sub(world,camera.eye),z=dot(q,camera.forward);if(z<.20)return null;
   const nx=dot(q,camera.right)*camera.scale[0]/z,ny=dot(q,camera.up)*camera.scale[1]/z;
   const [u,v]=crt?curvePoint(nx,ny):[nx,ny];
   return [(u+1)*b.width*.5,(1-v)*b.height*.5];
  };
  return {rig:layout,project};
 },
 walk:()=>{selectScreen('play','roam');creature={x:-.90,z:0,face:Math.PI/2,power:0};creature.face=Math.PI/2;goal=null;walkBadge.hidden=false;walkTest={turn:0,count:0,status:walkBadge};},
});
function restoreLabReplay(){
 if(!labReplay)return;
 const {saved}=labReplay;labReplay=null;delete document.body.dataset.labReplay;
 $('#specimen-replay').hidden=true;
 // Restore the real expedition state before any normal screen change or save.
 stage=saved.stage;creature=saved.creature;burrowPlayer=saved.burrowPlayer;burrowYaw=targetAngle=saved.yaw;
 showDesign(saved.design,false,false,false);
}
function endLabReplay(){
 selectScreen('lab');evolutionLab.open();
}
function updateLabReplay(dt){
 const s=labReplay;if(!s||s.paused)return;
 const {result}=s;
 s.clock=Math.min(result.time,s.clock+dt);
 while(s.frame+1<result.frames.length&&result.frames[s.frame+1].at<=s.clock)s.frame++;
 const f=result.frames[s.frame],b=result.frames[s.frame+1]??f,k=b.at===f.at?0:clamp((s.clock-f.at)/(b.at-f.at),0,1);
 const isOver=s.clock>=result.time;
 creature={x:lerp(f.x,b.x,k),z:lerp(f.z,b.z,k),face:f.face+wrap(b.face-f.face)*k,sink:lerp(f.sink,b.sink,k),power:isOver?0:.8,found:isOver&&result.passed,crouched:f.crouched===true};
 cycle+=dt*creature.power*8.4;
 if(isOver){s.paused=true;$('#replay-toggle').textContent='Restart';if(result.passed)lastChomp=performance.now();}
 const tick=Math.round(s.clock*10);
 if(tick!==s.lastTick||isOver){s.lastTick=tick;$('#replay-status').textContent=isOver?(result.passed?'Crossing passed':result.reason):s.clock.toFixed(1)+' / '+result.time.toFixed(1)+' s';}
}
function beginLabReplay(result,draft,baseline=null,parentDesign=null){
 if(!result.frames?.length)return;
 const saved={stage,creature,burrowPlayer,design,yaw:burrowYaw};
 selectScreen('play','burrow');stage=result.stage;
 document.body.dataset.course=String(stage);document.body.dataset.labReplay='on';
 showDesign(draft,false,false,false);
 const ghost=baseline?.courseProfile===result.courseProfile?makeReplayGhost({pieces:partsLibrary,design:parentDesign,baseline}):null;
 labReplay={saved,result,ghost,clock:0,frame:0,paused:false,lastTick:-1};syncCrouch();
 creature={...result.frames[0],power:0,found:false};angle=targetAngle=0;
 $('#specimen-replay').hidden=false;$('#replay-label').textContent=HABITATS[stage].name+' replay'+(ghost?' · '+(ghost.hasModel?'Blue ghost':'Blue markers')+': parent':'');$('#replay-toggle').textContent='Pause';
}
$('#replay-toggle').addEventListener('click',()=>{
 const r=labReplay;if(!r)return;
 if(r.clock>=r.result.time){r.clock=0;r.frame=0;r.lastTick=-1;stepState=newStepState();}
 r.paused=!r.paused;$('#replay-toggle').textContent=r.paused?'Play':'Pause';
});
$('#replay-end').addEventListener('click',endLabReplay);
const evolutionLab=createEvolutionLab($('#evolution-lab'),{
 pieces:partsLibrary,storage:db,
 getTarget:()=>{
  if(sandbox)return null;
  const target=replaying?stage:furthest(),habitat=HABITATS[target];
  return {stage:target,route:target===stage&&retryCrossing?habitat[retryCrossing]:target===stage&&trailRoute?trailRoute:habitat.left};
 },
 getDesign:()=>({...design,name:$('#specimen-name').value}),apply:next=>{editingId='';showDesign(next,true);},
 replay:beginLabReplay,renderCreature:(node,d)=>{
  if(partsLibrary)node.append(fieldCardPortrait(d,{yaw:1.06,zoom:1},'rest'));
  else drawBodyThumb(node,d.form,d);
 },
 openGait:()=>selectScreen('trials'),
});
const wild=wildPlay({db,fx:fieldFX,exit:()=>selectScreen('lab'),start:continuing=>{
 const held=continuing?[...keys]:[];
 selectScreen('play','wild');
 for(const key of held)keys.add(key);
}});
const modeMenu=$('#game-modes'),modeOpener=$('#game-modes-open');
modeOpener.addEventListener('click',()=>modeMenu.showModal());
$('#game-modes-close').addEventListener('click',()=>modeMenu.close());
modeMenu.addEventListener('close',()=>{if(screen==='lab'&&!document.querySelector('dialog[open]'))modeOpener.focus({preventScroll:true});});
const chooseMode=(id,action)=>$('#'+id).addEventListener('click',()=>{modeMenu.close();action();});
chooseMode('mode-expedition',()=>openJournal());
chooseMode('mode-wild',wild.open);
chooseMode('mode-jumpyard',openJumpYard);
chooseMode('mode-gait',()=>selectScreen('trials'));
for(const id of ['open-evolution-lab','gene-lab'])$('#'+id).addEventListener('click',()=>evolutionLab.open(stage));
campaign=readCampaign(db);stage=furthest();fireflies=fireflyTrail(stage);
updateCollection();showDesign(campaign?.design??DEFAULT,false,false);buildHistory.reset(design);syncHistory();syncCampaignButton();
if(!partsLibrary){$('#creator-status').textContent='Part library could not load. Reload to try again.';for(const id of ['hatch','campaign-journal','open-evolution-lab','gene-lab'])$('#'+id).disabled=true;}
try{crt=window.localStorage.getItem('primordial.crt')!=='false';}catch{}
document.body.dataset.crt=crt?'on':'off';$('#crt-toggle').setAttribute('aria-pressed',String(crt));
selectScreen('lab');
if(sandbox)launchSandbox();
else if(location.hash.startsWith('#sandbox='))$('#creator-status').textContent='Course link could not be opened.';
showEmpty();
$('#trial-start').addEventListener('click',beginTrial);
$('#trial-reset').addEventListener('click',()=>selectScreen('play'));
$('#trial-step').addEventListener('click',()=>{racePaused=!racePaused;$('#trial-step').textContent=racePaused?'Resume':'Pause';});
$('#trial-replay').addEventListener('click',()=>{raceComplete=false;raceReplay=true;setRaceControls(true);setTrial();});
let last=performance.now();function frame(now){const dt=clamp((now-last)/1000,0,.045);last=now;update(dt);fieldFX.updateMusic(document.hidden?null:screen==='lab'?'workshop':'field');render();requestAnimationFrame(frame);}
resize();render();document.body.dataset.ready='true';document.body.dataset.renderer=gl?'webgl':'software';requestAnimationFrame(frame);

installGameSelects(document);
