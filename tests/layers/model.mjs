import {EFFECTS as ORIGINAL_EFFECTS,QUALITIES,AudioModulator,clamp} from '../experience/model.mjs';
export {QUALITIES};
export const EFFECTS=[...ORIGINAL_EFFECTS,'field','particles','glow'];
export const COLORS={
 'Thermal Energy':['#FF4A1C','#102663','#FFD52B','#E52C21'],
 'Electrical Energy':['#102663','#FF4A1C','#62DFFF','#FFD52B'],
 'Energy Contrast':['#102663','#FF4A1C','#FFD52B'],
 'Energy Transformation':['#FF4A1C','#102663','#FFD52B','#E52C21'],
 Monochrome:['#FF4A1C','#FF4A1C','#FF4A1C']
};
export const AUDIO_KEYS=['amplitude','bass','mid','treble','spectralFlux','peak','onset'];
export const TARGETS=['none','light','speed','growth','spread','warp','density','branch','direction','transform','color','presence'];
export const BLENDS=['Normal','Additive','Screen','Lighten'];
export const COLOR_MODES=['fixed','multi','gradient','evolve','audio'];
export const REACTIONS=['none','direction','gather','spread','branch','warp','color','intensity','reveal','energy'];
export const PRESETS=['Thermal Energy','Electrical Energy','Energy Contrast','Living Energy','Energy Transformation','Particle Fields','Energy Confluence'];
export const LIMITS={opacity:[0,1],intensity:[0,2],speed:[0,3],size:[.3,2.5],spread:[.4,2],density:[.1,1.7],turbulence:[0,2],deformation:[0,2],direction:[-3.14,3.14],interactionStrength:[0,1.5],attack:[100,3000],release:[100,6000]};
const copy=v=>structuredClone(v);
const mapping=(key,target,gain=2,smoothing=300)=>({key,target,gain,smoothing});
export function layer(type='filaments',color='#FF4A1C',index=0){return {id:crypto.randomUUID(),name:({'filaments':'Plasma filaments',fluid:'Fluid energy',trails:'Energy trails',living:'Living structures',waves:'Energy waves',transform:'Energy transformation',field:'Energy field',particles:'Energy particles',glow:'Energy glow'})[type],type,phaseOffset:index*7.37,visible:true,color,colors:[color,'#FFD52B','#1345CF'],colorMode:'fixed',opacity:.72,intensity:.8,speed:.65,size:1,spread:1,density:.7,turbulence:.6,deformation:.35,direction:0,blend:index?'Screen':'Normal',reaction:['direction','warp','branch'][index%3],interactionStrength:.75,attack:400,release:1800,evolution:0,presenceBase:.12,
 mappings:AUDIO_KEYS.map(k=>mapping(k,'none',k==='treble'?180:2)),};}
export function applyPalette(composition,name){const palette=COLORS[name];if(!palette)return composition;composition.palette=name;composition.layers.forEach((l,i)=>{l.color=palette[i%palette.length];l.colors=[l.color,palette[(i+1)%palette.length],palette[(i+2)%palette.length]];});return composition;}
export function makePreset(name='Energy Contrast',count=null){
 const designs={
  'Thermal Energy':{types:['field','transform','filaments'],palette:'Thermal Energy',colors:['#FF4A1C','#102663','#FFD52B']},
  'Electrical Energy':{types:['particles','waves','glow'],palette:'Electrical Energy',colors:['#62DFFF','#102663','#FF4A1C']},
  'Energy Contrast':{types:['field','particles','glow'],palette:'Energy Contrast',colors:['#102663','#FF4A1C','#FFD52B']},
  'Living Energy':{types:['field','living','glow'],palette:'Thermal Energy',colors:['#102663','#FF4A1C','#E52C21']},
  'Energy Transformation':{types:['transform','field','particles'],palette:'Energy Transformation',colors:['#FF4A1C','#102663','#FFD52B']},
  'Particle Fields':{types:['field','particles','glow'],palette:'Thermal Energy',colors:['#102663','#FF4A1C','#E52C21']},
  'Energy Confluence':{types:['field','fluid','particles','filaments'],palette:'Thermal Energy',colors:['#102663','#FF4A1C','#E52C21','#FFD52B']}
 };
 const d=designs[name]||designs['Energy Contrast'];
 const c={schemaVersion:1,kind:'energy-layer-composition',name,quality:'medium',palette:d.palette,solo:null,layers:Array.from({length:count??d.types.length},(_,i)=>layer(d.types[i%d.types.length],d.colors[i%d.colors.length],i))};
 c.layers.forEach((l,i)=>{
  const accent=l.color==='#FFD52B';l.opacity=accent?.25:.8;l.intensity=accent?.65:1.05;l.spread=1.05+i*.13;l.density=l.type==='particles'?1.1:.7;
  l.speed=.55+i*.24;l.evolution=name==='Energy Transformation'?.9:name==='Energy Confluence'?.7:.3;l.presenceBase=accent?.025:.18;l.attack=300+i*100;l.release=1500+i*250;
  l.reaction=['energy','warp','spread','branch'][i%4];l.interactionStrength=.9;l.colors=[l.color,l.color==='#102663'?'#FF4A1C':'#102663',accent?'#FF4A1C':'#E52C21'];
  const pairs=i%4===0?[['amplitude','presence',3.6,350],['bass','growth',2,220],['onset','transform',8,60]]:
   i%4===1?[['mid','density',5,180],['spectralFlux','presence',18,120],['peak','warp',7,70]]:
   i%4===2?[['bass','presence',3,250],['treble','transform',220,90],['onset','light',10,45]]:
   [['peak','presence',10,45],['onset','branch',10,50],['treble','warp',240,120]];
  if(accent){pairs.push(['peak','presence',10,50],['onset','light',10,45]);l.opacity=.22;}
  for(const [key,target,gain,smoothing] of pairs)Object.assign(l.mappings.find(m=>m.key===key),{target,gain,smoothing});
  if(l.type==='filaments'){l.opacity=Math.min(l.opacity,.3);l.density=.35;}if(l.type==='glow')l.opacity*=.75;
  if(name==='Energy Transformation'){l.colorMode='evolve';l.speed+=.35;l.deformation=.85;}
  if(name==='Living Energy'){l.speed=.7+i*.15;l.size=1.25;l.deformation=.8;}
 });return c;
}
export function validateComposition(value){
 if(!value||value.kind!=='energy-layer-composition'||value.schemaVersion!==1||!Array.isArray(value.layers)||value.layers.length<1||value.layers.length>8)throw Error('Kies een compositie met 1 tot 8 lagen (versie 1).');
 const c=makePreset();c.name=String(value.name||'Eigen compositie').slice(0,100);c.quality=Object.hasOwn(QUALITIES,value.quality)?value.quality:'medium';c.palette=Object.hasOwn(COLORS,value.palette)?value.palette:'Energy Contrast';
 const ids=new Set();c.layers=value.layers.map((item,i)=>{if(!item||!EFFECTS.includes(item.type))throw Error('Onbekend visualtype.');const l=layer(item.type, '#FF4A1C',i);l.id=typeof item.id==='string'&&item.id.length<100&&!ids.has(item.id)?item.id:crypto.randomUUID();ids.add(l.id);l.name=String(item.name||l.name).slice(0,100);l.visible=item.visible!==false;for(const k of ['evolution','presenceBase'])if(Number.isFinite(item[k]))l[k]=clamp(item[k]);if(Number.isFinite(item.phaseOffset))l.phaseOffset=clamp(item.phaseOffset,0,1000);
 const hex=v=>typeof v==='string'&&/^#[a-f\d]{6}$/i.test(v);if(hex(item.color))l.color=item.color;l.colors=[0,1,2].map(n=>hex(item.colors?.[n])?item.colors[n]:l.colors[n]);
 for(const [k,[min,max]] of Object.entries(LIMITS)){if(item[k]!==undefined){if(typeof item[k]!=='number'||!Number.isFinite(item[k]))throw Error('Ongeldige laaginstelling: '+k);l[k]=clamp(item[k],min,max);}}
 for(const [key,allowed] of [['colorMode',COLOR_MODES],['blend',BLENDS],['reaction',REACTIONS]])if(allowed.includes(item[key]))l[key]=item[key];
 l.mappings=AUDIO_KEYS.map(key=>{const m=item.mappings?.find(m=>m?.key===key);return mapping(key,TARGETS.includes(m?.target)?m.target:'none',Number.isFinite(m?.gain)?clamp(m.gain,0,500):2,Number.isFinite(m?.smoothing)?clamp(m.smoothing,0,5000):300);});return l;});
 c.solo=c.layers.some(l=>l.id===value.solo)?value.solo:null;return c;
}
export function activeLayers(c){return c.layers.filter(l=>l.visible&&(!c.solo||c.solo===l.id));}
export function moveLayer(c,id,target){const from=c.layers.findIndex(l=>l.id===id),to=c.layers.findIndex(l=>l.id===target);if(from<0||to<0||from===to)return;c.layers.splice(to,0,c.layers.splice(from,1)[0]);}
export class LayerRuntime{
 constructor(){this.states=new Map();}
 reset(){this.states.clear();}
 update(c,sample,dt,contact){const live=new Set(c.layers.map(l=>l.id));for(const id of this.states.keys())if(!live.has(id))this.states.delete(id);
  return activeLayers(c).map(l=>{let s=this.states.get(l.id);if(!s){s={mod:new AudioModulator(),phase:0,contact:0};this.states.set(l.id,s);}const mod=s.mod.update(sample.values,sample.events,dt,l.mappings);const enabled=l.reaction!=='none';s.contact+=((enabled&&contact?1:0)-s.contact)*(1-Math.exp(-dt*1000/(contact?l.attack:l.release)));s.phase+=dt*Math.max(0,l.speed+(mod.speed||0));const gated=sample.values&&l.mappings.some(m=>m.target==='presence');const presence=gated?clamp(l.presenceBase+(mod.presence||0)):1;return {layer:l,time:s.phase,mod,contact:s.contact*l.interactionStrength,presence};});
 }
}
export const SCENARIOS=[
 {id:'two',name:'Twee gelijktijdige lagen',duration:16,count:2,instruction:'Bekijk of blauw en oranje tegelijk herkenbaar blijven.'},
 {id:'three',name:'Drie gelijktijdige lagen',duration:18,count:3,instruction:'Vergelijk de donkerblauwe velden, rode particles en een klein geel accent.'},
 {id:'four',name:'Vier gelijktijdige lagen',duration:20,count:4,instruction:'Let op spreiding, kleurbalans en vloeiendheid met vier lagen.'},
 {id:'blends',name:'Blend modes vergelijken',duration:24,count:3,instruction:'Elke 6 s: Normal → Additive → Screen → Lighten. Let op kleur en detail.'},
 {id:'colors',name:'Kleuren vergelijken',duration:25,count:3,instruction:'Elke 5 s een kleurpreset. Vergelijk warmte, contrast en herkenbare lagen.'},
 {id:'audio',name:'Onafhankelijke audio per laag',duration:20,count:3,offset:492,instruction:'Vanaf 8:12 in Breath: basis op bass/amplitude, structuren op mid/flux, lijnen op peaks/onsets.'},
 {id:'interaction',name:'Interactie per laag',duration:24,count:4,instruction:'Automatisch aanraken op 3–9 s en 13–19 s. Vergelijk richting, vervorming, kleur en een extra laag.'},
 {id:'evolve',name:'Geleidelijke transformatie',duration:24,count:3,instruction:'Bekijk hoe kleuren, spreiding, structuur en beweging geleidelijk veranderen.'}
];
export function scenarioComposition(s){const c=makePreset(s.id==='evolve'?'Energy Transformation':'Energy Contrast',s.count);if(s.count===4){c.layers[3]=layer('glow','#FF4A1C',3);c.layers[3].blend='Screen';c.layers[3].opacity=.5;}
 if(s.id==='interaction')c.layers.forEach((l,i)=>l.reaction=['energy','warp','color','reveal'][i]);return c;}
export function scenarioFrame(base,s,elapsed){if(!s||!['blends','colors','evolve'].includes(s.id))return base;const c=copy(base);
 if(s.id==='blends')c.layers.forEach(l=>l.blend=BLENDS[Math.min(3,Math.floor(elapsed/6))]);
 if(s.id==='colors')applyPalette(c,Object.keys(COLORS)[Math.min(4,Math.floor(elapsed/5))]);
 if(s.id==='evolve'){const u=.5-.5*Math.cos(elapsed/24*Math.PI*2);c.layers.forEach((l,i)=>{l.deformation+=u*.6;l.spread+=u*.3;l.speed*=1+u*.6;l.intensity*=.8+u*.4;l.size*=1+u*.25;l.colorMode='evolve';});}return c;
}
