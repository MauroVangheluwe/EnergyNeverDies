import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makePreset,PRESETS,COLORS,SCENARIOS,scenarioComposition,scenarioFrame,validateComposition,LayerRuntime,activeLayers,moveLayer} from './model.mjs';
import {tests,supplementalTests} from '../../tests.js';
for(const name of PRESETS){const c=makePreset(name);assert.equal(c.layers.length,name==='Energy Confluence'?4:3);assert.deepEqual(validateComposition(JSON.parse(JSON.stringify(c))),c);for(const l of c.layers)assert.equal(l.mappings.length,7);}
assert.throws(()=>validateComposition({}));assert.throws(()=>validateComposition({...makePreset(),layers:Array(9).fill(makePreset().layers[0])}));
assert.throws(()=>validateComposition({...makePreset(),layers:[{...makePreset().layers[0],opacity:NaN}]}));
const c=makePreset();c.layers.forEach(l=>{l.mappings.forEach(m=>m.target='none');});c.layers[0].mappings[1]={key:'bass',target:'growth',gain:2,smoothing:0};c.layers[1].mappings[0]={key:'amplitude',target:'warp',gain:3,smoothing:1000};c.layers[2].mappings[5]={key:'peak',target:'branch',gain:2,smoothing:0};
const r=new LayerRuntime(),sample={values:{bass:.4,amplitude:.2},events:[{peakDetected:true,peak:.5}]};let states=r.update(c,sample,.05,false);
assert.equal(states[0].mod.growth,.8);assert.equal(states[0].mod.warp,undefined);assert(states[1].mod.warp>0&&states[1].mod.warp<.6);assert.equal(states[1].mod.growth,undefined);assert.equal(states[2].mod.branch,1);
const before=states[2].mod.branch;states=r.update(c,{values:sample.values,events:[]},.1,false);assert(states[2].mod.branch<before,'Peak decays; not retriggered from interpolated booleans');
c.layers[0].visible=false;assert.equal(activeLayers(c).length,2);c.solo=c.layers[1].id;assert.equal(activeLayers(c).length,1);c.solo=null;const last=c.layers[2].id;moveLayer(c,last,c.layers[0].id);assert.equal(c.layers[0].id,last);
const held=r.update(c,{values:{},events:[]},.1,true)[0].contact;const released=r.update(c,{values:{},events:[]},.1,false)[0].contact;assert(held>0&&released>0&&released<held);
for(const s of SCENARIOS){const base=scenarioComposition(s),snapshot=JSON.stringify(base);for(let t=0;t<s.duration;t+=1){const frame=scenarioFrame(base,s,t);assert.equal(frame.layers.length,s.count);assert.equal(JSON.stringify(base),snapshot);}}
assert.equal(SCENARIOS.reduce((n,s)=>n+s.duration,0),171);
const all=[...tests,...supplementalTests];assert.equal(all.length,24);assert.equal(tests.filter(t=>t.physicalKey).length,6);assert.equal(new Set(all.map(t=>t.storageId||t.id)).size,24);
for(const t of all){assert(fs.existsSync(t.href+'index.html'));const html=fs.readFileSync(t.href+'index.html','utf8');assert(html.includes(`data-test-id="${t.id}"`));if(t.physicalKey){assert.equal(t.storageId,'physical-'+t.physicalKey);assert(html.includes(`data-physical-key="${t.physicalKey}"`));}}
assert.equal(tests.find(t=>t.id==='17').storageId,'digital-17');assert.equal(supplementalTests[0].physicalKey,'19');
console.log('PASS: presets/import validation, onafhankelijke audio/smoothing, eenmalige events, geleidelijke interactie, verborgen/solo/reorder, niet-destructieve scenario’s en alle 24 unieke opslagrecords.');

const fields=makePreset('Particle Fields');assert(fields.layers.every(l=>!['filaments','transform'].includes(l.type)));
const thermal=makePreset('Thermal Energy');assert(thermal.layers.find(l=>l.color==='#FFD52B').opacity<=.25);
assert(new Set(makePreset('Energy Confluence').layers.map(l=>l.type)).size===4);
const gated=makePreset('Particle Fields');const quiet=new LayerRuntime().update(gated,{values:{amplitude:0,bass:0,mid:0,spectralFlux:0},events:[]},1,false);
const loud=new LayerRuntime().update(gated,{values:{amplitude:.3,bass:.25,mid:.2,spectralFlux:.06},events:[{onsetDetected:true,onset:.2}]},1,true);
assert(loud[0].presence>quiet[0].presence);assert(loud.filter(l=>l.contact>0).length===gated.layers.length);
assert(makePreset('Energy Transformation').layers.every(l=>l.evolution>.5));
console.log('PASS: nieuwe variatie, beperkt geel, audio-afhankelijke zichtbaarheid, meerlaagse interactie en evolutie.');
