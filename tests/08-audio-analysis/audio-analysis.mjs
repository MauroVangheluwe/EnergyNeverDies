export const DEFAULT_SETTINGS=Object.freeze({sensitivity:1,smoothing:.7,peakThreshold:.2,onsetThreshold:.06,fftSize:2048,hopSeconds:.05});
export const VALUE_KEYS=Object.freeze(['amplitude','bass','mid','treble','peak','onset','spectralFlux']);
const clamp=x=>Math.max(0,Math.min(1,x));
export function normalizedSettings(value={}) {
  const s={...DEFAULT_SETTINGS,...value};
  if(![512,1024,2048,4096,8192].includes(s.fftSize))s.fftSize=2048;
  for(const [key,min,max] of [['sensitivity',.25,3],['smoothing',0,.98],['peakThreshold',.001,1],['onsetThreshold',.001,1]])s[key]=Number.isFinite(s[key])?Math.max(min,Math.min(max,s[key])):DEFAULT_SETTINGS[key];
  s.hopSeconds=.05;return s;
}
export function monoMix(channels) {
  const result=new Float32Array(channels[0]?.length||0);
  for(const channel of channels)for(let i=0;i<result.length;i++)result[i]+=channel[i]/channels.length;
  return result;
}
export function waveformOverview(samples,bins=1200) {
  const count=Math.max(1,Math.min(bins,samples.length)),result=new Float32Array(count*2);
  for(let bin=0;bin<count;bin++){
    const start=Math.floor(bin*samples.length/count),end=Math.floor((bin+1)*samples.length/count);let min=1,max=-1;
    for(let i=start;i<end;i++){min=Math.min(min,samples[i]);max=Math.max(max,samples[i]);}
    result[bin*2]=end>start?min:0;result[bin*2+1]=end>start?max:0;
  }return result;
}
export function windowAt(samples,sampleRate,time,target) {
  const end=Math.floor(time*sampleRate),start=end-target.length;
  target.fill(0);const from=Math.max(0,start),until=Math.min(samples.length,end);
  if(until>from)target.set(samples.subarray(from,until),from-start);return target;
}
export class AudioFeatureAnalyzer {
  constructor(sampleRate,settings={}) {
    this.sampleRate=sampleRate;this.settings=normalizedSettings(settings);this.n=this.settings.fftSize;
    this.real=new Float64Array(this.n);this.imag=new Float64Array(this.n);this.window=new Float64Array(this.n);this.magnitudes=new Float32Array(this.n/2+1);this.previous=new Float32Array(this.magnitudes.length);
    this.windowPower=0;
    for(let i=0;i<this.n;i++){const value=.5-.5*Math.cos(2*Math.PI*i/(this.n-1));this.window[i]=value;this.windowPower+=value*value;}
    this.reset();
  }
  reset(){this.previous.fill(0);this.previousPeak=0;this.fluxBaseline=0;this.lastPeak=-Infinity;this.lastOnset=-Infinity;this.lastTime=null;this.smoothed=null;}
  process(samples,time) {
    if(this.lastTime!==null&&time<this.lastTime)this.reset();
    const n=this.n,real=this.real,imag=this.imag;let sum=0,peak=0;
    for(let i=0;i<n;i++){const sample=Number.isFinite(samples[i])?samples[i]:0;sum+=sample*sample;peak=Math.max(peak,Math.abs(sample));real[i]=sample*this.window[i];imag[i]=0;}
    for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){const t=real[i];real[i]=real[j];real[j]=t;}}
    for(let length=2;length<=n;length<<=1){const angle=-2*Math.PI/length,cos=Math.cos(angle),sin=Math.sin(angle);
      for(let start=0;start<n;start+=length){let wr=1,wi=0;for(let j=0;j<length/2;j++){
        const a=start+j,b=a+length/2,tr=wr*real[b]-wi*imag[b],ti=wr*imag[b]+wi*real[b];
        real[b]=real[a]-tr;imag[b]=imag[a]-ti;real[a]+=tr;imag[a]+=ti;const next=wr*cos-wi*sin;wi=wr*sin+wi*cos;wr=next;
      }}
    }
    let bass=0,mid=0,treble=0,fluxSquared=0;const denominator=n*this.windowPower;
    for(let i=0;i<this.magnitudes.length;i++){
      const power=(real[i]**2+imag[i]**2)*(i===0||i===n/2?1:2)/denominator;
      const magnitude=Math.sqrt(power);this.magnitudes[i]=magnitude;
      const hz=i*this.sampleRate/n;
      if(hz>=20&&hz<250)bass+=power;else if(hz>=250&&hz<4000)mid+=power;else if(hz>=4000&&hz<=Math.min(20000,this.sampleRate/2))treble+=power;
      const delta=Math.max(0,this.magnitudes[i]-this.previous[i]);fluxSquared+=delta*delta;
    }
    const initialized=this.lastTime!==null,dt=initialized?Math.max(0,time-this.lastTime):this.settings.hopSeconds;
    const flux=initialized?Math.sqrt(fluxSquared):0,gain=this.settings.sensitivity;
    const peakStrength=initialized?clamp(Math.max(0,peak-this.previousPeak)*gain):0;
    const onsetStrength=initialized?clamp(Math.max(0,flux-this.fluxBaseline*1.5)*gain):0;
    const peakDetected=peakStrength>=this.settings.peakThreshold&&time-this.lastPeak>=.15;
    const onsetDetected=onsetStrength>=this.settings.onsetThreshold&&time-this.lastOnset>=.12;
    if(peakDetected)this.lastPeak=time;if(onsetDetected)this.lastOnset=time;
    const raw={amplitude:clamp(Math.sqrt(sum/n)*gain),bass:clamp(Math.sqrt(bass)*gain),mid:clamp(Math.sqrt(mid)*gain),treble:clamp(Math.sqrt(treble)*gain),spectralFlux:clamp(flux*gain)};
    const alpha=this.settings.smoothing===0?1:1-Math.pow(this.settings.smoothing,dt/this.settings.hopSeconds);
    if(!this.smoothed)this.smoothed={...raw};else for(const key of Object.keys(raw))this.smoothed[key]+=alpha*(raw[key]-this.smoothed[key]);
    this.fluxBaseline+=(1-Math.exp(-dt))* (flux-this.fluxBaseline);
    this.previous.set(this.magnitudes);this.previousPeak=peak;this.lastTime=time;
    return {time,...this.smoothed,peak:peakStrength,onset:onsetStrength,peakDetected,onsetDetected};
  }
}
export function analysisFrameCount(duration,hop=.05){return Math.ceil(duration/hop)+1;}
export function frameAt(frames,time) {
  if(!frames.length)return null;let lo=0,hi=frames.length-1;
  while(lo<hi){const middle=Math.ceil((lo+hi)/2);if(frames[middle].time<=time)lo=middle;else hi=middle-1;}
  return {index:lo,frame:frames[lo]};
}
export function sampleAnalysis(frames,time) {
  const current=frameAt(frames,time);if(!current)return null;
  const next=frames[current.index+1];if(!next||time<=current.frame.time)return {...current.frame};
  const factor=clamp((time-current.frame.time)/(next.time-current.frame.time)),result={...current.frame,time};
  for(const key of VALUE_KEYS)result[key]=current.frame[key]+factor*(next[key]-current.frame[key]);return result;
}
export function eventsBetween(frames,from,to) {
  if(to<from)return [...eventsBetween(frames,from,Infinity),...eventsBetween(frames,-Infinity,to)];
  const first=from===-Infinity?0:(frameAt(frames,from)?.index??0);
  const result=[];for(let i=first;i<frames.length&&frames[i].time<=to;i++)if(frames[i].time>from&&(frames[i].peakDetected||frames[i].onsetDetected))result.push(frames[i]);return result;
}
