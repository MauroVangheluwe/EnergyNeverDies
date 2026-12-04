import {AudioPlayer} from '../08-audio-analysis/audio-player.js';
import {AudioFeatureAnalyzer,monoMix,sampleAnalysis,eventsBetween} from '../08-audio-analysis/audio-analysis.mjs';
import {AUDIO_PRESETS} from '../08-audio-analysis/presets.mjs';
import {validAnalysis} from '../generative/model.mjs';
export class ExperienceAudio{
 constructor(){this.player=null;this.analysis=null;this.mode='pre';this.running=false;this.base=0;this.anchor=0;this.span=672;this.loop=false;this.last=null;this.previousCycle=0;this.status={audio:false,json:false};this.volume=.7;}
 context(){this.player??=new AudioPlayer();return this.player.context;}
 get elapsed(){return this.base+(this.running?Math.max(0,this.context().currentTime-this.anchor):0);}
 get position(){return this.loop?this.elapsed%this.span:Math.min(this.elapsed,this.span);}
 get duration(){return this.player?.duration||this.analysis?.duration||672;}
 async loadAudio(file){this.pause();this.context();await this.player.load(file);const mono=monoMix(Array.from({length:this.player.buffer.numberOfChannels},(_,i)=>this.player.buffer.getChannelData(i)));this.player.prepareMono(mono);this.features=new AudioFeatureAnalyzer(this.player.buffer.sampleRate,AUDIO_PRESETS.breath);this.samples=new Float32Array(2048);this.player.analyser.fftSize=2048;this.player.setVolume(this.volume);this.status.audio=true;this.resetCursor();}
 async loadJSON(file){const data=JSON.parse(await file.text());if(!validAnalysis(data))throw new Error('Ongeldige Test 08-JSON.');this.analysis=data;this.status.json=true;this.resetCursor();}
 async loadDefaults(){const results=await Promise.allSettled([
  fetch(new URL('../../assets/audio/breath.mp3',import.meta.url)).then(r=>{if(!r.ok)throw Error('Breath ontbreekt');return r.blob();}).then(b=>this.loadAudio(b)),
  fetch(new URL('../08-audio-analysis/evidence/test-08-audio-analyse.json',import.meta.url)).then(r=>{if(!r.ok)throw Error('Analyse ontbreekt');return r.blob();}).then(b=>this.loadJSON(b))
 ]);return results.filter(r=>r.status==='rejected').map(r=>r.reason.message);}
 async play({span=this.duration,loop=false,offset=0}={}){
  await this.context().resume();this.pause();this.span=Math.max(.1,Math.min(span,this.duration));this.loop=loop;this.base=Math.max(0,Math.min(this.span,offset));
  if(this.player.buffer){this.player.setLoop(loop);this.player.seek(this.base===this.span?0:this.base);await this.player.play();for(const source of [this.player.source,this.player.analysisSource])if(source){source.loop=loop;source.loopStart=0;source.loopEnd=this.span;}this.anchor=this.player.startedAt;}else this.anchor=this.context().currentTime;
  this.running=true;this.resetCursor();
 }
 pause(){if(this.running)this.base=this.elapsed;this.running=false;this.player?.pause();}
 async seek(time){const active=this.running;this.pause();this.base=Math.max(0,Math.min(this.span,time));if(active)await this.play({span:this.span,loop:this.loop,offset:this.base});else this.resetCursor();}
 resetCursor(){this.last=this.position;this.previousCycle=Math.floor(this.elapsed/this.span);this.lastProcess=-Infinity;this.features?.reset();this.values=null;}
 sample(){const time=this.position,cycle=Math.floor(this.elapsed/this.span),looped=this.loop&&cycle>this.previousCycle,skippedCycles=looped?Math.max(0,cycle-this.previousCycle-1):0;let events=[];
  if(this.mode==='pre'&&this.analysis){this.values=sampleAnalysis(this.analysis.frames,time);if(this.running&&this.last!==null){if(skippedCycles)this.last=time;else if(looped){events=[...eventsBetween(this.analysis.frames,this.last,this.span),...eventsBetween(this.analysis.frames,-Infinity,time)];}else events=eventsBetween(this.analysis.frames,this.last,time);}}
  else if(this.features&&this.running&&(looped||time-this.lastProcess>=.05)){if(looped)this.features.reset();this.player.analyser.getFloatTimeDomainData(this.samples);this.values=this.features.process(this.samples,time);if(this.values.peakDetected||this.values.onsetDetected)events=[this.values];this.lastProcess=time;}
  this.last=time;this.previousCycle=cycle;return {time,elapsed:this.elapsed,values:this.values,events,looped,skippedCycles};
 }
 dispose(){this.pause();if(this.player){this.player.buffer=null;this.player.analysisBuffer=null;this.player.context.close().catch(()=>{});}this.player=null;this.features=null;this.samples=null;this.analysis=null;}
 setVolume(value){this.volume=value;this.player?.setVolume(value);}
}
