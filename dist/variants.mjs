import {specimen,FORMS} from './creator.mjs';

// A local recipe library, not a language model. Route presets use the same
// size, stride and parts that the game physics reads.
const profiles={
 tunnel:[
  ['Slink',{form:0,height:.85,size:.75,head:1.1,stride:.07,headPiece:'head-frog',tailPiece:'tail-gecko',backPiece:'back-none',pal:2,marks:'Freckles'}],
  ['Root Scout',{height:.78,size:.78,head:.91,stride:.35,legPiece:'legs-stilt',tailPiece:'tail-gecko',backPiece:'back-none',pal:0,marks:'Freckles'}],
  ['Moss Crawler',{height:.80,size:.78,head:1,stride:.22,crest:'Leaves',backPiece:'back-wings',tailPiece:'tail-gecko',pal:4,marks:'Freckles'}],
 ],
 crosswind:[
  ['Moon Slink',{height:.75,size:.75,head:.75,stride:0,crest:'None',backPiece:'back-none'}],
  ['Low Glow',{height:.75,size:.80,head:.75,stride:0,crest:'Lanterns',backPiece:'back-none',marks:'Freckles'}],
  ['Slate Crawler',{form:9,height:.75,size:.75,head:.75,stride:0,headPiece:'head-gecko',crest:'None',backPiece:'back-none'}],
 ],
 mud:[
  ['Puddle Paddle',{height:.84,size:.85,legPiece:'legs-web',tailPiece:'tail-fin',crest:'Fins'}],
  ['Marsh Rover',{height:.82,size:.89,legPiece:'legs-web',tailPiece:'tail-bud',marks:'Stripe'}],
  ['Sedge Skimmer',{form:0,height:.76,size:.83,headPiece:'head-frog',legPiece:'legs-web',backPiece:'back-none',crest:'Sprouts'}],
 ],
 reeds:[
  ['Reed Paddler',{size:.79,height:.76,legPiece:'legs-web',backPiece:'back-none',tailPiece:'tail-fin'}],
  ['Marsh Hopper',{form:0,size:.83,height:.78,headPiece:'head-frog',legPiece:'legs-web',crest:'Sprouts'}],
  ['Pond Glider',{form:6,size:.80,height:.75,headPiece:'head-axolotl',legPiece:'legs-web',backPiece:'back-none',tailPiece:'tail-fin'}],
 ],
 ridge:[
  ['Thin Stride',{size:.75,legPiece:'legs-plank',head:.82,crest:'None'}],
  ['Crag Scout',{size:.75,legPiece:'legs-pads',head:.79,tailPiece:'tail-gecko',marks:'Stripe'}],
  ['Ledge Runner',{form:9,size:.75,headPiece:'head-gecko',head:.77,legPiece:'legs-plank',backPiece:'back-none'}],
 ],
 scree:[
  ['Gravel Digger',{height:.84,size:.85,legPiece:'legs-digger',backPiece:'back-none'}],
  ['Cliff Crawler',{height:.82,size:.86,legPiece:'legs-crab',tailPiece:'tail-bud',marks:'Stripe'}],
  ['Stone Burrower',{form:7,height:.76,size:.8,headPiece:'head-pangolin',legPiece:'legs-digger',crest:'None'}],
 ],
 floral:[
  ['Petal',{headPiece:'head-frog',eyes:'Round',crest:'Sprouts',marks:'Freckles',tailPiece:'tail-bud'}],
  ['Fernlet',{headPiece:'head-gecko',eyes:'Sleepy',crest:'Leaves',marks:'Stripe',backPiece:'back-frill'}],
  ['Pollen Puff',{form:4,headPiece:'head-tortoise',eyes:'Round',crest:'Antlers',tailPiece:'tail-bud',backPiece:'back-none'}],
 ],
 luminous:[
  ['Glowcap',{headPiece:'head-wedge',eyes:'Round',crest:'Lanterns',marks:'Freckles'}],
  ['Starlit',{headPiece:'head-axolotl',eyes:'Sleepy',crest:'Fins',marks:'Stripe',backPiece:'back-frill'}],
  ['Moonbeam',{form:6,headPiece:'head-axolotl',eyes:'Round',crest:'Lanterns',tailPiece:'tail-fin',backPiece:'back-wings'}],
 ],
 whimsical:[
  ['Bean',{headPiece:'head-frog',eyes:'Round',head:1.20,crest:'Sprouts',marks:'Freckles',tailPiece:'tail-bud'}],
  ['Peeper',{headPiece:'head-gecko',eyes:'Sleepy',head:.86,crest:'Lanterns',marks:'Stripe',backPiece:'back-frill'}],
  ['Pocket Beast',{form:4,size:.84,headPiece:'head-tortoise',eyes:'Round',head:1.13,crest:'Antlers',tailPiece:'tail-stinger'}],
 ],
};
const colours={tunnel:[0,3,4,6],crosswind:[2,5,6,0],mud:[3,0,4,6],reeds:[3,0,6,2],ridge:[6,0,2,7],scree:[7,6,4,0],floral:[5,0,1,4],luminous:[2,6,4,5],whimsical:[1,3,5,7,2]};
const coloursByWord=[
 [/(?:\bpink\b|\brose\b|\bmagenta\b)/,5],[/\b(?:violet|purple|lavender|lilac)\b/,2],
 [/\b(?:cyan|teal|aqua|turquoise)\b/,3],[/\b(?:blue|slate)\b/,6],
 [/\b(?:yellow|gold|golden)\b/,4],[/\b(?:green|olive)\b/,0],[/\b(?:red|coral)\b/,1],[/\b(?:orange|amber)\b/,7],
];
const groups={
 body:['form','size','height'],head:['headPiece','head','eyes','crest'],
 legs:['legPiece','stride'],colour:['pal','pigment','marks'],
 tail:['tailPiece'],back:['backPiece'],
};
const groupNames={body:'body',head:'face',legs:'feet',colour:'colour',tail:'tail',back:'back piece'};
const rule=[
 [/\b(?:scree|grip|grippy|cliff|claws?|gravel|traction|rocky)\b/,'scree'],
 [/\b(?:moonroot|crosswind|very low|low arch)\b/,'crosswind'],
 [/\b(?:ridge|balance|narrow|causeway|slim)\b/,'ridge'],
 [/\b(?:reedwater|reeds|deep water|deep mud|marsh)\b/,'reeds'],
 [/\b(?:mud|muddy|wet|wide|webbed|puddle|float|paddle|swim)\b/,'mud'],
 [/\b(?:low|short|tunnel|crawl|squat|compact|burrow)\b/,'tunnel'],
 [/\b(?:glowing|glow|lantern|star|stars|moon|luminous|night)\b/,'luminous'],
 [/\b(?:flowers?|floral|petal|leaves|fern|foliage|moss|plant|garden)\b/,'floral'],
];
const tags={
 tunnel:'A lower profile for the Flooded Burrow tunnel.',
 crosswind:'Designed to duck under Moonroot’s low arch.',
 mud:'A broad-footed idea for the Flooded Burrow mud crossing.',
 reeds:'A light, wide-footed idea for the deep reeds.',
 ridge:'A compact build for the narrow causeway ridge.',
 scree:'A grip-focused build for the Moonroot scree.',
 floral:'Plant-inspired shapes and markings.',
 luminous:'Moonlit colours and delicate illuminated accents.',
 whimsical:'A playful departure from the current creature.',
};
const round=n=>Math.round(n*1000)/1000;
const nextRandom=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
const hash=text=>{let s=2166136261;for(const c of text){s^=c.codePointAt(0);s=Math.imul(s,16777619);}return s>>>0;};
const changed=(a,b,group)=>groups[group].some(k=>a[k]!==b[k]);
const signature=d=>JSON.stringify(Object.values(groups).flat().map(k=>d[k]));

export function generateVariants(parent,{brief='',seed=1,locks=[]}={}){
 const base=specimen(parent);
 const text=typeof brief==='string'?brief.trim().toLowerCase():'';
 const intent=rule.find(([r])=>r.test(text))?.[1]??'whimsical';
 const focus=coloursByWord.find(([r])=>r.test(text))?.[1];
 const rng=nextRandom(hash(text+'\\'+String(seed)));
 const held=new Set(Array.isArray(locks)||locks instanceof Set?locks:[]);
 const customLegs=Array.isArray(base.rig.legs);
 const open=Object.keys(groups).filter(group=>!held.has(group)&&(!customLegs||group!=='legs'));
 const originalName=base.name||FORMS[base.form]||'Creature';
 const used=new Set([signature(base)]),choices=colours[intent],paletteStart=Math.floor(rng()*choices.length);
 return profiles[intent].map(([label,recipe],i)=>{
  const patch={...recipe};
  patch.pal=focus??recipe.pal??choices[(paletteStart+i)%choices.length];
  patch.pigment=round(Math.min(1,Math.max(0,base.pigment+[-.15,.04,.2][i]+(rng()-.5)*.045)));
  let proposal={...base};
  for(const group of open)for(const key of groups[group])if(key in patch)proposal[key]=patch[key];
  // Useful with nearly all locks on: vary the available design field.
  // Keep authored spine anchors and attached legs; they are part of the rig.
  let design=specimen(proposal);
  if(used.has(signature(design)))for(let k=0;k<24;k++){
   if(!open.length)break;
   proposal={...design};
   const group=open[k%open.length];
   if(group==='body')proposal.size=round(.755+((i*6+k+1)%20)*.025);
   if(group==='head')proposal.head=round(.755+((i*6+k+1)%24)*.025);
   if(group==='legs')proposal.stride=round(((i*7+k+1)%24)*.041);
   if(group==='colour')proposal.pigment=round(((i*7+k+1)%24)*.041);
   if(group==='tail')proposal.tailPiece=['tail-bud','tail-fin','tail-stinger','tail-gecko','tail-armour','tail-none'][(i+k)%6];
   if(group==='back')proposal.backPiece=['back-spines','back-shell','back-wings','back-armour','back-frill','back-none'][(i+k)%6];
   const candidate=specimen(proposal);
   if(!used.has(signature(candidate))){design=candidate;break;}
  }
  used.add(signature(design));
  const changedGroups=open.filter(group=>changed(design,base,group));
  const route=/^(tunnel|crosswind|mud|reeds|ridge|scree)$/.test(intent);
  let description=changedGroups.length
   ? (route&&!changedGroups.some(k=>['body','head','legs','back'].includes(k))?'Cosmetic changes only; this does not change its route fit.':tags[intent])
      +' Changes: '+changedGroups.map(k=>groupNames[k]).join(', ')+'.'
   : 'No editable features changed. Unlock a feature to get a different design.';
  if(changedGroups.length&&customLegs)description+=' Custom feet kept.';
  const suffix=' '+label;
  design=specimen({...design,name:originalName.slice(0,28-suffix.length).trimEnd()+suffix});
  return {label,description,design};
 });
}
