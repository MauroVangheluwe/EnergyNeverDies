import {initTestPage,download} from '../test-page.js';
import {EnergyEngine} from '../generative/engine.js';
import {DEFAULTS as LEGACY_DEFAULTS} from '../generative/model.mjs';
import {ExperienceAudio} from './audio.js';
import {VisualRenderer} from './renderer.js';
import {Recorder} from './recorder.mjs';
import {EFFECTS,LABELS,STATES,QUALITIES,DEFAULT_MAPPINGS,AudioModulator,ContactInput,mixState,presetAt,demoTimeline,timelineAt,scenarios,clamp} from './model.mjs';
import {exportResults} from '../export-results.js';
const $=id=>document.getElementById(id),id=document.body.dataset.testId,key=`end-suite-${id}`;
const evidencePromise=initTestPage();
const defaults={quality:'medium',color:'#ff4a1c',effect:id==='13'?'trails':'filaments',preset:'Calm',input:'auto',reaction:'deflect',layout:id==='15'?1:0,symmetry:false,mirror:false,audioMode:'pre',scenes:demoTimeline(true,id==='12'),mappings:structuredClone(DEFAULT_MAPPINGS),source:{x:.5,y:.5}};
let data={settings:structuredClone(defaults),runs:[]};
try{const stored=JSON.parse(localStorage.getItem(key));if(stored)data={...data,...stored,settings:{...defaults,...stored.settings}};}catch{$('message').textContent='Opgeslagen voortgang kon niet worden geladen.';}
for(const run of data.runs)if(run.status==='running'){run.status='interrupted';run.interruption='Pagina werd gesloten of herladen; geen volledige meting.';}
const audio=new ExperienceAudio(),modulator=new AudioModulator(),contact=new ContactInput(),catalog=scenarios(id),legacy=new EnergyEngine($('legacy-output'));
let renderer=null,recorder=null,current=null,sequence=[],triggers=[],triggerIndex=0,scenarioGeneration=0,starting=false,previous=performance.now(),lastClock=null,phase=0,lastSave=0,lastUI=0,fpsFrames=0,fpsStarted=previous;
let eventCounts={peaks:0,onsets:0},lastPreset='',lastSceneKey='',runningSettings=null;
const reactions=['gather','spread','deflect','branch','transform','transfer','intensity'];
function message(text){$('message').textContent=text;}
function save(){try{localStorage.setItem(key,JSON.stringify(data));}catch{message('Lokale opslag mislukt. Exporteer de resultaten.');}}
function error(text){message(text);if(recorder)recorder.error(text);}
try{renderer=new VisualRenderer($('visual-output'),text=>{error(text);if(recorder&&text.includes('context verloren')){sequence=[];finish('failed',false);}});}catch(e){error(e.message);}
const assetTask=audio.loadDefaults().then(errors=>{audio.mode=data.settings.audioMode;assetStatus();if(errors.length)message(errors.join(' · ')+' · Kies bestanden onder Instellingen.');});
function assetStatus(){const mismatch=audio.analysis&&audio.status.audio&&Math.abs(audio.analysis.duration-audio.player.duration)>.25; $('audio-status').textContent=`${audio.status.audio?'Breath geladen':'Geen audiobestand'} · ${audio.status.json?'Test 08-JSON geladen':'Geen analyse-JSON'}${mismatch?' · Let op: duur audio en JSON verschilt':''}`;}
function field(name,type='change'){$(name).addEventListener(type,()=>{const el=$(name);data.settings[name]=el.type==='checkbox'?el.checked:el.value;if(name==='layout')data.settings[name]=Number(el.value);if(name==='audioMode'){audio.mode=el.value;audio.resetCursor();modulator.reset();}if(name==='input')contact.reset();recorder?.event('setting-change',{name,value:data.settings[name]});save();});const el=$(name);if(el.type==='checkbox')el.checked=data.settings[name];else el.value=data.settings[name];}
for(const [value,name] of Object.entries(LABELS))if(EFFECTS.includes(value))$('effect').add(new Option(name,value));
for(const value of Object.keys(STATES))$('preset').add(new Option(value,value));
for(const name of ['effect','preset','input','reaction','quality','layout','symmetry','mirror','audioMode'])field(name);
field('color','input');
$('audio-file').onchange=async()=>{if(recorder){message('Stop de meting voordat je de audiobron vervangt.');return;}const f=$('audio-file').files[0];if(!f)return;try{await audio.loadAudio(f);assetStatus();message(f.name);}catch(e){error(e.message);}};
$('json-file').onchange=async()=>{if(recorder){message('Stop de meting voordat je de analyse vervangt.');return;}const f=$('json-file').files[0];if(!f)return;try{await audio.loadJSON(f);assetStatus();message(f.name);}catch(e){error(e.message);}};
$('volume').oninput=()=>audio.setVolume(Number($('volume').value));
function renderResults(){
 if($('clear-runs'))$('clear-runs').disabled=Boolean(recorder)||starting||data.runs.length===0;
 const table=$('run-rows');table.replaceChildren();
 for(const run of [...data.runs].reverse()){
  const row=document.createElement('tr');const cell=text=>{const td=document.createElement('td');td.textContent=text;row.append(td);return td;};
  cell(run.name);cell(({completed:'Afgelopen',stopped:'Gestopt',interrupted:'Onderbroken',running:'Loopt',failed:'Mislukt'})[run.status]||run.status);
  cell(`${(run.elapsedSeconds||0).toFixed(1)} s`);cell(run.metrics?.averageFPS==null?'—':run.metrics.averageFPS.toFixed(1));
  const rating=document.createElement('select');rating.setAttribute('aria-label',`Beoordeling ${run.name}`);for(const label of ['Niet getest','Goed','Redelijk','Onvoldoende'])rating.add(new Option(label,label));rating.value=run.rating||'Niet getest';rating.onchange=()=>{run.rating=rating.value;save();};cell('').append(rating);
  const note=document.createElement('input');note.type='text';note.value=run.comment||'';note.placeholder='Korte opmerking';note.setAttribute('aria-label',`Opmerking ${run.name}`);note.oninput=()=>{run.comment=note.value;save();};cell('').append(note);
  const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Metingen';const pre=document.createElement('pre');pre.textContent=JSON.stringify({metrics:run.metrics,resolution:run.resolution,memory:run.memory,clock:run.clock,timelineUsed:run.timelineUsed,settings:run.settings,settingsEnd:run.settingsEnd,audio:run.audio,events:run.events,screenshots:run.screenshots},null,2);details.append(summary,pre);cell('').append(details);table.append(row);
 }
}
if($('clear-runs'))$('clear-runs').onclick=()=>{
 if(recorder||starting)return;
 data.runs=[];save();renderResults();message(`Uitgevoerde scenario’s van Test ${id} zijn gewist.`);
};
const list=$('scenario-list');
for(const scenario of catalog){const item=document.createElement('div');item.className='scenario-item';const name=document.createElement('span');name.textContent=scenario.name;const button=document.createElement('button');button.textContent='Start';button.onclick=()=>begin(scenario);item.append(name,button);list.append(item);}
function describeRun(s){return {id:crypto.randomUUID(),scenarioId:s.id,name:s.name,status:'running',startedAt:new Date().toISOString(),elapsedSeconds:0,rating:'Niet getest',comment:'',settings:structuredClone(data.settings),scenario:structuredClone(s),audio:{...audio.status,mode:audio.mode,analysisAlgorithm:audio.analysis?.algorithmVersion||null,analysisSettings:audio.mode==='pre'?audio.analysis?.settings||null:'Breath-preset uit Test 08',source:audio.analysis?.source||null,clock:'AudioContext.currentTime',duration:audio.duration},schemaVersion:1,clock:{span:audio.span,loop:audio.loop,reference:'AudioContext.currentTime'},timelineUsed:s.timeline?structuredClone(s.custom?data.settings.scenes:demoTimeline(false,s.engine==='legacy',s.loop||48)):null,metrics:null,events:[],screenshots:[],memory:{supported:false,reason:'Geen betrouwbare geheugen-API beschikbaar zonder cross-origin isolation.'},browser:{userAgent:navigator.userAgent,devicePixelRatio:devicePixelRatio,energySaver:'Niet automatisch vast te stellen'}};}
async function begin(s,{keepSequence=false}={}){
 if(starting)return;if(!keepSequence)sequence=[];finish('stopped',false);starting=true;const generation=++scenarioGeneration;
 const buttons=[...list.querySelectorAll('button'),$('run-all'),$('quick'),$('stability')].filter(Boolean);buttons.forEach(b=>b.disabled=true);
 try{
  // Resume binnen de gebruikersklik; wacht daarna pas op eventuele bestandsvoorbereiding.
  const unlock=audio.context().resume();message('Scenario voorbereiden…');await unlock;await assetTask;if(generation!==scenarioGeneration)return;
  if(!renderer&&s.engine!=='legacy')throw Error('Dit scenario vereist WebGL. Gebruik de Canvas-scenario’s of uitgebreide bediening.');
  current=structuredClone(s);runningSettings=structuredClone(data.settings);triggers=[...(s.triggers||[])];triggerIndex=0;lastPreset='';lastSceneKey='';contact.reset();contact.pending=[];modulator.reset();legacy.reset();phase=0;lastClock=null;eventCounts={peaks:0,onsets:0};
  if(s.quality){data.settings.quality=s.quality;$('quality').value=s.quality;}
  const span=s.loop||((s.timeline&&!s.custom)?48:audio.duration);await audio.play({span,loop:Boolean(s.loop),offset:0});if(generation!==scenarioGeneration){audio.pause();return;}
  recorder=new Recorder(describeRun(s));data.runs.push(recorder.run);recorder.run.resolution= s.engine==='legacy'?[1920,1080]:QUALITIES[data.settings.quality];measureMemory(recorder.run,'start');recorder.event('scenario-start',{simulation:s.triggers?.length>0||Boolean(s.periodic),hidden:document.hidden});
  if(document.hidden)recorder.event('visibility',{hidden:true});
  message(`${s.name} · automatische meting. Geef je beoordeling pas na afloop.`);renderResults();save();
 }catch(e){error(e.message);if(recorder)finish('failed',false);else{const failure=new Recorder(describeRun(s));failure.error(e.message);data.runs.push(failure.finish('failed'));save();renderResults();}current=null;sequence=[];}finally{starting=false;buttons.forEach(b=>b.disabled=false);}
}
function finish(reason='stopped',next=true){
 if(!recorder){if(!next){audio.pause();contact.reset();}return;}
 contact.reset();recorder.event('scenario-stop',{reason,peaks:eventCounts.peaks,onsets:eventCounts.onsets});recorder.run.settingsEnd=structuredClone(data.settings);const finished=recorder.finish(reason);measureMemory(finished,'end');recorder=null;audio.pause();current=null;lastClock=null;save();renderResults();message(reason==='completed'?'Scenario afgelopen. Beoordeel het resultaat hieronder.':'Meting gestopt; beschikbare gegevens zijn bewaard.');
 if(next&&sequence.length){const following=sequence.shift();queueMicrotask(()=>begin(following,{keepSequence:true}));}
}
$('stop').onclick=()=>{scenarioGeneration++;starting=false;sequence=[];finish('stopped',false);};
$('run-all').onclick=()=>{const selected=id==='16'?catalog.filter(s=>s.id.startsWith('quick-')):catalog.filter(s=>s.duration<=100);sequence=selected.slice(1);begin(selected[0],{keepSequence:true});};
if($('quick'))$('quick').onclick=$('run-all').onclick;
if($('stability'))$('stability').onclick=()=>begin(catalog.find(s=>s.id==='stability'));
$('play').onclick=async()=>{try{if(recorder){message('Gebruik Stop meting om een scenario te stoppen.');return;}if(audio.running)audio.pause();else{await audio.context().resume();await assetTask;await audio.play({span:audio.duration,offset:audio.position>=audio.span?0:audio.position});}lastClock=null;}catch(e){error(e.message);}};
$('seek').oninput=async()=>{try{const value=Number($('seek').value);recorder?.event('seek',{to:value,measurementContinuity:'onderbroken door handmatig zoeken'});await audio.seek(value);modulator.reset();phase=value*.3;legacy.reset();lastClock=null;}catch(e){error(e.message);}};
$('fullscreen').onclick=()=>$('stage').requestFullscreen?.().catch(e=>error(e.message));
$('screenshot').onclick=()=>{const canvas=$('legacy-output').hidden?$('visual-output'):$('legacy-output');canvas.toBlob(async blob=>{if(!blob){error('Screenshot niet beschikbaar.');return;}const name=`test-${id}-${Date.now()}.png`;download(blob,name);recorder?.run.screenshots.push({name,audioSeconds:audio.position,settings:structuredClone(data.settings),source:current?.id||'preview'});try{const evidence=await evidencePromise;if(!evidence)throw Error('Bewijsgalerij niet gereed');await evidence.addFiles([new File([blob],name,{type:'image/png'})]);message('Screenshot gedownload en lokaal als bewijsmateriaal bewaard.');}catch(e){error('Screenshot gedownload; toevoegen aan bewijsgalerij mislukt: '+e.message);}save();},'image/png');};
$('export-json').onclick=()=>exportResults('json');$('export-md').onclick=()=>exportResults('md');
$('reset').onclick=()=>{sequence=[];finish('stopped',false);data.settings=structuredClone(defaults);save();location.reload();};
contact.addEventListener('contact',event=>recorder?.event(event.detail.kind,{...event.detail,audioSeconds:audio.position}));
function manual(active,source){if(data.settings.input!=='manual')return;contact.setContact(active,{source});}
for(const el of [$('trigger'),$('stage')]){
 el.onpointerdown=e=>{if(e.button!==0)return;el.setPointerCapture(e.pointerId);manual(true,el.id);};
 for(const name of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(name,()=>manual(false,el.id));
}
$('trigger').onkeydown=e=>{if(e.code==='Enter'&&!e.repeat)manual(true,'enter');};$('trigger').onkeyup=e=>{if(e.code==='Enter')manual(false,'enter');};
document.addEventListener('keydown',e=>{if(e.code==='Space'&&!e.repeat&&!e.target.closest('input,textarea,select,[contenteditable="true"]')){e.preventDefault();manual(true,'space');}});
document.addEventListener('keyup',e=>{if(e.code==='Space'){if(contact.contacts.has('space'))e.preventDefault();contact.setContact(false,{source:'space'});}});
window.addEventListener('blur',()=>contact.reset());
window.energyExperienceInput={setContact(active,{source='detector'}={}){if(data.settings.input==='adapter')contact.setContact(Boolean(active),{source:'adapter:'+source});},kind:'future-adapter',connected:false};
$('input').addEventListener('change',()=>message(data.settings.input==='adapter'?'Toekomstig aansluitpunt: geen camera of Test 05-detectie verbonden.':'Interactiebron: '+(data.settings.input==='manual'?'handmatige simulatie':'automatische simulatie')));
function editor(){const root=$('scene-rows');root.replaceChildren();for(const scene of data.settings.scenes){const row=document.createElement('div');row.className='scene-row';
 const text=document.createElement('input');text.value=scene.name;text.setAttribute('aria-label','Scènenaam');text.oninput=()=>{scene.name=text.value;save();};row.append(text);
 for(const key of ['start','end','fade']){const f=document.createElement('input');f.type='number';f.min=0;f.max=672;f.step=.1;f.value=scene[key];f.setAttribute('aria-label',({start:'Start (s)',end:'Einde (s)',fade:'Crossfade (s)'})[key]);f.onchange=()=>{scene[key]=clamp(Number(f.value)||0,0,672);if(scene.end<=scene.start)scene.end=Math.min(672,scene.start+.1);if(scene.start>=672)scene.start=671.9;f.value=scene[key];save();};row.append(f);}
 const type=document.createElement('select');for(const t of id==='12'?['particles','organic','flows']:EFFECTS)type.add(new Option(LABELS[t],t));type.value=scene.type;type.onchange=()=>{scene.type=type.value;save();};row.append(type);
 const preset=document.createElement('select');for(const name of Object.keys(STATES))preset.add(new Option(name,name));preset.value=scene.preset||'Calm';preset.onchange=()=>{scene.preset=preset.value;save();};row.append(preset);
 const remove=document.createElement('button');remove.textContent='×';remove.className='subtle';remove.setAttribute('aria-label','Scène verwijderen');remove.onclick=()=>{data.settings.scenes=data.settings.scenes.filter(s=>s!==scene);editor();save();};row.append(remove);root.append(row);
 }}
$('add-scene').onclick=()=>{const start=Math.min(671,Math.floor(audio.position));data.settings.scenes.push({id:crypto.randomUUID(),name:'Eigen scène',type:id==='12'?'particles':data.settings.effect,start,end:Math.min(672,start+30),fade:3,preset:data.settings.preset});editor();save();};
$('demo-timeline').onclick=()=>{data.settings.scenes=demoTimeline(true,id==='12');editor();save();};
$('import-old').onclick=()=>{try{const old=JSON.parse(localStorage.getItem('end-generative-13'));if(!old?.scenes?.length){message('Geen eerdere opgeslagen tijdlijn gevonden.');return;}data.settings.scenes=old.scenes.map(s=>({...s,preset:'Calm'}));editor();save();message('Eerdere tijdlijn gekopieerd; oorspronkelijke opslag is behouden.');}catch(e){error(e.message);}};editor();
const mappingRoot=$('mappings');for(const m of data.settings.mappings){const row=document.createElement('div');row.className='mapping-row';const label=document.createElement('span');label.textContent=m.key;const target=document.createElement('select');for(const [value,name] of Object.entries({none:'Uit',speed:'Beweging',warp:'Vervorming',density:'Dichtheid',growth:'Groei',light:'Licht',branch:'Vertakkingen',transform:'Transformatie'}))target.add(new Option(name,value));target.value=m.target;const gain=document.createElement('input'),smoothing=document.createElement('input');for(const f of [gain,smoothing]){f.type='number';f.min=0;f.step=1;}gain.max=1000;gain.value=m.gain;gain.setAttribute('aria-label',`${m.key} versterking`);smoothing.max=5000;smoothing.value=m.smoothing;smoothing.setAttribute('aria-label',`${m.key} smoothing ms`);for(const f of [target,gain,smoothing])f.onchange=()=>{m.target=target.value;m.gain=clamp(Number(gain.value)||0,0,1000);m.smoothing=clamp(Number(smoothing.value)||0,0,5000);modulator.reset();recorder?.event('mapping-change',{mapping:{...m}});save();};row.append(label,target,gain,smoothing);mappingRoot.append(row);}
$('source-x').value=data.settings.source.x;$('source-y').value=data.settings.source.y;for(const axis of ['x','y'])$('source-'+axis).oninput=()=>{data.settings.source[axis]=clamp(Number($('source-'+axis).value));save();};
function tick(now){
 try{
 const wallDt=Math.min(.1,Math.max(0,(now-previous)/1000));previous=now;const sample=audio.sample();
 const dt=audio.running?(lastClock===null?0:Math.min(.1,Math.max(0,sample.elapsed-lastClock))):(recorder||['12','15'].includes(id))?0:wallDt;lastClock=sample.elapsed;
 if(recorder){recorder.frame(now);for(const e of sample.events){if(e.peakDetected)eventCounts.peaks++;if(e.onsetDetected)eventCounts.onsets++;}if(sample.looped)recorder.event('loop',{cycle:Math.floor(sample.elapsed/audio.span),skippedCycles:sample.skippedCycles});
  const elapsed=sample.elapsed;
  if(current.periodic&&triggers.length<=Math.floor(elapsed/12)*2){const n=Math.floor(elapsed/12)*12;triggers.push([n+2,true],[n+6,false]);}
  if(data.settings.input==='auto')while(triggerIndex<triggers.length&&elapsed>=triggers[triggerIndex][0]){const [planned,active]=triggers[triggerIndex++];contact.setContact(active,{source:'automatic-simulation'});recorder.event('scheduled-trigger',{plannedAudioSeconds:planned,actualAudioSeconds:elapsed,schedulerDelayMs:Math.max(0,(elapsed-planned)*1000),active});}
 }
 const contactValue=contact.update(wallDt),activeAudio=current?Boolean(current.audio):audio.running,mod=modulator.update(activeAudio?sample.values:null,activeAudio?sample.events:[],dt,data.settings.mappings);
 let selected=STATES[data.settings.preset],presetName=data.settings.preset;
 if(current?.presetSweep){const p=presetAt(recorder.run.elapsedSeconds);selected=p.values;presetName=p.name;if(lastPreset!==p.name){recorder.event('visual-state',{name:p.name,settings:p.values});lastPreset=p.name;}}
 const isTimeline=current?.timeline||(!current&&['12','15'].includes(id));let scenes=[{type:current?.effect||data.settings.effect,preset:presetName,weight:1}];
 if(isTimeline){const timeline=current?.custom||!current?data.settings.scenes:demoTimeline(false,current.engine==='legacy',current.loop||48);scenes=timelineAt(timeline,sample.time);
  if(audio.loop&&sample.time>audio.span-3){const first=timeline[0];scenes=[{...scenes.at(-1),weight:1-(sample.time-audio.span+3)/3},{...first,weight:(sample.time-audio.span+3)/3}];}
  presetName=scenes.map(s=>s.preset||'Calm').join(' / ');selected=STATES[scenes[0]?.preset]||STATES.Calm;if(scenes[1])selected=mixState(selected,STATES[scenes[1].preset]||STATES.Calm,scenes[1].weight);
 }
 const sceneKey=scenes.map(s=>s.id||s.type).join('|');if(recorder&&isTimeline&&sceneKey!==lastSceneKey){recorder.event('scenes',{audioSeconds:sample.time,scenes:scenes.map(({id,type,preset,weight})=>({id,type,preset,weight}))});lastSceneKey=sceneKey;}
 const legacyActive=current?.engine==='legacy'||(id==='12'&&!current);$('legacy-output').hidden=!legacyActive;$('visual-output').hidden=legacyActive;
 phase+=dt*(selected.speed+(mod.speed||0));const reaction=current?.reaction||data.settings.reaction,two=Boolean(current?.two||id==='15');
 if(legacyActive){const cfg={...LEGACY_DEFAULTS,color:data.settings.color,count:1100,size:2.5,speed:selected.speed*2,trails:.94,intensity:.4,mirror:data.settings.mirror,symmetry:data.settings.symmetry};legacy.render(dt,scenes.map((s,i)=>({...s,id:s.id||'scene-'+i,type:['particles','organic','flows'].includes(s.type)?s.type:'particles',experiment:s.experiment||(s.type==='organic'?'breath':s.type==='flows'?'lines':'free')})),cfg,{intensity:mod.light,size:mod.growth,speed:mod.speed,turbulence:mod.warp,density:mod.density},{active:contactValue>.4,mode:reaction==='gather'?'attract':'repel'});}
 else if(renderer)renderer.render(phase,scenes,{...data.settings,two,reaction:reactions.indexOf(reaction),contact:contactValue,values:selected,mod});
 if(!recorder)contact.pending.length=0;
 if(recorder){for(const e of contact.pending.splice(0))recorder.event('render-submit',{source:e.source,active:e.active,latencyMs:performance.now()-e.at,definition:'invoer tot CPU-renderaanroep; geen GPU-, scherm- of fysieke latentiemeting'});if(now-lastSave>3000){recorder.event('technical-sample',{audioSeconds:sample.time,values:sample.values,visualState:{...selected},modulation:{...mod},scenes:scenes.map(({type,weight})=>({type,weight})),contact:contactValue,engine:legacyActive?'Canvas':'WebGL',resolution:legacyActive?[1920,1080]:QUALITIES[data.settings.quality]});recorder.checkpoint();save();lastSave=now;}if(recorder.run.elapsedSeconds>=current.duration)finish('completed');}
 fpsFrames++;if(now-fpsStarted>=1000){$('fps').textContent=`${Math.round(fpsFrames*1000/(now-fpsStarted))} FPS`;fpsFrames=0;fpsStarted=now;}
 if(now-lastUI>200){$('elapsed').textContent=recorder?`${recorder.run.elapsedSeconds.toFixed(1)} / ${current.duration} s`:'Geen meting';$('play').textContent=audio.running?'Pause preview':'Play preview';$('audio-time').textContent=`${timeLabel(sample.time)} / ${timeLabel(audio.duration)}`;$('seek').max=audio.span;$('seek').value=sample.time;$('contact-status').textContent=`${contact.active?'Actief':'Losgelaten'} · ${data.settings.input==='adapter'?'adapter (niet verbonden)':data.settings.input==='manual'?'handmatige simulatie':'automatische simulatie'}`;$('trigger').classList.toggle('primary',contact.active);$('visual-state').textContent=`${presetName} · ${scenes.map(s=>legacyActive&&!['particles','organic','flows'].includes(s.type)?LABELS.particles:LABELS[s.type]||s.type).join(' + ')}${two?' · twee digitale previews':''}`;lastUI=now;}
 }catch(e){error(e.stack||e.message);sequence=[];finish('failed',false);}
 requestAnimationFrame(tick);
}
async function measureMemory(run,phase){
 if(!globalThis.crossOriginIsolated||typeof performance.measureUserAgentSpecificMemory!=='function')return;
 try{const result=await performance.measureUserAgentSpecificMemory();run.memory={...run.memory,supported:true,reason:null,[phase]:{bytes:result.bytes,api:'measureUserAgentSpecificMemory'}};save();}catch(e){run.memory.reason=e.message;}
}
function timeLabel(value){return `${Math.floor(value/60)}:${String(Math.floor(value%60)).padStart(2,'0')}`;}
document.addEventListener('visibilitychange',()=>{recorder?.event('visibility',{hidden:document.hidden,possibleThrottling:true});if(recorder)recorder.run.visibilityChanged=true;if(document.hidden)recorder.hiddenSince=performance.now();else if(recorder.hiddenSince!==null){recorder.run.hiddenDurationMs=(recorder.run.hiddenDurationMs||0)+performance.now()-recorder.hiddenSince;recorder.hiddenSince=null;}});
window.addEventListener('error',e=>recorder?.error(e.message));window.addEventListener('unhandledrejection',e=>recorder?.error(String(e.reason)));
window.addEventListener('pagehide',()=>{sequence=[];finish('interrupted',false);audio.dispose();save();});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
renderResults();save();requestAnimationFrame(tick);
