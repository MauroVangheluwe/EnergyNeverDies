import {defaultConfig,newLayer,trigger} from './model.mjs';
import {BRIGHTNESS_DEFAULTS,MOTION_DEFAULTS} from './audio-response.mjs';
export const REFINED_ID='builtin-refined';
const reaction=(target,amount,event='hold')=>({...trigger(target,amount),event,attack:150,release:750,decay:event==='release'?250:300,hold:0,smoothing:25,refinedEnvelope:true,globalRelease:event==='release'});
export function refinedInjection(config){config.triggerPreset='Energy Injection';config.layers.forEach(l=>{const human=l.interactiveEnergy||l.type==='webcam',particles=l.type==='particles',field=['field','transform','living'].includes(l.type);l.triggers=[reaction('glow',human?.45:.12,'touch'),reaction('deformation',human?.7:.3),reaction('speed',human?.85:.22),reaction('turbulence',human?.5:.2),reaction('spread',human?.35:.1),reaction('repel',human?.9:.2,'release')];
 if(human)l.triggers.push(reaction('opacity',particles?.85:.55),reaction('density',.65),reaction('size',field?.5:.12),reaction('evolution',.4));else if(field)l.triggers.push(reaction('size',.14));
 if(l.type==='filaments')l.triggers.push(reaction('opacity',.22),reaction('branch',.7));
 l.triggers.push(reaction('spread',human?.6:.15,'release'));});}
export function refinedConfig(){const c=defaultConfig();c.name='V2 — Energy Never Dies Refined';c.refinedTrigger=true;c.audioBrightness={...BRIGHTNESS_DEFAULTS};c.expressiveAudio={...MOTION_DEFAULTS};c.interactionTiming={attack:150,release:750};const human=c.layers.find(l=>l.interactiveEnergy);Object.assign(human,{size:1.1,spread:1.8,density:1.15,turbulence:.75,colorMode:'multi'});
 const cluster=newLayer('field',c.layers.length);Object.assign(cluster,{id:'v2-refined-clusters',name:'Interactieve energieclusters',interactiveEnergy:true,opacity:0,intensity:1.05,color:'#1345CF',colors:['#1345CF','#FF4A1C','#FFD52B'],size:.8,spread:1.3,speed:.6,turbulence:.8,deformation:.6,glow:.25,trails:0,blend:'Screen',keyframes:[],mappings:[]});c.layers.push(cluster);refinedInjection(c);return c;}
// Nieuwe reacties gebruiken één uitdoofcurve; oude presets houden hun originele filters.
export function refinedTiming(t,config){const attack=(config.interactionTiming?.attack??150)/150,release=(config.interactionTiming?.release??750)/750,duration=Math.max(1,t.release*release),smoothing=Math.min(t.smoothing,duration/12);
 if(t.event==='hold')return {...t,attack:t.attack*attack,release:duration/3,decay:1,hold:0,smoothing};
 if(t.event==='release')return {...t,attack:Math.min(t.attack*attack*.35,duration/12),release:Math.min(25,duration/20),decay:duration/3,hold:0,smoothing};
 return {...t,attack:t.attack*attack,release:Math.min(duration/6,120),decay:Math.min(t.decay*release,duration/3),hold:0,smoothing};}
