// Gerichte softwarecontroles; geen fysieke camera- of lichtvalidatie.
import assert from 'node:assert/strict';
import {analyseDetection,detectionFilter,acceptsColor} from './detection-filter.mjs';
import {analyseCircle} from '../../tests/02-brightness/analysis.mjs';
import {analyseConcentrations} from '../../tests/05-interaction-trigger/local-analysis.mjs';
import {CameraSettings,supportedCameraControls} from './camera-settings.mjs';
const w=24,h=18,roi={x:12,y:9,r:8},exclusion={x:11,y:10,r:2},data=new Uint8ClampedArray(w*h*4);
for(let i=0;i<data.length;i++)data[i]=(i*37+Math.floor(i/17)*53)%256;
for(const threshold of [0,100,220,255]){const settings={roi,exclusion,threshold};const a=analyseDetection(data,w,h,settings);assert.deepEqual(a.light,analyseCircle(data,w,h,roi,threshold));assert.deepEqual(a.sectors,analyseConcentrations(data,w,h,roi,threshold,0,exclusion));}
assert.equal(detectionFilter({mode:'unknown'}).mode,'brightness');
const f=detectionFilter({});assert.equal(acceptsColor(255,255,255,f),false);assert.equal(acceptsColor(40,70,255,f),true);assert.equal(acceptsColor(255,50,180,f),true);assert.equal(acceptsColor(10,10,20,f),false);
assert.equal(acceptsColor(255,0,0,{...f,hueStart:330,hueEnd:20}),true);
for(let i=0;i<data.length;i+=4){const rgb=(i/4)%3===0?[255,255,255]:(i/4)%3===1?[255,50,180]:[40,70,255];data.set([...rgb,255],i);}
for(const mode of ['brightness','color','combined']){const c={roi,exclusion,threshold:100,mode},a=analyseDetection(data,w,h,c);let all=0,outer=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,inROI=(x+.5-roi.x)**2+(y+.5-roi.y)**2<=roi.r**2,inCore=(x+.5-exclusion.x)**2+(y+.5-exclusion.y)**2<exclusion.r**2;
 const color=acceptsColor(data[i],data[i+1],data[i+2],f),bright=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]>100,accepted=inROI&&(mode==='brightness'?bright:mode==='color'?color:color&&bright);
 assert.equal(a.preview[i]>0,accepted);if(accepted){all++;if(inCore)assert.deepEqual([...a.preview.slice(i,i+3)],[255,135,0]);else {outer++;assert.deepEqual([...a.preview.slice(i,i+3)],[255,255,255]);}}
 }
 assert.equal(a.light.percentage,all/a.light.count*100);for(const g of a.sectors.grids)assert.equal(g.bright.reduce((x,y)=>x+y,0),outer);
}
assert.equal(supportedCameraControls({gain:{min:0,max:10},exposureTime:{min:1,max:50},exposure:{min:1,max:50},foo:{min:0,max:100}}).length,2);
assert.equal(supportedCameraControls({gain:{min:3,max:3}}).length,0);
let settings={deviceId:'mock',gain:2,exposureTime:10,exposureCompensation:0,exposureMode:'continuous'},invalidations=0,saved=[],fail=false,ignore=false;
const initial=structuredClone(settings),track={getSettings:()=>({...settings}),getCapabilities:()=>({gain:{min:0,max:10,step:1},exposureTime:{min:1,max:50,step:1},exposureCompensation:{min:-2,max:2,step:.5},exposureMode:['manual','continuous']}),getConstraints:()=>({}),applyConstraints:async c=>{if(fail)throw Error('Unsupported');if(!ignore)for(const p of c.advanced||[])Object.assign(settings,p);}};
const camera=new CameraSettings({onChange:()=>invalidations++,onSave:v=>saved.push(v)});await camera.attach(track);await camera.apply({exposureTime:20,gain:4});assert.equal(settings.exposureMode,'manual');assert.equal(settings.gain,4);assert.equal(saved.at(-1).exposureTime,20);assert.equal(invalidations,1);
await assert.rejects(camera.apply({gain:999}));assert.equal(settings.gain,4);
ignore=true;await assert.rejects(camera.apply({gain:6}),/niet overgenomen/);ignore=false;assert.equal(camera.busy,false);
fail=true;await assert.rejects(camera.apply({gain:5}));fail=false;assert.equal(camera.busy,false);assert.equal(invalidations,3);
await camera.reset();assert.deepEqual(settings,initial);assert.equal(saved.at(-1),null);
await camera.attach(track,{gain:5});assert.equal(settings.gain,5);const count=saved.length;const pending=camera.apply({gain:7});camera.detach();await pending;assert.equal(saved.length,count);
await camera.attach({getSettings:()=>({deviceId:'none'}),getCapabilities:()=>({}),getConstraints:()=>({})});assert.equal(camera.read().controls.length,0);assert.equal(camera.read().modes.length,0);
console.log('OK: originele Brightness-pariteit, exacte previews/sectoren, HSV/Combined, camera-capabilities, constraints, reset, opslag en camerawissel.');
