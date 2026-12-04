import {monoMix,waveformOverview,AudioFeatureAnalyzer,windowAt,analysisFrameCount,normalizedSettings} from './audio-analysis.mjs';
self.onmessage=event=>{
  const message=event.data;
  try{
    if(message.type==='prepare'){
      const mono=monoMix(message.channels.map(buffer=>new Float32Array(buffer))),waveform=waveformOverview(mono);
      self.postMessage({type:'prepared',mono:mono.buffer,waveform:waveform.buffer},[mono.buffer,waveform.buffer]);return;
    }
    const mono=new Float32Array(message.mono),settings=normalizedSettings(message.settings),analyzer=new AudioFeatureAnalyzer(message.sampleRate,settings);
    const buffer=new Float32Array(settings.fftSize),duration=mono.length/message.sampleRate,total=analysisFrameCount(duration,settings.hopSeconds),frames=[];
    for(let i=0;i<total;i++){
      const time=Math.min(duration,i*settings.hopSeconds);windowAt(mono,message.sampleRate,time,buffer);frames.push(analyzer.process(buffer,time));
      if(i%100===0)self.postMessage({type:'progress',value:i/total});
    }
    self.postMessage({type:'complete',frames,settings,sampleRate:message.sampleRate,duration});
  }catch(error){self.postMessage({type:'error',message:error.message});}
};
