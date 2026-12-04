import {AudioPlayer} from '../08-audio-analysis/audio-player.js';
import {AudioFeatureAnalyzer,monoMix,sampleAnalysis,eventsBetween} from '../08-audio-analysis/audio-analysis.mjs';
import {AUDIO_PRESETS} from '../08-audio-analysis/presets.mjs';
import {validAnalysis} from './model.mjs';
export class AudioBridge{
 constructor(){this.player=null;this.analysis=null;this.mode='realtime';this.previous=0;this.values=null;this.lastAnalysis=-Infinity;this.freeOffset=0;this.freePlaying=false;this.generation=0;}
 context(){if(!this.player)this.player=new AudioPlayer();return this.player.context;}
 get duration(){return this.player?.duration||this.analysis?.duration||672;}
 get position(){return this.player?.buffer?this.player.position:this.freePlaying?Math.min(this.duration,this.freeOffset+Math.max(0,this.context().currentTime-this.started)):this.freeOffset;}
 get playing(){return this.player?.buffer?this.player.playing:this.freePlaying&&this.position<this.duration;}
 async loadAudio(file){const generation=++this.generation;this.pause();this.player??=new AudioPlayer();if(!await this.player.load(file)||generation!==this.generation)return;this.player.prepareMono(monoMix(Array.from({length:this.player.buffer.numberOfChannels},(_,i)=>this.player.buffer.getChannelData(i))));this.features=new AudioFeatureAnalyzer(this.player.buffer.sampleRate,AUDIO_PRESETS.breath);this.player.analyser.fftSize=2048;this.samples=new Float32Array(2048);this.resetCursor();}
 async loadJSON(file){const data=JSON.parse(await file.text());if(!validAnalysis(data))throw new Error('Geen geldige Test 08-analyse.');this.analysis=data;this.resetCursor();return data;}
 resetCursor(){this.previous=this.position;this.features?.reset();this.lastAnalysis=-Infinity;this.values=null;}
 async play(){if(this.player?.buffer)await this.player.play();else{await this.context().resume();if(this.freeOffset>=this.duration)this.freeOffset=0;this.started=this.context().currentTime;this.freePlaying=true;}this.resetCursor();}
 pause(){if(this.player?.buffer)this.player.pause();else{this.freeOffset=this.position;this.freePlaying=false;}}
 seek(t){if(this.player?.buffer)this.player.seek(t);else{this.freeOffset=Math.max(0,Math.min(this.duration,t));this.started=this.player?.context.currentTime||0;}this.resetCursor();}
 sample(){const time=this.position;let events=[];
  if(this.mode==='pre'&&this.analysis){this.values=sampleAnalysis(this.analysis.frames,time);if(time>this.previous)events=eventsBetween(this.analysis.frames,this.previous,time);}
  else if(this.features&&this.playing&&time-this.lastAnalysis>=.05){this.player.analyser.getFloatTimeDomainData(this.samples);this.values=this.features.process(this.samples,time);if(this.values.peakDetected||this.values.onsetDetected)events=[this.values];this.lastAnalysis=time;}
  this.previous=time;return {values:this.values,events,time};
 }
}
