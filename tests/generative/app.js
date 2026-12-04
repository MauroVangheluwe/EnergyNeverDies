import {initTestPage,download} from '../test-page.js';
import {EnergyEngine} from './engine.js';
import {AudioBridge} from './audio.js';
import {DEFAULTS,EXPERIMENTS,TYPES,AUDIO_KEYS,defaultMappings,sceneWeights,InteractionInput} from './model.mjs';
initTestPage();
const $=id=>document.getElementById(id),id=document.body.dataset.testId,key=`end-generative-${document.body.dataset.storageId||id}`,isAudio=['11','12'].includes(id);
let state={...structuredClone(DEFAULTS),type:id==='10'?'organic':'particles',mappings:defaultMappings(),scenes:[],interaction:'pulse'};
state.experiment=Object.keys(EXPERIMENTS[state.type])[0];const initial=structuredClone(state);
try{const saved=JSON.parse(localStorage.getItem(key));if(saved)state={...state,...saved};}catch{$('message').textContent='Instellingen konden niet worden geladen.';}
const engine=new EnergyEngine($('output')),audio=new AudioBridge(),input=new InteractionInput();window.energyInteraction=input;
let sourceEdit=false,dragSource=-1,timelinePrevious=0,last=performance.now(),fpsFrames=0,fpsTime=last,visualTime=0,modValues={},audioValues={};
function save(){try{localStorage.setItem(key,JSON.stringify(state));}catch{$('message').textContent='Instellingen opslaan mislukt.';}}
const controls=$('visual-controls');
for(const [name,label,min,max,step] of [['count','Aantal / dichtheid',50,2000,50],['size','Grootte',.5,6,.1],['speed','Snelheid',.1,3,.1],['intensity','Intensiteit',.1,3,.1],['trails','Trails',0,.97,.01],['direction','Richting',0,360,5],['turbulence','Turbulentie',0,3,.1]]){
 const l=document.createElement('label');l.textContent=label;const o=document.createElement('output'),r=document.createElement('input');r.type='range';r.min=min;r.max=max;r.step=step;r.value=state[name];o.textContent=r.value;r.dataset.setting=name;l.append(o,r);r.oninput=()=>{state[name]=Number(r.value);o.textContent=r.value;save();};controls.append(l);
}
function experiments(){const select=$('experiment');select.replaceChildren();for(const [value,label] of Object.entries(EXPERIMENTS[state.type]))select.add(new Option(label,value));if(!EXPERIMENTS[state.type][state.experiment])state.experiment=Object.keys(EXPERIMENTS[state.type])[0];select.value=state.experiment;}
$('visual-type').value=state.type;experiments();$('visual-type').onchange=()=>{state.type=$('visual-type').value;experiments();engine.reset();save();};
$('experiment').onchange=()=>{state.experiment=$('experiment').value;if(state.experiment==='trails'){state.trails=.94;const r=controls.querySelector('[data-setting="trails"]');r.value=.94;r.previousElementSibling.textContent=.94;}engine.reset();save();};
$('color').value=state.color;$('color').oninput=()=>{state.color=$('color').value;save();};
for(const name of ['mirror','symmetry']){$(name).checked=state[name];$(name).onchange=()=>{state[name]=$(name).checked;drawSources();save();};}
$('fullscreen').onclick=()=>{$('stage').requestFullscreen?.().catch(()=>{$('message').textContent='Fullscreen is niet beschikbaar.';});};
$('screenshot').onclick=()=>{$('output').toBlob(blob=>{if(blob)download(blob,`test-${id}-${Date.now()}.png`);});};
$('reset').onclick=()=>{state=structuredClone(initial);save();location.reload();};
function drawSources(){const el=$('source-points');el.replaceChildren();state.sources.forEach((s,i)=>{const dot=document.createElement('span');dot.className='source-dot';dot.style.left=`${(state.mirror?1-s.x:s.x)*100}%`;dot.style.top=`${s.y*100}%`;dot.textContent=i+1;el.append(dot);});el.hidden=!sourceEdit;}
$('edit-sources').onchange=()=>{sourceEdit=$('edit-sources').checked;drawSources();};
$('add-source').onclick=()=>{if(state.sources.length<6){state.sources.push({x:.5,y:.5});sourceEdit=true;$('edit-sources').checked=true;drawSources();save();}};
$('remove-source').onclick=()=>{if(state.sources.length>1){state.sources.pop();drawSources();save();}};
function position(event){const r=$('output').getBoundingClientRect(),width=Math.min(r.width,r.height*16/9),height=width*9/16,left=r.left+(r.width-width)/2,top=r.top+(r.height-height)/2;return {x:state.mirror?1-Math.max(0,Math.min(1,(event.clientX-left)/width)):Math.max(0,Math.min(1,(event.clientX-left)/width)),y:Math.max(0,Math.min(1,(event.clientY-top)/height))};}
$('output').onpointerdown=event=>{if(event.button!==0)return;$('output').setPointerCapture(event.pointerId);if(sourceEdit){const p=position(event);dragSource=state.sources.reduce((best,s,i)=>Math.hypot(s.x-p.x,s.y-p.y)<Math.hypot(state.sources[best].x-p.x,state.sources[best].y-p.y)?i:best,0);state.sources[dragSource]=p;drawSources();}else if(id==='13')input.setContact(true,'pointer');};
$('output').onpointermove=event=>{if(dragSource>=0){state.sources[dragSource]=position(event);drawSources();}};
function pointerEnd(){if(dragSource>=0){dragSource=-1;save();}input.setContact(false,'pointer');}
$('output').onpointerup=pointerEnd;$('output').onpointercancel=pointerEnd;$('output').onlostpointercapture=pointerEnd;
if(id==='13'){
 $('interaction-mode').value=state.interaction;$('interaction-mode').onchange=()=>{state.interaction=$('interaction-mode').value;save();};
 const button=$('trigger');button.onpointerdown=e=>{if(e.button!==0)return;button.setPointerCapture(e.pointerId);input.setContact(true,'button');};for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,()=>input.setContact(false,'button'));
 button.onkeydown=e=>{if(e.code==='Enter'&&!e.repeat)input.setContact(true,'enter');};button.onkeyup=e=>{if(e.code==='Enter')input.setContact(false,'enter');};button.onblur=()=>input.setContact(false,'enter');
 document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,textarea,select,[contenteditable="true"]')){e.preventDefault();input.setContact(true,'space');}});
 document.addEventListener('keyup',e=>{if(e.code==='Space'){if(input.contacts.has('space'))e.preventDefault();input.setContact(false,'space');}});
 input.addEventListener('touchstart',()=>{if(state.interaction==='pulse'||state.interaction==='spread')engine.pulse(2);});
 for(const event of ['touchstart','touchend'])input.addEventListener(event,()=>{button.textContent=input.active?'Aangeraakt — laat los':'Houd ingedrukt';button.classList.toggle('primary',input.active);$('interaction-status').textContent=input.active?'Aangeraakt':'Niet aangeraakt';});
}
window.addEventListener('blur',()=>input.reset());
if(isAudio){
 $('audio-file').onchange=async()=>{const file=$('audio-file').files[0];if(!file)return;try{$('message').textContent='Audio laden…';await audio.loadAudio(file);$('message').textContent=file.name;modValues={};}catch(e){$('message').textContent=`Audio laden mislukt: ${e.message}`;}};
 $('json-file').onchange=async()=>{const file=$('json-file').files[0];if(!file)return;try{const data=await audio.loadJSON(file);audio.mode='pre';$('audio-mode').value='pre';$('message').textContent=`${data.source?.name||file.name} · ${data.frames.length} meetpunten. Gebruik het bijbehorende audiobestand om mee te luisteren.`;modValues={};}catch(e){$('message').textContent=e.message;}};
 $('audio-mode').onchange=()=>{audio.mode=$('audio-mode').value;audio.resetCursor();modValues={};$('message').textContent=audio.mode==='pre'&&!audio.analysis?'Laad eerst een analyse-JSON.':audio.mode==='realtime'&&!audio.features?'Selecteer een audiobestand voor realtime analyse.':'';};
 $('play').onclick=async()=>{try{if(audio.playing)audio.pause();else await audio.play();}catch(e){$('message').textContent=e.message;}};
 $('restart').onclick=()=>{audio.seek(0);modValues={};engine.reset();};
 $('seek').oninput=()=>{audio.seek(Number($('seek').value));modValues={};engine.reset();};
 $('volume').oninput=()=>audio.player?.setVolume(Number($('volume').value));
 const container=$('mappings');
 for(const m of state.mappings){const row=document.createElement('div');row.className='mapping';const label=document.createElement('span');label.textContent=m.key;const target=document.createElement('select');for(const [v,l] of [['none','Uit'],['intensity','Intensiteit'],['size','Grootte'],['speed','Snelheid'],['turbulence','Turbulentie'],['density','Dichtheid'],['pulse','Puls']]){if(v!=='pulse'||['peak','onset'].includes(m.key))target.add(new Option(l,v));}target.value=m.target;
  const gain=document.createElement('input');gain.type='number';gain.min=0;gain.max=1000;gain.step=.1;gain.value=m.gain;gain.setAttribute('aria-label',`${m.key} versterking`);
  const smoothing=document.createElement('input');smoothing.type='number';smoothing.min=0;smoothing.max=5000;smoothing.step=10;smoothing.value=m.smoothing;smoothing.setAttribute('aria-label',`${m.key} smoothing in ms`);
  for(const field of [target,gain,smoothing])field.onchange=()=>{m.target=target.value;m.gain=Math.max(0,Math.min(1000,Number(gain.value)||0));m.smoothing=Math.max(0,Math.min(5000,Number(smoothing.value)||0));modValues={};save();};row.append(label,target,gain,smoothing);container.append(row);
 }
}
function sceneEditor(){const list=$('scenes');list.replaceChildren();for(const scene of state.scenes){const row=document.createElement('div');row.className='scene-row';
 const name=document.createElement('input');name.value=scene.name;name.setAttribute('aria-label','Scènenaam');name.oninput=()=>{scene.name=name.value;save();};row.append(name);
 for(const [key,label] of [['start','Start (s)'],['end','Einde (s)'],['fade','Overgang (s)']]){const field=document.createElement('input');field.type='number';field.min=0;field.step=.1;field.value=scene[key];field.setAttribute('aria-label',label);field.title=label;field.onchange=()=>{scene[key]=Math.max(0,Number(field.value)||0);if(scene.end<=scene.start)scene.end=scene.start+.1;field.value=scene[key];save();};row.append(field);}
 const type=document.createElement('select');for(const t of TYPES)type.add(new Option(t,t));type.value=scene.type;
 const exp=document.createElement('select');function options(){exp.replaceChildren();for(const [value,label] of Object.entries(EXPERIMENTS[scene.type]))exp.add(new Option(label,value));exp.value=scene.experiment;}
 options();type.onchange=()=>{scene.type=type.value;scene.experiment=Object.keys(EXPERIMENTS[scene.type])[0];options();save();};exp.onchange=()=>{scene.experiment=exp.value;save();};
 const remove=document.createElement('button');remove.textContent='×';remove.className='subtle';remove.setAttribute('aria-label','Scène verwijderen');remove.onclick=()=>{state.scenes=state.scenes.filter(s=>s.id!==scene.id);sceneEditor();save();};row.append(type,exp,remove);list.append(row);
 }}
if(id==='12'){$('add-scene').onclick=()=>{const start=Math.round(audio.position);state.scenes.push({id:crypto.randomUUID(),name:`Scène ${state.scenes.length+1}`,start,end:start+30,fade:2,type:state.type,experiment:state.experiment,config:{...structuredClone(state),scenes:undefined,mappings:undefined}});sceneEditor();save();};sceneEditor();}
function labelTime(t){return `${Math.floor(t/60)}:${String(Math.floor(t%60)).padStart(2,'0')}`;}
function tick(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;visualTime+=dt;let mods={};
 if(isAudio){const sample=audio.sample();const values=sample.values||{};audioValues=values;
  for(const m of state.mappings){const raw=Math.min(8,(values[m.key]||0)*m.gain);const alpha=m.smoothing?1-Math.exp(-dt*1000/m.smoothing):1;modValues[m.key]=(modValues[m.key]||0)+(raw-(modValues[m.key]||0))*alpha;
   if(m.target!=='none'&&m.target!=='pulse')mods[m.target]=(mods[m.target]||0)+modValues[m.key];
   // Alleen de eventbooleans veroorzaken impulsen; interpolatie triggert niets.
   if(m.target==='pulse'&&['peak','onset'].includes(m.key))for(const event of sample.events)if(event[m.key+'Detected'])engine.pulse(Math.max(.1,event[m.key]*m.gain));
  }
  $('seek').max=audio.duration;$('seek').value=sample.time;$('audio-time').textContent=`${labelTime(sample.time)} / ${labelTime(audio.duration)}`;$('play').textContent=audio.playing?'Pause':'Play';
 }
 let scenes=[{id:'live',type:state.type,experiment:state.experiment,weight:1}];if(id==='12')scenes=sceneWeights(state.scenes,audio.position).map(s=>({...s,time:audio.position-s.start}));
 // Tijdlijn pauzeert samen met de audioklok, ook zonder ingeladen audiobestand.
 const timelineNow=audio.position;const step=id==='12'?Math.max(0,Math.min(.1,timelineNow-timelinePrevious)):dt;timelinePrevious=timelineNow;
 engine.render(step,scenes,state,mods,{active:input.active,mode:state.interaction});
 if(id==='12'){$('timeline-empty').hidden=state.scenes.length>0;$('scene-status').textContent=scenes.map(s=>s.name).join(' + ')||'Geen actieve scène';}
 fpsFrames++;if(now-fpsTime>=1000){$('fps').textContent=`${Math.round(fpsFrames*1000/(now-fpsTime))} FPS`;fpsFrames=0;fpsTime=now;}
 requestAnimationFrame(tick);
}
window.addEventListener('pagehide',()=>{audio.pause();input.reset();});drawSources();requestAnimationFrame(tick);
