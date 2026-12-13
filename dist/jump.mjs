import {crossingSurface} from './burrow.mjs';

export const GROUNDED=Object.freeze({height:0,speed:0,airborne:false,landed:false});
const gravity=9.8, launch=3.18;
const grounded=(landed=false)=>landed?{...GROUNDED,landed:true}:GROUNDED;

export function jumpRoom(player,{burrow=false,stage=0,layout}={}){
 if(!burrow)return true;
 if(!player||!Number.isFinite(player.x)||!Number.isFinite(player.z))return false;
 const {x,z}=player,edge=.22;
 // Check ahead of the roof edge so the head cannot rise through the entrance.
 return ![z,z-edge,z+edge].some(at=>['tunnel','crosswind'].includes(crossingSurface(x,at,stage,layout)));
}
export function startJump(state,{room=true,crouched=false,sink=0}={}){
 if(state.airborne||!room||crouched||sink>.11)return state;
 return {height:0,speed:launch,airborne:true,landed:false};
}
export function advanceJump(state,seconds,{room=true}={}){
 if(!state.airborne)return GROUNDED;
 if(!room)return grounded(true);
 const dt=Number.isFinite(seconds)?Math.min(.1,Math.max(0,seconds)):0;
 if(!dt)return state;
 const height=state.height+state.speed*dt-.5*gravity*dt*dt;
 return height<=0?grounded(true):{height,speed:state.speed-gravity*dt,airborne:true,landed:false};
}
