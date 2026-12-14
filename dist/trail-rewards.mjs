export const TRAIL_PIGMENTS=Object.freeze([
 Object.freeze({stage:0,id:8,label:'Riverglass',swatch:'#74c9d1',rgb:Object.freeze([0x74c9d1,0xe4e6ab,0x3f5f88,0xf0a486])}),
 Object.freeze({stage:1,id:9,label:'Reedgold',swatch:'#d8c444',rgb:Object.freeze([0xd8c444,0xffec9a,0x627343,0xf393a0])}),
 Object.freeze({stage:2,id:10,label:'Moonstone',swatch:'#b59ce4',rgb:Object.freeze([0xb59ce4,0xffe0d5,0x59537f,0x97e5e2])}),
]);
const pairs=Object.freeze([['tunnel','mud'],['ridge','reeds'],['crosswind','scree']]);
export const MAX_PALETTE=TRAIL_PIGMENTS.at(-1).id;
export function earnedPigments(campaign){
 if(!campaign?.medals)return [];
 return TRAIL_PIGMENTS.filter(({stage})=>{
  if(!pairs[stage].includes(campaign.medals[stage]))return false;
  const proofs=new Set([campaign.medals[stage],...(campaign.discovered?.[stage]??[]),
   ...(campaign.crossings??[]).filter(r=>r.stage===stage).map(r=>r.route)]);
  return pairs[stage].every(route=>proofs.has(route))||
   pairs[stage].some(route=>proofs.has(route)&&campaign.fireflies?.includes(route));
 });
}
