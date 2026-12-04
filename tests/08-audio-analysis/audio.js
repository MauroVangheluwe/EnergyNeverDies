import {initTestPage,download} from '../test-page.js';
import {AudioPlayer} from './audio-player.js';
import {AudioFeatureAnalyzer,VALUE_KEYS,normalizedSettings,windowAt,frameAt,sampleAnalysis,eventsBetween} from './audio-analysis.mjs';
import {AUDIO_PRESETS} from './presets.mjs';
initTestPage();
const $=id=>document.getElementById(id);
const labels={amplitude:'Overall amplitude',bass:'Bass',mid:'Mid',treble:'Treble',peak:'Peak',onset:'Onset',spectralFlux:'Spectral flux'};
const meters={};
for(const key of VALUE_KEYS){const container=document.createElement('div');container.className='audio-meter';const label=document.createElement('span');label.className='meter-name';label.textContent=labels[key];const value=document.createElement('output');value.textContent='—';const meter=document.createElement('progress');meter.max=1;meter.value=0;meter.setAttribute('aria-label',labels[key]);container.append(label,value,meter);$('meters').append(container);meters[key]={container,value,meter};}
let player=null,mono=null,overview=null,features=null,spectrumFeatures=null,timeData=null,settings=normalizedSettings(),ready=false;
let pre=null,worker=null,workerKind=null,rejectTask=null,loadToken=0,revision=0,preRunning=false,fileInfo=null;
let lastProcess=-Infinity,lastPreTime=0,lastPosition=0,peakUntil=0,onsetUntil=0;
function timeLabel(value){const seconds=Math.floor(Math.max(0,value||0)),minutes=Math.floor(seconds/60);return seconds>=3600?`${Math.floor(seconds/3600)}:${String(minutes%60).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`:`${String(minutes).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`;}
function showMessage(text){$('message').textContent=text;}
function clearMeters(){for(const key of VALUE_KEYS){meters[key].value.textContent='—';meters[key].meter.value=0;meters[key].container.classList.remove('flash');}peakUntil=0;onsetUntil=0;}
function showValues(values,events=[]){
  if(!values)return;
  for(const key of VALUE_KEYS){meters[key].value.textContent=values[key].toFixed(3);meters[key].meter.value=values[key];}
  const now=performance.now();if(events.some(frame=>frame.peakDetected))peakUntil=now+180;if(events.some(frame=>frame.onsetDetected))onsetUntil=now+180;
}
function controls(){
  const playing=Boolean(player?.playing);$('play').disabled=!ready||playing;$('pause').disabled=!playing;$('restart').disabled=!ready;$('timeline').disabled=!ready;
  $('pre-controls').hidden=$('mode').value!=='pre';$('pre-analyze').disabled=!ready||preRunning;$('cancel-analysis').hidden=!preRunning;$('export-analysis').disabled=!pre;
}
function cancelTask(){if(worker){worker.terminate();worker=null;workerKind=null;const reject=rejectTask;rejectTask=null;reject?.(new DOMException('Geannuleerd','AbortError'));}}
function runTask(message,transfer=[]){
  cancelTask();return new Promise((resolve,reject)=>{
    const active=new Worker(new URL('./analysis-worker.js',import.meta.url),{type:'module'});worker=active;workerKind=message.type;rejectTask=reject;
    function finish(){active.terminate();if(worker===active){worker=null;workerKind=null;rejectTask=null;}}
    active.onmessage=event=>{
      const data=event.data;if(data.type==='progress'){$('analysis-progress').textContent=`Vooraf analyseren · ${Math.round(data.value*100)}%`;return;}
      finish();if(data.type==='error')reject(new Error(data.message));else resolve(data);
    };
    active.onerror=()=>{finish();reject(new Error('De lokale analyseworker kon niet worden uitgevoerd. Gebruik localhost.'));};
    active.postMessage(message,transfer);
  });
}
function rebuildAnalyzers(){
  if(!ready)return;features=new AudioFeatureAnalyzer(player.buffer.sampleRate,settings);spectrumFeatures=new AudioFeatureAnalyzer(player.buffer.sampleRate,{...settings,smoothing:0});timeData=new Float32Array(settings.fftSize);player.analyser.fftSize=settings.fftSize;lastProcess=-Infinity;lastPosition=player.position;lastPreTime=lastPosition;
}
function drawWaveform(){
  const canvas=$('waveform'),ctx=canvas.getContext('2d');ctx.fillStyle='#f2f1ee';ctx.fillRect(0,0,canvas.width,canvas.height);if(!overview)return;
  ctx.strokeStyle='#111';ctx.lineWidth=1;ctx.beginPath();const count=overview.length/2;
  for(let i=0;i<count;i++){const x=(i+.5)/count*canvas.width;ctx.moveTo(x,canvas.height/2-overview[i*2+1]*canvas.height*.46);ctx.lineTo(x,canvas.height/2-overview[i*2]*canvas.height*.46);}ctx.stroke();
}
function drawSpectrum(magnitudes){
  const canvas=$('spectrum'),ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);if(!magnitudes||!ready)return;
  const sampleRate=player.buffer.sampleRate,maxHz=Math.min(20000,sampleRate/2),top=8,bottom=canvas.height-20;
  ctx.strokeStyle='#FF4A1C';ctx.lineWidth=2;ctx.beginPath();
  for(let x=0;x<canvas.width;x+=3){const hz=20*Math.pow(maxHz/20,x/canvas.width),bin=Math.min(magnitudes.length-1,Math.round(hz*settings.fftSize/sampleRate)),db=20*Math.log10(Math.max(1e-6,magnitudes[bin])),level=Math.max(0,Math.min(1,(db+90)/90)),y=bottom-level*(bottom-top);if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);}ctx.stroke();
  ctx.font='12px monospace';ctx.fillStyle='#6e6b66';for(const hz of [20,250,4000,maxHz]){ctx.textAlign=hz===maxHz?'right':'left';const x=Math.log(hz/20)/Math.log(maxHz/20)*canvas.width;ctx.fillText(hz>=1000?`${Math.round(hz/1000)} kHz`:`${hz} Hz`,x,canvas.height-4);}
}
function previewAtPosition(){
  if(!ready)return;const position=player.position;lastPreTime=position;lastPosition=position;lastProcess=-Infinity;clearMeters();
  if($('mode').value==='pre'){
    if(pre)showValues(sampleAnalysis(pre.frames,position));
  }else{
    const preview=new AudioFeatureAnalyzer(player.buffer.sampleRate,settings);windowAt(mono,player.buffer.sampleRate,position,timeData);showValues(preview.process(timeData,position));drawSpectrum(preview.magnitudes);
  }
  features.reset();
}
$('audio-file').onchange=async()=>{
  const file=$('audio-file').files?.[0];if(!file)return;
  const token=++loadToken;revision++;cancelTask();preRunning=false;ready=false;pre=null;mono=null;overview=null;$('play-time').textContent='00:00 / 00:00';$('timeline').value='0';$('timeline').max='0';$('playhead').style.left='0%';clearMeters();drawWaveform();drawSpectrum(null);controls();showMessage('Audiobestand laden…');$('analysis-progress').textContent='';
  try{
    if(!player)player=new AudioPlayer();
    if(!await player.load(file)||token!==loadToken)return;
    fileInfo={name:file.name,size:file.size,type:file.type,lastModified:file.lastModified,channels:player.buffer.numberOfChannels};
    showMessage('Waveform voorbereiden…');
    const channels=Array.from({length:player.buffer.numberOfChannels},(_,i)=>player.buffer.getChannelData(i).slice().buffer);
    const data=await runTask({type:'prepare',channels},channels);if(token!==loadToken)return;
    mono=new Float32Array(data.mono);overview=new Float32Array(data.waveform);player.prepareMono(mono);ready=true;
    $('timeline').max=player.duration;$('timeline').value='0';player.setVolume(Number($('volume').value));player.setLoop($('loop').checked);
    rebuildAnalyzers();drawWaveform();showMessage(file.name);previewAtPosition();controls();
  }catch(error){if(token===loadToken&&error.name!=='AbortError'){showMessage(`Audio niet beschikbaar: ${error.message}`);ready=false;controls();}}
};
$('play').onclick=async()=>{if(!ready)return;try{await player.play();controls();}catch(error){showMessage(`Afspelen niet beschikbaar: ${error.message}`);}};
$('pause').onclick=()=>{player?.pause();controls();};
$('restart').onclick=async()=>{if(!ready)return;player.pause();player.restart();previewAtPosition();try{await player.play();}catch(error){showMessage(error.message);}controls();};
function seek(value){if(!ready)return;player.seek(value);previewAtPosition();controls();}
$('timeline').oninput=()=>seek(Number($('timeline').value));
$('waveform').addEventListener('click',event=>{const bounds=$('waveform').getBoundingClientRect();seek((event.clientX-bounds.left)/bounds.width*(player?.duration||0));});
$('volume').oninput=()=>player?.setVolume(Number($('volume').value));
$('loop').onchange=()=>player?.setLoop($('loop').checked);
$('mode').onchange=()=>{previewAtPosition();controls();if($('mode').value==='pre'&&!pre)$('analysis-progress').textContent='Bereken eerst de volledige analyse.';};
function settingsChanged(preset='manual'){
  $('audio-preset').value=typeof preset==='string'&&preset in AUDIO_PRESETS?preset:'manual';
  settings=normalizedSettings({sensitivity:Number($('sensitivity').value),smoothing:Number($('smoothing').value),peakThreshold:Number($('peak-threshold').value),onsetThreshold:Number($('onset-threshold').value),fftSize:Number($('fft-size').value)});
  for(const [id,key] of [['sensitivity','sensitivity'],['smoothing','smoothing'],['peak-threshold','peakThreshold'],['onset-threshold','onsetThreshold']])$(id+'-value').textContent=settings[key].toFixed(3);
  revision++;pre=null;if(workerKind==='analyze'){cancelTask();preRunning=false;}$('analysis-progress').textContent='Instellingen gewijzigd; analyseer opnieuw.';
  rebuildAnalyzers();previewAtPosition();controls();
}
for(const id of ['sensitivity','smoothing','peak-threshold','onset-threshold'])$(id).oninput=settingsChanged;
$('fft-size').onchange=settingsChanged;
function applyPreset(name){
  const preset=AUDIO_PRESETS[name];if(!preset)return;
  for(const [id,key] of [['sensitivity','sensitivity'],['smoothing','smoothing'],['peak-threshold','peakThreshold'],['onset-threshold','onsetThreshold'],['fft-size','fftSize']])$(id).value=preset[key];
  settingsChanged(name);
}
$('audio-preset').onchange=()=>applyPreset($('audio-preset').value);
$('reset').onclick=()=>applyPreset('default');
$('pre-analyze').onclick=async()=>{
  if(!ready||preRunning)return;const currentRevision=revision,source=mono.slice();preRunning=true;$('analysis-progress').textContent='Vooraf analyseren · 0%';controls();
  try{const data=await runTask({type:'analyze',mono:source.buffer,sampleRate:player.buffer.sampleRate,settings},[source.buffer]);if(currentRevision!==revision)return;
    pre={schemaVersion:1,algorithmVersion:'energy-audio-v1',source:{...fileInfo},duration:data.duration,sampleRate:data.sampleRate,analysisChannels:1,settings:data.settings,frames:data.frames};
    $('analysis-progress').textContent=`Volledige analyse klaar · ${data.frames.length} tijdstippen`;lastPreTime=player.position;
  }catch(error){if(error.name!=='AbortError')$('analysis-progress').textContent=`Analyse mislukt: ${error.message}`;}
  finally{if(currentRevision===revision)preRunning=false;controls();}
};
$('cancel-analysis').onclick=()=>{revision++;cancelTask();preRunning=false;$('analysis-progress').textContent='Voorafgaande analyse geannuleerd.';controls();};
$('export-analysis').onclick=()=>{if(pre)download(new Blob([JSON.stringify(pre)],{type:'application/json'}),'test-08-audio-analyse.json');};
function tick(now){
  if(ready){
    const position=player.position;$('timeline').value=position;$('playhead').style.left=`${position/player.duration*100}%`;$('play-time').textContent=`${timeLabel(position)} / ${timeLabel(player.duration)}`;
    if(position<lastPosition){features.reset();lastProcess=-Infinity;}
    if(now-lastProcess>=45){
      if($('mode').value==='realtime'&&player.playing){player.analyser.getFloatTimeDomainData(timeData);const value=features.process(timeData,position);showValues(value,[value]);drawSpectrum(features.magnitudes);lastProcess=now;}
      if($('mode').value==='pre'&&pre){const value=sampleAnalysis(pre.frames,position),events=player.playing?eventsBetween(pre.frames,lastPreTime,position):[];showValues(value,events);windowAt(mono,player.buffer.sampleRate,position,timeData);spectrumFeatures.process(timeData,position);drawSpectrum(spectrumFeatures.magnitudes);lastPreTime=position;lastProcess=now;}
    }
    lastPosition=position;controls();
  }
  meters.peak.container.classList.toggle('flash',now<peakUntil);meters.onset.container.classList.toggle('flash',now<onsetUntil);
  requestAnimationFrame(tick);
}
window.addEventListener('pagehide',()=>{player?.pause();cancelTask();});
drawWaveform();drawSpectrum(null);controls();requestAnimationFrame(tick);
