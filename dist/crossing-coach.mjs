import {runHeadlessTrial} from './headless.mjs';
import {generateVariants} from './variants.mjs';

const briefs={tunnel:'low and narrow',crosswind:'much lower for the moonroot arch',mud:'wide feet to float in mud',reeds:'more wide feet for deep water',ridge:'narrow and balanced for the ridge',scree:'claws and grip for scree'};
export function coachCrossing(pieces,parent,{stage=0,route,seed=1,locks=[]}={}){
 const scenario={stage,route,seed};
 const standing=runHeadlessTrial(pieces,parent,scenario);
 if(standing.passed)return {standing,advice:'Your current build already clears this route standing.'};
 if(route==='tunnel'||route==='crosswind'){
  const crouched=runHeadlessTrial(pieces,parent,{...scenario,crouch:true});
  if(crouched.passed)return {standing,crouched,advice:'Try Crouch before changing the creature. The same build cleared the route lowered.'};
 }
 const intent=briefs[route];
 if(!intent)return {standing,advice:'Choose a route to compare.'};
 const variants=generateVariants(parent,{brief:intent,seed,locks});
 const checked=variants.map(candidate=>({candidate,result:runHeadlessTrial(pieces,candidate.design,scenario)}));
 const win=checked.find(row=>row.result.passed);
 return {standing,checked,win,advice:win?'Try '+win.candidate.label+'. It cleared this route in a simulation.':'No tested variant cleared this route with those locks. Try unlocking a part or choosing the other route.'};
}
