import {validateConfig,clone,applyTrigger} from '../v1/model.mjs';
import {SUBTLE_LIVE} from '../v2/live-plasma.mjs';
import {newLayer} from '../v1/model.mjs';
import {applyLayerEdits,cleanLayerEdits} from './layer-controls.mjs';
export const ORIGINAL='original';
export const neutral=()=>({brightness:1,intensity:1,speed:1,colors:{},interaction:1,attack:1,release:1,previews:2});
// Validate with V1, then retain the supplied values rather than merged defaults.
export function exactConfig(value){const raw=value?.config||value?.payload||value;validateConfig(raw);return clone(raw);}
export function wrap(value){const c=exactConfig(value);if(!c._v3)c._v3={controls:neutral(),triggerChoice:ORIGINAL,originalTriggers:c.layers.map(l=>({id:l.id,triggers:clone(l.triggers)})),originalTriggerIntensity:c.triggerIntensity,live:{enabled:false,layer:{...newLayer('webcam'),...SUBTLE_LIVE,id:'v3-live-plasma',name:'Live Plasma Energy',visible:true,color:c.layers[0].color,colors:clone(c.layers[0].colors),timeline:false,audio:false,interaction:false,mappings:[],triggers:[],keyframes:[],_v3Live:true}},source:'V1'};if(c._v3.layerEdits)c._v3.layerEdits=cleanLayerEdits(c._v3.layerEdits,c.layers);return c;}
export function palette(config){return [...new Set(config.layers.flatMap(l=>[l.color,...l.colors,...l.keyframes.filter(k=>k.param==='color').map(k=>k.value),...l.triggers.map(t=>t.color)]))];}
export function visualConfig(config){const c=clone(config),g=c._v3.controls;
 // Only copies are modified. At neutral settings the original data is identical.
 for(const l of c.layers){if(Object.keys(g.colors).length){const color=x=>g.colors[x]||x;l.color=color(l.color);l.colors=l.colors.map(color);for(const k of l.keyframes)if(k.param==='color')k.value=color(k.value);for(const t of l.triggers)t.color=color(t.color);}for(const t of l.triggers){t.amount*=g.interaction;t.attack*=g.attack;t.release*=g.release;t.decay*=g.release;t.hold*=g.release;t.smoothing*=t.event==='release'?g.release:Math.min(g.attack,g.release);}}
 applyLayerEdits(c);if(c._v3.live.enabled)c.layers.push(clone(c._v3.live.layer));return c;
}
export function adjustStates(states,config,dt,phases,contact,envelope){const g=config._v3.controls;return states.map(s=>{const l=clone(s.layer);l.intensity*=g.intensity;if(g.speed!==1){const p=phases.get(l.id)||0;phases.set(l.id,p+dt*l.speed*(g.speed-1));}s={...s,layer:l,time:s.time+(phases.get(l.id)||0)};l.speed*=g.speed;if(l._v3Live&&l.liveTouchOnly)l.opacity*=envelope;return s;});}
export function chooseTrigger(config,name){if(name===ORIGINAL){for(const l of config.layers){const original=config._v3.originalTriggers.find(x=>x.id===l.id);if(original)l.triggers=clone(original.triggers);}config.triggerIntensity=config._v3.originalTriggerIntensity;}else applyTrigger(config,name);config._v3.triggerChoice=name;}
export function visualSnapshot(c){const x=clone(c);for(const k of ['detection','manualBaseline','cameraProfileId','sharedCameraDevice','cameraBeforeShared'])delete x[k];return JSON.stringify(x);}
