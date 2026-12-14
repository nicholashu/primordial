import {CAMPAIGN_KEY} from './campaign-save.mjs';
import {BUILDER_KEY} from './course-data.mjs';
import {SPECIMEN_KEY} from './creator.mjs';
import {DIRECTOR_REPORT_KEY} from './director-report.mjs';
import {LINEAGE_KEY} from './lineage.mjs';
import {LINEAGE_PINS_KEY} from './lineage-tree.mjs';
import {CHECKPOINT_KEY} from './trail-compare.mjs';

export const DISCOVERIES_KEY='primordial.freewalk.v1';
export const WILD_TIMES_KEY='primordial.wild-times.v1';
export const RESET_SIGNAL='primordial.game-data-reset.v1';
export const GAME_DATA_KEYS=Object.freeze([
 SPECIMEN_KEY,CAMPAIGN_KEY,CHECKPOINT_KEY,DISCOVERIES_KEY,WILD_TIMES_KEY,
 BUILDER_KEY,LINEAGE_KEY,LINEAGE_PINS_KEY,DIRECTOR_REPORT_KEY,
]);

export function clearGameData(storage){
 if(!storage)return false;
 try{
  for(const key of GAME_DATA_KEYS)storage.removeItem(key);
 }catch{return false;}
 // Notify other open game tabs so stale in-memory saves don't come back.
 try{storage.setItem(RESET_SIGNAL,globalThis.crypto.randomUUID());}catch{}
 return true;
}
