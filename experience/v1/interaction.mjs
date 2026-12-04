import {shortestAngle} from './detection-runtime.mjs';
export class InteractionManager{
 constructor(){this.contacts=new Set();this.active=false;this.angle=null;this.renderAngle=null;this.count=0;this.releases=0;this.lastTouch=null;this.lastRelease=null;this.lastNow=null;this.lastSignalAt=null;}
 setContact(source,active){const before=this.contacts.size>0;if(active)this.contacts.add(source);else this.contacts.delete(source);if(before!==(this.contacts.size>0))this.lastSignalAt=performance.now();}
 clearContacts(){if(this.contacts.size)this.lastSignalAt=performance.now();this.contacts.clear();}
 sample(config,audio,detection,now=performance.now()){const live=config.input==='live',valid=live&&detection.phase==='ready'&&detection.valid&&(!Number.isFinite(detection.analysisAt)||now-detection.analysisAt<=500);
  const automatic=config.input==='auto'&&audio.playing&&((audio.time%18>=3&&audio.time%18<5)||(audio.time%18>=9&&audio.time%18<15));
  const active=live?Boolean(valid&&detection.touched):config.input==='auto'?automatic:this.contacts.size>0;
  const dt=this.lastNow===null?0:Math.min(100,Math.max(0,now-this.lastNow));this.lastNow=now;
  const target=config.directional&&valid&&Number.isFinite(detection.angle)?detection.angle:null;
  const previous=this.angle;if(target!==null){this.renderAngle=this.renderAngle===null?target:this.renderAngle+shortestAngle(this.renderAngle,target)*(1-Math.exp(-dt/80));this.angle=this.renderAngle;}else this.angle=null;
  const angle=this.angle,moved=active&&angle!==null&&previous!==null&&Math.abs(shortestAngle(previous,angle))>.025;
  const changed=active!==this.active;if(changed){if(active){this.count++;this.lastTouch=new Date().toISOString();}else {this.releases++;this.lastRelease=new Date().toISOString();}const sourceAt=live?detection.transitionAt:config.input==='manual'?this.lastSignalAt:null;this.softwareDelay=Number.isFinite(sourceAt)?Math.max(0,now-sourceAt):null;this.changedAt=now;}
  this.active=active;return {active,angle,moved,count:this.count,changed,confidence:live?detection.confidence:1};
 }
}
