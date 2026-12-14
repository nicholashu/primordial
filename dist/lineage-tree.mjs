export const LINEAGE_PINS_KEY='primordial.lineage-pins.v1';
const okay=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_.:-]{0,79}$/i.test(x);
export function pinnedLineage(storage){
 try{const raw=JSON.parse(storage.getItem(LINEAGE_PINS_KEY));return Array.isArray(raw)?[...new Set(raw.filter(okay))].slice(0,8):[];}catch{return [];}
}
export function changeLineagePin(storage,pins,id){
 if(!okay(id))return pins;
 const after=pins.includes(id)?pins.filter(x=>x!==id):[id,...pins].slice(0,8);
 try{storage?.setItem(LINEAGE_PINS_KEY,JSON.stringify(after));}catch{}
 return after;
}
export function lineageForest(state,focusId,pins=[]){
 const byId=new Map(state.specimens.map(p=>[p.id,p]));
 const branch=focusId&&byId.has(focusId)?[focusId]:[];
 for(let i=0;i<branch.length&&i<64;i++){
  const parent=byId.get(branch[i])?.parentId;
  if(parent&&byId.has(parent)&&!branch.includes(parent))branch.push(parent);
 }
 const children=new Map();
 for(const specimen of state.specimens){
  const parent=byId.has(specimen.parentId)?specimen.parentId:null;
  if(!children.has(parent))children.set(parent,[]);
  children.get(parent).push(specimen.id);
 }
 const recent=state.specimens.map(p=>p.id).reverse().slice(0,6),pinned=new Set(pins),mainBranch=new Set(branch);
 const visible=new Set([...recent,...pins,...branch].filter(id=>byId.has(id)));
 for(const id of [...visible]){
  let parent=byId.get(id)?.parentId;
  for(let i=0;parent&&byId.has(parent)&&i<64;i++,parent=byId.get(parent).parentId)visible.add(parent);
 }
 const rows=[];
 function visit(id,depth,trail){
  if(!visible.has(id)||trail.includes(id))return;
  const p=byId.get(id),trials=state.trials.filter(t=>t.specimenId===id),win=new Set(trials.filter(t=>t.result.passed).map(t=>t.result.stage+':'+t.result.route)).size;
  rows.push({id,label:p.label,specimen:p,depth,trials:trials.length,win,pinned:pinned.has(id),active:id===focusId});
  for(const kid of children.get(id)??[])visit(kid,depth+1,[...trail,id]);
 }
 const roots=[...(children.get(null)??[])].sort((a,b)=>Number(mainBranch.has(b))-Number(mainBranch.has(a))||Number(pinned.has(b))-Number(pinned.has(a)));
 for(const id of roots)visit(id,0,[]);
 return rows;
}
