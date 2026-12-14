import {specimen} from './creator.mjs';

export const CAMPAIGN_KEY='primordial.campaign.v1';
const ROUTES=[['tunnel','mud'],['ridge','reeds'],['crosswind','scree']];
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function normalizeCrossings(state,medals){
 const rows=Array.isArray(state.crossings)?state.crossings.slice(0,32):[],out=[];
 const seen=new Set();
 for(const row of rows){
  if(!record(row)||!Number.isInteger(row.stage)||!medals[row.stage]||!ROUTES[row.stage]?.includes(row.route)||!record(row.design))continue;
  const key=row.stage+':'+row.route;if(seen.has(key))continue;
  seen.add(key);out.push({stage:row.stage,route:row.route,design:specimen(row.design)});
 }
 return out;
}
function normalize(state){
 const saved=Array.isArray(state.medals)?state.medals:[];
 let completed=0;
 const medals=ROUTES.map((routes,i)=>{
  if(completed!==i||!routes.includes(saved[i]))return null;
  completed++;
  return saved[i];
 });
 const crossings=normalizeCrossings(state,medals);
 const discovered=ROUTES.map((legal,stage)=>!medals[stage]?[]:legal.filter(route=>
  route===medals[stage]||crossings.some(row=>row.stage===stage&&row.route===route)||
  (Array.isArray(state.discovered?.[stage])&&state.discovered[stage].slice(0,2).includes(route))));
 const hasAlternate=discovered.some(routes=>routes.length>1);
 const fireflies=ROUTES.flatMap((routes,stage)=>routes.filter(route=>
  discovered[stage].includes(route)&&Array.isArray(state.fireflies)&&state.fireflies.includes(route)));
 return {
  version:1,
  stage:Math.min(completed,ROUTES.length-1),
  medals,
  design:specimen(state.design),
  finished:state.finished===true&&completed===ROUTES.length,
  ...(crossings.length?{crossings}:{}),
  ...(hasAlternate?{discovered}:{}),
  ...(fireflies.length?{fireflies}:{}),
 };
}

// Preserve the first creature to win each route, not its later edited draft.
export function recordCampaignCrossing(state,stage,route,design,fireflyCount=0){
 if(!record(state)||!Number.isInteger(stage)||!ROUTES[stage]?.includes(route)||!record(design))return state;
 const clean=normalize(state);
 if(clean.medals.slice(0,stage).some(r=>!r))return state;
 const medals=clean.medals.slice();
 medals[stage]=route;
 const discovered=ROUTES.map((legal,i)=>legal.filter(r=>clean.discovered?.[i]?.includes(r)||r===clean.medals[i]||r===medals[i]));
 const next={...clean,medals,discovered,finished:medals.every(Boolean),crossings:[...(clean.crossings??[]),{stage,route,design}]};
 if(fireflyCount===3)next.fireflies=[...(clean.fireflies??[]),route];
 return normalize(next);
}

export function readCampaign(storage){
 try{
  const saved=JSON.parse(storage.getItem(CAMPAIGN_KEY));
  return record(saved)&&saved.version===1?normalize(saved):null;
 }catch{return null;}
}

export function writeCampaign(storage,state){
 try{
  if(!record(state)||(state.version!==undefined&&state.version!==1))return false;
  storage.setItem(CAMPAIGN_KEY,JSON.stringify(normalize(state)));
  return true;
 }catch{return false;}
}

export function clearCampaign(storage){
 try{
  storage.removeItem(CAMPAIGN_KEY);
  return true;
 }catch{return false;}
}
