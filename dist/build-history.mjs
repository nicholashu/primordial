import {FORMS,specimen} from './creator.mjs';
import {PART_IDS} from './assembly.mjs';

const COALESCE_MS=500;
const MAX_HISTORY=200;
const MAX_RECIPE=16_384;
const FORMAT='primordial.specimen';
const own=(x,k)=>Object.prototype.hasOwnProperty.call(x,k);
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const equal=(a,b)=>{
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>own(b,k)&&equal(a[k],b[k]));
};

export function makeBuildHistory(initial,{limit=60}={}){
 const capacity=Number.isFinite(limit)?Math.max(2,Math.min(MAX_HISTORY,Math.floor(limit))):60;
 let entries=[specimen(initial)],index=0,previous=null;
 const current=()=>specimen(entries[index]);
 return {
  current,canUndo:()=>index>0,canRedo:()=>index+1<entries.length,
  record(design,{group,time=Date.now()}={}){
   const next=specimen(design);
   if(equal(next,entries[index]))return current();
   const merge=index>0&&index===entries.length-1&&group!=null&&previous?.group===group&&
    Number.isFinite(time)&&time>=previous.time&&time-previous.time<=COALESCE_MS;
   if(merge){
    if(equal(next,entries[index-1]))entries.splice(index--,1);
    else entries[index]=next;
   }else{
    entries.splice(++index,Infinity,next);
    if(entries.length>capacity){entries.shift();index--;}
   }
   previous=group!=null&&Number.isFinite(time)?{group,time}:null;
   return current();
  },
  undo(){previous=null;if(index>0)index--;return current();},
  redo(){previous=null;if(index+1<entries.length)index++;return current();},
  reset(design){entries=[specimen(design)];index=0;previous=null;return current();},
 };
}

const LABELS={headPiece:'Head',legPiece:'Legs',tailPiece:'Tail',backPiece:'Back',eyes:'Eyes',crest:'Crest',marks:'Markings',
 stride:'Stride',head:'Head size',size:'Body size',height:'Body height',pigment:'Pigment'};
const title=text=>text.replace(/^[^-]+-/,'').replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
const pct=value=>Math.round(value*100)+'%';
export function describeChanges(before,after,{pieces,palettes}={}){
 const a=specimen(before),b=specimen(after),out=[];
 const change=(key,label,format=x=>x)=>{if(a[key]!==b[key])out.push(label+': '+format(a[key])+' → '+format(b[key]));};
 change('form','Torso',x=>FORMS[x]);
 for(const key of Object.keys(PART_IDS))change(key,LABELS[key],x=>pieces?.get?.(x)?.label??title(x));
 for(const key of ['eyes','crest','marks'])change(key,LABELS[key]);
 change('pal','Palette',x=>palettes?.[x]?.label??palettes?.[x]?.name??('#'+(x+1)));
 for(const key of ['stride','head','size','height','pigment'])change(key,LABELS[key],pct);
 if(!equal(a.rig.spine,b.rig.spine))out.push('Spine reshaped');
 if(!equal(a.rig.legs,b.rig.legs))out.push('Leg rig adjusted');
 change('name','Name',x=>x||'Unnamed');
 return out;
}
const cleanName=x=>typeof x==='string'?x.replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g,'').trim().slice(0,28):'';

export function specimenEnvelopeJSON(raw,{name}={}){
 const design=specimen(raw);
 design.name=cleanName(name??design.name);
 if(design.rig.legs)for(const leg of design.rig.legs)if(!PART_IDS.legPiece.includes(leg.part))leg.part=design.legPiece;
 return JSON.stringify({format:FORMAT,version:1,name:design.name,design},null,2);
}

export function parseSpecimenEnvelope(text){
 if(typeof text!=='string'||text.length>MAX_RECIPE)throw new Error('The creature recipe is too large.');
 let data;
 try{data=JSON.parse(text);}catch{throw new Error('That is not a valid JSON creature recipe.');}
 if(!obj(data)||data.format!==FORMAT)throw new Error('This is not a Primordial creature recipe.');
 if(data.version!==1)throw new Error('This creature recipe uses an unsupported version.');
 if(!obj(data.design))throw new Error('The creature recipe is missing its design.');
 const design=specimen(data.design);
 if(!equal(data.design,design)||design.rig.legs?.some(leg=>!PART_IDS.legPiece.includes(leg.part)))
  throw new Error('The creature recipe contains invalid traits.');
 const name=cleanName(data.name??design.name);
 design.name=name;
 return {design,name};
}
