export const TYPES=['particles','flows','organic'];
export const EXPERIMENTS={particles:{free:'Vrij bewegen',attract:'Aantrekking',repel:'Verspreiding',trails:'Lichtsporen',organic:'Organisch'},flows:{field:'Flow field',lines:'Energielijnen',branches:'Vertakkingen',pulses:'Reizende pulsen',between:'Tussen energiepunten'},organic:{noise:'Noise-beweging',fluid:'Vloeibaar',distort:'Vervorming',breath:'Ademhaling',growth:'Groei en krimp'}};
export const DEFAULTS={type:'particles',experiment:'free',count:650,size:1.8,speed:1,color:'#ff4a1c',intensity:1,trails:.78,direction:0,turbulence:1,mirror:false,symmetry:false,sources:[{x:.35,y:.5},{x:.65,y:.5}]};
export const AUDIO_KEYS=['amplitude','bass','mid','treble','spectralFlux','peak','onset'];
export function defaultMappings(){return AUDIO_KEYS.map((key,i)=>({key,target:['intensity','size','speed','turbulence','density','pulse','pulse'][i],gain:key==='treble'?50:1,smoothing:100}));}
export function sceneWeights(scenes,time){return scenes.filter(s=>time>=s.start&&time<s.end).map(s=>({...s,weight:Math.max(0,Math.min(1,s.fade>0?(time-s.start)/s.fade:1,s.fade>0?(s.end-time)/s.fade:1))}));}
export function validAnalysis(data){return data&&Number.isFinite(data.duration)&&data.duration>0&&Array.isArray(data.frames)&&data.frames.length>0&&data.frames.every((f,i)=>Number.isFinite(f.time)&&f.time>=0&&f.time<=data.duration&&(i===0||f.time>data.frames[i-1].time)&&AUDIO_KEYS.every(k=>Number.isFinite(f[k])&&f[k]>=0&&f[k]<=1)&&typeof f.peakDetected==='boolean'&&typeof f.onsetDetected==='boolean');}
// Dezelfde ingang kan later worden aangestuurd door de detectiestatus van Test 05.
export class InteractionInput extends EventTarget{
 constructor(){super();this.contacts=new Set();this.active=false;this.pulses=0;}
 setContact(active,source='detector'){
  if(active)this.contacts.add(source);else this.contacts.delete(source);
  const next=this.contacts.size>0;if(next===this.active)return;
  this.active=next;if(next)this.pulses++;
  this.dispatchEvent(new Event(next?'touchstart':'touchend'));
 }
 reset(){this.contacts.clear();if(this.active){this.active=false;this.dispatchEvent(new Event('touchend'));}this.pulses=0;}
}
