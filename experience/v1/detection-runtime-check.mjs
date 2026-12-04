import assert from 'node:assert/strict';
import {InteractionDetector,DETECTION_PRESETS} from '../../tests/05-interaction-trigger/detector.mjs';
import {V1Detector,CameraFrameTracker,shortestAngle} from './detection-runtime.mjs';
import {InteractionManager} from './interaction.mjs';
import {triggerValue} from './trigger.mjs';
import {Modulation,defaultConfig} from './model.mjs';
const baseline={concentration:{mean:8,deviation:2},brightness:{mean:4,deviation:.25}},params={...DETECTION_PRESETS.stable,activationThreshold:.95,releaseThreshold:.65,smoothingMs:120,activationMs:150,releaseMs:200};
// Zonder optionele uitbreidingen: exacte beslissingen en traces van de stabiele bron.
const original=new InteractionDetector(),v1=new V1Detector();
for(const d of [original,v1]){d.setParameters(params);d.baseline=structuredClone(baseline);d.phase='ready';}
for(let time=0;time<6000;time+=50){const touched=time>=1000&&time<2500||time>=3500&&time<4400,m={concentration:touched?14:8,brightness:touched?5:4};original.update(m,time);v1.update(m,time);assert.deepEqual(v1.trace,original.trace);assert.deepEqual(v1.snapshot(time),original.snapshot(time));}
v1.setParameters({...params,calibrationMs:5000});assert.deepEqual(v1.baseline,baseline);assert.equal(v1.phase,'ready');
v1.setParameters({...params,advancedConditions:true,concentrationActivationGate:.4,concentrationReleaseGate:.2,separateReleaseSmoothing:true,releaseSmoothingMs:60});assert.equal(v1.thresholds().concentrationOn,.4);v1.touched=true;v1.update({concentration:8,brightness:4},6100);assert.equal(v1.smoothingMs,120);
const frames=new CameraFrameTracker();for(let i=0;i<=6;i++){frames.receive(i*1000/6,{presentedFrames:i*5,mediaTime:i/6});frames.poll(i*1000/6,{totalVideoFrames:i*5});}
assert.ok(Math.abs(frames.presented.rate-30)<.001);assert.ok(Math.abs(frames.callbacks.rate-6)<.001);assert.ok(Math.abs(frames.decoded.rate-30)<.001);
assert.ok(Math.abs(shortestAngle(359*Math.PI/180,Math.PI/180)-2*Math.PI/180)<1e-10);
const manager=new InteractionManager(),config={input:'live',directional:true};
for(let i=0;i<60;i++)manager.sample(config,{}, {phase:'ready',valid:true,touched:true,analysisAt:i*16,transitionAt:0,angle:(i<30?359:1)*Math.PI/180},i*16);
assert.equal(manager.count,1);assert.equal(manager.releases,0);assert.ok(Math.abs(shortestAngle(359*Math.PI/180,manager.renderAngle))<.04);
manager.sample(config,{}, {phase:'ready',valid:false,touched:true},1000);assert.equal(manager.releases,1);
manager.sample(config,{}, {phase:'ready',valid:false,touched:true},1100);assert.equal(manager.releases,1);
const filtered=new Map(),trigger={event:'hold',amount:1,min:-2,max:2,attack:0,release:200,hold:0,decay:200,smoothing:80,directional:true,target:'direction'},context={time:1,edges:{touch:.5,release:0}};
let last=0,maxJump=0;for(let i=0;i<150;i++){const value=triggerValue(trigger,context,'t',filtered,.016,{active:true,angle:(i<75?179:-179)*Math.PI/180},1);if(i>70)maxJump=Math.max(maxJump,Math.abs(value-last));last=value;context.time+=.016;}
assert.ok(maxJump<.05,'Geen sprong bij de -π/π-overgang');
// Trigger aan/uit behoudt de geaccumuleerde animatiefase en laagidentiteiten.
const composition=defaultConfig();composition.layers=composition.layers.slice(0,1);const layer=composition.layers[0];layer.audio=false;layer.timeline=false;const modulation=new Modulation();let phase=0;
for(let i=0;i<100;i++){const states=modulation.update(composition,{time:i/60,values:{},playing:true},1/60,{active:i>20&&i<70,confidence:1,angle:null});assert.equal(states[0].layer.id,layer.id);assert.ok(states[0].time>phase);phase=states[0].time;}
console.log('OK: stabiele detector-pariteit, optionele poorten/smoothing, 30 unieke frames versus 6 callbacks, wraparound, één touch/hold/release en continue visualfase.');
