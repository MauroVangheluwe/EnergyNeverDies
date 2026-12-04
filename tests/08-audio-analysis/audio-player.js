// Analysepad en afspeelvolume zijn gescheiden en starten op dezelfde audioklok.
export class AudioPlayer {
  constructor(Context=globalThis.AudioContext||globalThis.webkitAudioContext){
    if(!Context)throw new Error('Web Audio is niet beschikbaar.');
    this.context=new Context();this.gain=this.context.createGain();this.gain.gain.value=.7;this.gain.connect(this.context.destination);
    this.analyser=this.context.createAnalyser();this.analyser.smoothingTimeConstant=0;
    this.silent=this.context.createGain();this.silent.gain.value=0;this.analyser.connect(this.silent);this.silent.connect(this.context.destination);
    this.buffer=null;this.analysisBuffer=null;this.source=null;this.analysisSource=null;this.playing=false;this.offset=0;this.loop=false;this.generation=0;this.loadId=0;
  }
  async load(file){
    const id=++this.loadId;this.pause();this.buffer=null;this.analysisBuffer=null;this.offset=0;
    const decoded=await this.context.decodeAudioData(await file.arrayBuffer());if(id!==this.loadId)return false;
    this.buffer=decoded;return true;
  }
  prepareMono(mono){this.analysisBuffer=this.context.createBuffer(1,mono.length,this.buffer.sampleRate);this.analysisBuffer.copyToChannel(mono,0);}
  get duration(){return this.buffer?.duration||0;}
  get position(){
    if(!this.playing)return this.offset;
    const value=this.offset+Math.max(0,this.context.currentTime-this.startedAt);
    return this.loop&&this.duration?value%this.duration:Math.min(this.duration,value);
  }
  stopSources(){const sources=[this.source,this.analysisSource];this.source=null;this.analysisSource=null;for(const source of sources)if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();}}
  startSources(){
    const when=this.context.currentTime+.01;
    this.source=this.context.createBufferSource();this.source.buffer=this.buffer;this.source.loop=this.loop;this.source.connect(this.gain);
    this.analysisSource=this.context.createBufferSource();this.analysisSource.buffer=this.analysisBuffer;this.analysisSource.loop=this.loop;this.analysisSource.connect(this.analyser);
    const active=this.source;this.source.onended=()=>{if(this.source!==active||this.loop)return;this.offset=this.duration;this.playing=false;this.stopSources();};
    this.startedAt=when;this.playing=true;this.source.start(when,this.offset);this.analysisSource.start(when,this.offset);
  }
  async play(){if(this.playing||!this.buffer||!this.analysisBuffer)return;const generation=++this.generation;await this.context.resume();if(generation!==this.generation||!this.buffer||!this.analysisBuffer)return;if(this.offset>=this.duration)this.offset=0;this.startSources();}
  pause(){this.generation++;if(this.playing)this.offset=this.position;this.playing=false;this.stopSources();}
  seek(time){const wasPlaying=this.playing;this.generation++;this.stopSources();this.playing=false;this.offset=Math.max(0,Math.min(this.duration,time));if(wasPlaying&&this.offset<this.duration)this.startSources();}
  restart(){this.seek(0);}
  setVolume(value){this.gain.gain.setTargetAtTime(Math.max(0,Math.min(1,value)),this.context.currentTime,.015);}
  setLoop(value){if(value===this.loop)return;const position=this.position,playing=this.playing;this.loop=value;if(playing){this.stopSources();this.playing=false;this.offset=position;this.startSources();}}
}
