import {FrameMetrics} from './model.mjs';
export class Recorder{
 constructor(run){this.run=run;this.metrics=new FrameMetrics();this.started=performance.now();this.hiddenSince=null;}
 frame(now){this.metrics.add(now,document.hidden);this.run.elapsedSeconds=(now-this.started)/1000;}
 event(kind,detail={}){if(this.run.events.length<12000)this.run.events.push({kind,wallMs:performance.now()-this.started,...detail});else this.run.eventLogTruncated=true;}
 checkpoint(){this.run.metrics=this.metrics.summary(false);this.run.metrics.possibleThrottling ||= Boolean(this.run.visibilityChanged);this.run.updatedAt=new Date().toISOString();}
 finish(reason='completed'){this.run.elapsedSeconds=(performance.now()-this.started)/1000;this.run.metrics=this.metrics.summary(true);this.run.metrics.possibleThrottling ||= Boolean(this.run.visibilityChanged);if(this.hiddenSince!==null)this.run.hiddenDurationMs=(this.run.hiddenDurationMs||0)+performance.now()-this.hiddenSince;this.run.status=reason;this.run.finishedAt=new Date().toISOString();return this.run;}
 error(message){this.metrics.errors.push(message);this.event('error',{message});}
}
