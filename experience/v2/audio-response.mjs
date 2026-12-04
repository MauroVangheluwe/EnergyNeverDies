// Bron: percentielen van alle 13.441 frames uit de bestaande Test 08-JSON.
export const BREATH_LEVELS={amplitude95:.3093439825195619,mid95:.17393560751246034,treble95:.0021649884285682617,flux95:.06750404105435256};
export const BRIGHTNESS_DEFAULTS={enabled:true,min:.015,max:1.35,influence:1,sensitivity:1,responseMs:180,interactiveInfluence:.1,floor:0,reference:BREATH_LEVELS.amplitude95,curve:2.4};
export const MOTION_DEFAULTS={enabled:true,breath:.8,wind:.7,responseMs:900};
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const finite=(v,fallback)=>Number.isFinite(v)?v:fallback;
export function brightnessTarget(amplitude,settings){const b={...BRIGHTNESS_DEFAULTS,...settings},low=clamp(finite(b.min,.015),0,2),high=Math.max(low,clamp(finite(b.max,1.35),0,3)),floor=clamp(finite(b.floor,0),0,.3),reference=Math.max(floor+.0001,finite(b.reference,BREATH_LEVELS.amplitude95));const normalized=clamp((Math.max(0,finite(amplitude,0))-floor)/(reference-floor)*clamp(finite(b.sensitivity,1),.01,10));const mapped=low+(high-low)*Math.pow(normalized,clamp(finite(b.curve,2.4),.1,6));return 1+(mapped-1)*clamp(finite(b.influence,1));}
export class AudioResponse{
 reset(){this.brightness=null;this.breath=0;this.wind=0;this.contact=0;}
 constructor(){this.reset();}
 update(config,sample,dt,interaction){const elapsed=Math.max(0,dt)*1000,b=config.audioBrightness,m=config.expressiveAudio,target=b?.enabled?brightnessTarget(sample.values?.amplitude,b):1,tau=Math.max(0,finite(b?.responseMs,180));this.brightness=this.brightness===null?target:this.brightness+(target-this.brightness)*(tau?1-Math.exp(-elapsed/tau):1);
 const v=sample.values||{},alpha=1-Math.exp(-elapsed/Math.max(1,m?.responseMs??900));this.breath+=(clamp((v.amplitude||0)/BREATH_LEVELS.amplitude95*.65+(v.mid||0)/BREATH_LEVELS.mid95*.35)-this.breath)*alpha;this.wind+=(clamp((v.treble||0)/BREATH_LEVELS.treble95*.65+(v.spectralFlux||0)/BREATH_LEVELS.flux95*.35)-this.wind)*alpha;
 const attack=Math.max(1,config.interactionTiming?.attack??150),release=Math.max(1,(config.interactionTiming?.release??750)/3);this.contact+=((interaction.active?1:0)-this.contact)*(1-Math.exp(-elapsed/(interaction.active?attack:release)));
 return {brightness:b?.enabled?this.brightness:1,interactiveBrightness:b?.enabled?1+(this.brightness-1)*clamp(finite(b.interactiveInfluence,.1)):1,breath:m?.enabled?this.breath*(m.breath??.8):0,wind:m?.enabled?this.wind*(m.wind??.7):0,contact:this.contact};
 }
}
