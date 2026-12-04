// Resourcecontrole met een WebGL-testdubbel; geen GPU- of FPS-benchmark.
import assert from 'node:assert/strict';
import {ExperienceRenderer} from './renderer.js';
import {defaultConfig} from './model.mjs';
let id=0;const constants=new Map(),deleted=[];
const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:(p,n)=>n,checkFramebufferStatus:()=>gl.FRAMEBUFFER_COMPLETE,deleteTexture:t=>deleted.push(t)}, {get(target,key){if(key in target)return target[key];if(/^[A-Z_0-9]+$/.test(key)){if(!constants.has(key))constants.set(key,++id);return constants.get(key);}if(String(key).startsWith('create'))return ()=>({id:++id});return ()=>{};}});
const canvas={width:640,height:360,getContext:()=>gl,addEventListener(){}};
const renderer=new ExperienceRenderer(canvas),layer=defaultConfig().layers.find(l=>l.type==='particles');layer.opacity=1;renderer.knownLayerIds=new Set([layer.id]);renderer.dt=1/60;
const state={layer,time:1,mod:{},contact:0,presence:1};renderer.render([state],'medium');const builds=renderer.programBuilds,allocations=renderer.textureAllocations,history=renderer.histories.get(layer.id);assert.ok(history);
renderer.render([],'medium');assert.equal(renderer.histories.get(layer.id),history);assert.equal(deleted.includes(history),false);
renderer.render([{...state,time:2,layer:{...layer,glow:1,opacity:.8,_attract:.7}}],'medium');assert.equal(renderer.programBuilds,builds);assert.equal(renderer.textureAllocations,allocations);assert.equal(renderer.histories.get(layer.id),history);assert.ok(renderer.historyTimes.has(layer.id));
renderer.knownLayerIds.clear();renderer.render([],'medium');assert.equal(renderer.histories.size,0);assert.equal(renderer.historyTimes.size,0);renderer.dispose();
console.log('OK: trigger/hold en tijdelijk onzichtbare lagen behouden shaders en trailbuffers; verwijderde lagen ruimen hun buffers op.');
