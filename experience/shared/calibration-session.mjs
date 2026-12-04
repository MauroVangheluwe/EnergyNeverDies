import {V1Detector} from '../v1/detection-runtime.mjs';
import {tunedDetection} from '../v2/camera-profiles.mjs';
const copy=value=>structuredClone(value);
const percentile=(values,p)=>[...values].sort((a,b)=>a-b)[Math.floor((values.length-1)*p)];
export const GUIDE_PHASES=['calibrating','training','proposal','validating','review'];

// Zelfde detector, uitsluitend bestaande numerieke beeldmetingen. Geen cameratoegang/opslag.
export class CalibrationSession {
  constructor(){this.phase='idle';this.rows=[];this.attempts=[];this.truth=false;this.session=0;}
  start(parameters,context,now){
    if(this.rows.length)this.attempts.push({phase:this.phase,parameters:copy(this.parameters),baseline:copy(this.detector?.baseline),rows:this.rows,trainingRange:this.trainingRange});
    this.parameters=copy(parameters);this.context=context;this.rows=[];this.truth=false;this.session=0;
    this.detector=new V1Detector();this.detector.setParameters(this.parameters,'manual');this.detector.calibrate(now);
    this.phase='calibrating';this.started=now;this.lastTruthAt=now;this.touches=0;this.releases=0;this.proposal=null;this.reason='';this.state=null;this.trainingRange=null;this.validationFresh=false;
  }
  mark(active,now){
    if(!['training','validating'].includes(this.phase)||active===this.truth)return;
    this.truth=active;this.lastTruthAt=now;if(active)this.touches++;else this.releases++;
  }
  feed(measurement,now,timestamp){
    if(!GUIDE_PHASES.includes(this.phase))return;
    const previous=this.phase;this.state=this.detector.update(measurement,now);
    if(previous==='calibrating'){
      if(this.state.phase==='uncalibrated'){this.cancel(this.state.reason);return;}
      if(this.state.phase==='ready'){this.phase='training';this.calibratedAt=new Date(timestamp).toISOString();this.session++;this.lastTruthAt=now;}
      return;
    }
    if(!['training','validating'].includes(this.phase))return;
    if(this.rows.length>=12000){this.cancel('Te veel meetpunten. Begin een nieuwe begeleide afstelling.');return;}
    const settle=Math.max(300,this.parameters.smoothingMs*2,this.parameters.activationMs,this.parameters.releaseMs);
    this.rows.push({time:timestamp,analysisTime:now,session:this.session,role:this.phase==='training'?'training':'validation',truth:this.truth,detected:this.state.touched,valid:this.state.valid,score:this.detector.trace?.score??null,concentration:this.detector.trace?.c??null,pixels:Number.isFinite(measurement.brightness)?measurement.brightness:null,settled:now-this.lastTruthAt>=settle});
  }
  counts(role=this.phase==='validating'||this.phase==='review'?'validation':'training'){
    const rows=this.rows.filter(r=>r.role===role&&(role!=='validation'||r.session===this.session)&&r.valid&&(role!=='training'||r.settled)&&Number.isFinite(r.score));
    return {idle:rows.filter(r=>!r.truth).length,touch:rows.filter(r=>r.truth).length,rows};
  }
  enough(role){const n=this.counts(role);return !this.truth&&n.idle>=20&&n.touch>=20&&this.touches>=3&&this.releases>=3;}
  // Verdeling van de scores met/zonder gemarkeerde aanraking. Alleen score; concentratievoorwaarden blijven daarnaast gelden.
  distribution(role='training'){
    const rows=this.counts(role).rows,idle=rows.filter(r=>!r.truth).map(r=>r.score).sort((a,b)=>a-b),touch=rows.filter(r=>r.truth).map(r=>r.score).sort((a,b)=>a-b);
    if(idle.length<5||touch.length<5)return null;
    const pixels=rows.filter(r=>!r.truth&&Number.isFinite(r.pixels)).map(r=>r.pixels);
    const rates=on=>({on,miss:touch.filter(v=>v<on).length/touch.length,false:idle.filter(v=>v>=on).length/idle.length});
    let best=rates(idle[idle.length-1]+1e-6);
    for(const v of [...idle,...touch]){const r=rates(v);if(r.miss+r.false<best.miss+best.false)best=r;}
    return {idle,touch,idle50:percentile(idle,.5),idle95:percentile(idle,.95),idleMax:idle[idle.length-1],touch20:percentile(touch,.2),touch50:percentile(touch,.5),pixels:pixels.length?percentile(pixels,.5):null,best};
  }
  recommend(){
    if(this.phase!=='training'||!this.enough('training'))throw Error('Markeer minstens drie aanrakingen en laat telkens los. Verzamel minstens 20 stabiele meetpunten met en zonder aanraking.');
    const d=this.lastDistribution=this.distribution('training'),low=d.idle95,high=d.touch20;
    this.overlap=high<=low;
    if(this.overlap&&(d.touch50<=d.idle50||d.best.miss+d.best.false>=.6))throw Error('Aanraking verhoogt de score nauwelijks. Bekijk de verdeling hieronder: controleer pixelselectie, belichting of reflecties en meet opnieuw.');
    const on=this.overlap?d.best.on:(low+high)/2,off=this.overlap?d.idle50+(on-d.idle50)*.75:low+(high-low)*.25;
    this.proposal={activationThreshold:on,releaseThreshold:Math.min(off,on*.98)};
    this.trainingRange={idle95:low,touch20:high,overlap:this.overlap,expectedMiss:d.best.miss,expectedFalse:d.best.false};this.baseParameters={...this.parameters,...this.proposal};
    this.phase='proposal';this.tune(0,0);return this.proposal;
  }
  tune(sensitivity,response){
    if(!['proposal','review'].includes(this.phase))throw Error('Stop eerst de controle voordat je bijstelt.');
    this.parameters={...this.baseParameters,...tunedDetection(this.baseParameters,{sensitivity,stability:-response,speed:response})};
    this.detector.setParameters(this.parameters,'manual');this.detector.clearSignal();this.phase='proposal';this.validationFresh=false;
  }
  startValidation(now){
    if(!['proposal','review'].includes(this.phase))throw Error('Bereken eerst een voorstel.');
    this.phase='validating';this.session++;this.truth=false;this.touches=0;this.releases=0;this.lastTruthAt=now;this.detector.clearSignal();this.validationFresh=false;
  }
  finishValidation(){
    if(this.phase!=='validating'||!this.enough('validation'))throw Error('Controleer minstens drie nieuwe aanrakingen en laat telkens los. Er zijn minstens 20 geldige punten per toestand nodig.');
    this.phase='review';this.validationFresh=true;
    return this.counts('validation').rows;
  }
  cancel(reason='Begeleiding gestopt; de bestaande afstelling is behouden.'){
    this.phase='cancelled';this.reason=reason;this.truth=false;this.validationFresh=false;
  }
  get canApply(){return this.phase==='review'&&this.validationFresh;}
}
