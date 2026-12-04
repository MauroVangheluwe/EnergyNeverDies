export const EFFECTS=['filaments','fluid','trails','living','waves','transform'];
export const LABELS={filaments:'Plasma filaments',fluid:'Fluid energy',trails:'Energy trails',living:'Living structures',waves:'Energy waves',transform:'Energy transformation',particles:'Particles (Canvas)',flows:'Energy Flows (Canvas)',organic:'Organic (Canvas)'};
export const STATES={
 Calm:{speed:.28,warp:.35,density:.4,growth:.65,light:.65,branch:.25,transform:.12},
 Building:{speed:.65,warp:.7,density:.65,growth:.85,light:.85,branch:.55,transform:.4},
 Intense:{speed:1.35,warp:1.35,density:1,growth:1.2,light:1.2,branch:1,transform:.85},
 Release:{speed:.4,warp:.5,density:.5,growth:.8,light:.75,branch:.35,transform:.2}
};
export const QUALITIES={low:[960,540],medium:[1280,720],high:[1920,1080]};
export const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
export function mixState(a,b,t){return Object.fromEntries(Object.keys(STATES.Calm).map(k=>[k,a[k]+(b[k]-a[k])*clamp(t)]));}
export function presetAt(elapsed){const names=Object.keys(STATES),phase=Math.max(0,elapsed)/5,i=Math.min(3,Math.floor(phase));return {name:names[i],values:mixState(STATES[names[Math.max(0,i-1)]],STATES[names[i]],phase-i)};}
export function demoTimeline(full=false,legacy=false,durationOverride=null){
 const types=legacy?['particles','organic','flows','particles']:['filaments','fluid','trails','living','waves','transform'];
 const duration=durationOverride||(full?672:48),step=duration/types.length,fade=Math.min(3,step*.4);
 return types.map((type,i)=>({id:`demo-${i}`,name:LABELS[type],type,start:i*step,end:Math.min(duration,(i+1)*step+fade),fade,preset:['Calm','Building','Intense','Release'][i%4]}));
}
export function timelineAt(scenes,time){
 const active=scenes.filter(s=>time>=s.start&&time<s.end).sort((a,b)=>a.start-b.start);
 if(!active.length)return [{type:scenes[0]?.type||'filaments',preset:'Calm',weight:1,time}];
 const pair=active.slice(-2);if(pair.length===1)return [{...pair[0],time:time-pair[0].start,weight:1}];
 const [a,b]=pair,blend=clamp((time-b.start)/Math.max(.05,b.fade||.05));return [{...a,time:time-a.start,weight:1-blend},{...b,time:time-b.start,weight:blend}];
}
export const DEFAULT_MAPPINGS=[
 {key:'amplitude',target:'light',gain:1.5,smoothing:400},{key:'bass',target:'growth',gain:2,smoothing:300},
 {key:'mid',target:'speed',gain:2,smoothing:250},{key:'treble',target:'warp',gain:250,smoothing:250},
 {key:'spectralFlux',target:'density',gain:6,smoothing:300},{key:'peak',target:'branch',gain:1.2,smoothing:350},{key:'onset',target:'transform',gain:2,smoothing:450}
];
export class AudioModulator{
 constructor(){this.reset();}reset(){this.filtered={};this.impulses={peak:0,onset:0};}
 update(values,events,dt,mappings){
  for(const key of ['peak','onset']){this.impulses[key]*=Math.exp(-dt*3);for(const e of events)if(e[key+'Detected'])this.impulses[key]=Math.max(this.impulses[key],e[key]||0);}
  const out={};for(const m of mappings){const raw=['peak','onset'].includes(m.key)?this.impulses[m.key]:values?.[m.key]||0;const target=clamp(raw*m.gain,0,2),a=m.smoothing?1-Math.exp(-dt*1000/m.smoothing):1;this.filtered[m.key]=(this.filtered[m.key]||0)+(target-(this.filtered[m.key]||0))*a;if(m.target!=='none')out[m.target]=(out[m.target]||0)+this.filtered[m.key];}return out;
 }
}
export class ContactInput extends EventTarget{
 constructor(){super();this.contacts=new Map();this.active=false;this.value=0;this.lastChange=null;this.pending=[];}
 setContact(active,{source='manual',time=performance.now()}={}){
  if(active===this.contacts.has(source))return;
  if(active)this.contacts.set(source,time);else this.contacts.delete(source);
  const old=this.active;this.active=this.contacts.size>0;
  const detail={kind:active?'input-down':'input-up',source,at:time,active:this.active};this.pending.push(detail);this.lastChange=time;
  this.dispatchEvent(new CustomEvent('contact',{detail:{...detail,transition:old!==this.active}}));
 }
 update(dt){this.value+=(Number(this.active)-this.value)*(1-Math.exp(-dt/(this.active?.12:1.4)));return this.value;}
 reset(){for(const source of [...this.contacts.keys()])this.setContact(false,{source});}
}
export class FrameMetrics{
 constructor(){this.frames=[];this.hidden=0;this.last=null;this.duration=0;this.errors=[];}
 add(now,hidden=false){if(this.last!==null){const dt=now-this.last;if(dt>0){this.frames.push(dt);this.duration+=dt;if(hidden)this.hidden++;}}this.last=now;}
 summary(final=true){const n=this.frames.length,sum=this.duration;let min=Infinity,max=0,drops=0;for(const dt of this.frames){min=Math.min(min,dt);max=Math.max(max,dt);if(dt>25)drops++;}
  const sorted=final?[...this.frames].sort((a,b)=>a-b):null;
  return {frames:n,averageFPS:n&&sum?1000*n/sum:null,minFPS:n?1000/max:null,maxFPS:n?1000/min:null,meanFrameTimeMs:n?sum/n:null,p95FrameTimeMs:sorted&&n?sorted[Math.ceil(n*.95)-1]:null,framesOver25ms:drops,hiddenFrameIntervals:this.hidden,possibleThrottling:this.hidden>0,errors:[...this.errors]};
 }
}
export function scenarios(id){
 if(id==='12')return [
 {id:'timeline-demo',name:'Scènes en crossfades',duration:48,engine:'legacy',timeline:true},
 {id:'timeline-audio',name:'Scènes met Breath-analyse',duration:48,engine:'legacy',timeline:true,audio:true},
 {id:'timeline-loop',name:'Korte loop, twee rondes',duration:100,engine:'legacy',timeline:true,audio:true,loop:48},
 {id:'timeline-custom',name:'Eigen volledige tijdlijn',duration:672,engine:'legacy',timeline:true,audio:true,custom:true}
 ];
 if(id==='13')return [
 {id:'short',name:'Korte aanraking',duration:12,reaction:'gather',triggers:[[2,true],[2.5,false]]},
 {id:'long',name:'Lang vasthouden en loslaten',duration:18,reaction:'deflect',triggers:[[2,true],[12,false]]},
 {id:'repeat',name:'Herhaald aanraken',duration:16,reaction:'spread',triggers:[[2,true],[3,false],[5,true],[6,false],[8,true],[9,false]]},
 {id:'release',name:'Structuur en geleidelijke terugkeer',duration:14,reaction:'transform',triggers:[[1,true],[6,false]]},
 {id:'audio-touch',name:'Interactie bovenop Breath',duration:20,reaction:'branch',audio:true,triggers:[[3,true],[7,false],[11,true],[14,false]]}
 ];
 if(id==='14')return EFFECTS.map(effect=>({id:effect,name:LABELS[effect],duration:20,effect,presetSweep:true,audio:true}));
 if(id==='15')return [
 {id:'integrated-demo',name:'Korte geïntegreerde demo',duration:48,timeline:true,audio:true,two:true,triggers:[[8,true],[12,false],[27,true],[32,false]],reaction:'transfer'},
 {id:'integrated-full',name:'Volledige Breath — 11:12',duration:672,timeline:true,audio:true,two:true,custom:true},
 {id:'inward',name:'Energie naar het midden',duration:20,effect:'filaments',audio:true,two:true,reaction:'gather',triggers:[[2,true],[14,false]]},
 {id:'outward',name:'Energie naar buiten',duration:20,effect:'trails',audio:true,two:true,reaction:'spread',triggers:[[2,true],[14,false]]}
 ];
 return [
 {id:'quick-legacy',name:'Quick · bestaande particles',duration:15,engine:'legacy',quality:'high'},
 {id:'quick-low',name:'Quick · WebGL laag',duration:15,effect:'filaments',quality:'low',audio:true},
 {id:'quick-medium',name:'Quick · WebGL medium',duration:15,effect:'filaments',quality:'medium',audio:true},
 {id:'quick-high',name:'Quick · WebGL Full HD',duration:15,effect:'filaments',quality:'high',audio:true},
 {id:'quick-dual',name:'Quick · scènes, interactie, twee previews',duration:30,timeline:true,audio:true,two:true,quality:'high',loop:12,reaction:'transfer',triggers:[[2,true],[5,false],[17,true],[22,false]]},
 {id:'stability',name:'Stability · 15 minuten',duration:900,timeline:true,audio:true,two:true,quality:'medium',loop:48,periodic:true,reaction:'deflect'},
 {id:'full-breath',name:'Volledige Breath-benchmark — 11:12',duration:672,timeline:true,audio:true,two:true,quality:'high',custom:true,periodic:true,reaction:'branch'}
 ];
}
