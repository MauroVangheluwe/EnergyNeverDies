import {InteractionDetector} from '../../tests/05-interaction-trigger/detector.mjs';
export const ANALYSIS_RATES=[10,15,20,30];
export const shortestAngle=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
export const usableBaseline=b=>Boolean(b&&['concentration','brightness'].every(k=>Number.isFinite(b[k]?.mean)&&Number.isFinite(b[k]?.deviation)&&b[k].deviation>=0));
// Optionele V1-uitbreidingen. Zonder expliciete opties blijft de originele detector exact actief.
export class V1Detector extends InteractionDetector{
 setParameters(p,mode='manual'){
  const baseline=this.baseline,ready=this.phase==='ready';
  const ok=super.setParameters(p,mode);
  if(ok){this.options=p;if(ready&&baseline){this.baseline=baseline;this.phase='ready';}}
  return ok;
 }
 thresholds(){const t=super.thresholds(),p=this.options;if(p?.advancedConditions){if(Number.isFinite(p.concentrationActivationGate)&&p.concentrationActivationGate>=0)t.concentrationOn=p.concentrationActivationGate;if(Number.isFinite(p.concentrationReleaseGate)&&p.concentrationReleaseGate>=0)t.concentrationOff=p.concentrationReleaseGate;}return t;}
 update(measurement,now){const original=this.smoothingMs;
  if(this.options?.separateReleaseSmoothing&&this.touched&&Number.isFinite(this.options.releaseSmoothingMs))this.smoothingMs=Math.max(0,this.options.releaseSmoothingMs);
  try{return super.update(measurement,now);}finally{this.smoothingMs=original;}
 }
}
export class RateMeter{
 constructor(){this.reset();}
 reset(){this.start=null;this.count=0;this.rate=null;}
 add(now,amount=1){if(this.start===null){this.start=now;return;}this.count+=Math.max(0,amount);if(now-this.start>=1000){this.rate=this.count*1000/(now-this.start);this.start=now;this.count=0;}}
}
// presentedFrames telt unieke compositorframes, callbackRate telt callback-uitvoeringen.
// decodedFrames is apart: browser-decodering is geen bewijs van fysieke webcam-output.
export class CameraFrameTracker{
 constructor(){this.reset();}
 reset(){this.presented=new RateMeter();this.callbacks=new RateMeter();this.decoded=new RateMeter();this.lastPresented=null;this.lastDecoded=null;this.token=null;this.mediaTime=null;this.serial=0;}
 receive(now,m){this.callbacks.add(now);const count=m.presentedFrames;if(Number.isFinite(count)){if(this.lastPresented!==null)this.presented.add(now,Math.max(0,count-this.lastPresented));else this.presented.add(now,0);this.lastPresented=count;}
  if(Number.isFinite(m.mediaTime)&&m.mediaTime!==this.mediaTime){this.mediaTime=m.mediaTime;this.token=++this.serial;}
 }
 poll(now,quality){const total=quality?.totalVideoFrames;if(!Number.isFinite(total))return null;const count=Math.max(this.lastDecoded??0,total-(Number.isFinite(quality.droppedVideoFrames)?quality.droppedVideoFrames:0));if(this.lastDecoded!==null)this.decoded.add(now,Math.max(0,count-this.lastDecoded));else this.decoded.add(now,0);this.lastDecoded=count;return count;}
}
export function detectionConditions(d){const t=d.trace,thresholds=d.thresholds();return {score:t?.score??null,scoreSufficient:t? t.score>=thresholds.on:null,concentration:t?.c??null,concentrationSufficient:t?t.c>=thresholds.concentrationOn:null,activationElapsed:t?.activationElapsed??null,activationRequired:d.activationMs,activationSufficient:t?.activationElapsed!=null?t.activationElapsed>=d.activationMs:null,contact:d.touched,releaseScore:t?t.score<thresholds.off:null,releaseConcentration:t?t.c<thresholds.concentrationOff:null,releaseElapsed:t?.releaseElapsed??null,releaseRequired:d.releaseMs,releaseSufficient:t?.releaseElapsed!=null?t.releaseElapsed>=d.releaseMs:null,thresholds};}
