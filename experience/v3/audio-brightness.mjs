import {AudioResponse,BRIGHTNESS_DEFAULTS} from '../v2/audio-response.mjs';
// Bass-p95 uit de bestaande 13.441 Breath-analyseframes; geen nieuwe geluidsclassificatie.
const BASS_REFERENCE=.2655975214331657;
export const V3_BRIGHTNESS={...BRIGHTNESS_DEFAULTS,min:.18,max:1.15,curve:1.35,responseVersion:2};
export function upgradeBrightness(config){const b=config._v3?.audioBrightness;if(!b||b.responseVersion===2)return;config._v3.audioBrightness={...V3_BRIGHTNESS,...b,min:Math.max(.18,b.min??.015),max:Math.max(1.15,b.max??1),curve:Math.min(1.35,b.curve??2.4),responseVersion:2};}
export class V3AudioResponse extends AudioResponse{
 reset(){super.reset();this.impulse=0;}
 update(config,sample,dt,interaction){this.impulse*=Math.exp(-Math.max(0,dt)/.25);
 for(const event of sample.events||[])if(event.peakDetected||event.onsetDetected)this.impulse=1;
 const b=config.audioBrightness;if(!b?.enabled)return super.update(config,sample,dt,interaction);
 const reference=b.reference||BRIGHTNESS_DEFAULTS.reference,v=sample.values||{};
 // Behoud amplitude; bass en bestaande ritmische signalen kunnen ook een hoge helderheid geven.
 const bass=Math.min(1,Math.max(0,(v.bass||0)/BASS_REFERENCE));
 const rhythmic=Math.min(1,Math.max(0,(v.rhythm||0)/.25));
 const amplitude=Math.max(v.amplitude||0,reference*bass,reference*rhythmic,reference*this.impulse);
 return super.update(config,{...sample,values:{...v,amplitude}},dt,interaction);
 }
}
