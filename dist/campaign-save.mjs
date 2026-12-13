import {specimen} from './creator.mjs';

export const CAMPAIGN_KEY='primordial.campaign.v1';
const ROUTES=[['tunnel','mud'],['ridge','reeds'],['crosswind','scree']];
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

function normalize(state){
 const saved=Array.isArray(state.medals)?state.medals:[];
 let completed=0;
 const medals=ROUTES.map((routes,i)=>{
  if(completed!==i||!routes.includes(saved[i]))return null;
  completed++;
  return saved[i];
 });
 return {
  version:1,
  stage:Math.min(completed,ROUTES.length-1),
  medals,
  design:specimen(state.design),
  finished:state.finished===true&&completed===ROUTES.length,
 };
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
