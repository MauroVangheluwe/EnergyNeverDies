import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
import { extractPlasma, projectPoint } from './extraction.mjs';
import { PlasmaRenderer } from './renderer.js';
initTestPage();
const $=id=>document.getElementById(id),video=$('video'),live=$('live'),output=$('output');
const ctx=live.getContext('2d'),frame=document.createElement('canvas'),frameCtx=frame.getContext('2d',{willReadFrequently:true});
const isolated=document.createElement('canvas'),isolatedCtx=isolated.getContext('2d');
const projected=document.createElement('canvas');projected.width=640;projected.height=360;const projectedCtx=projected.getContext('2d');
let renderer=null,active=false,raf=0,lastVideoTime=-1,lastUpload=-Infinity,lastRender=null,previousMask=null,previousCentroid=null;
let roi={x:320,y:180,r:108},drag=null,hasFrame=false;
function settings(){const hex=$('color').value;return {effect:$('effect').value,intensity:Number($('intensity').value),speed:Number($('speed').value),custom:$('palette').value==='custom',tint:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}}
function controls(){
  $('speed-control').hidden=$('effect').value==='glow';$('color').hidden=$('palette').value!=='custom';
  $('capture').disabled=!active||!hasFrame;$('fullscreen').disabled=!active||!hasFrame||typeof output.requestFullscreen!=='function';
}
function clearEffects(){renderer?.reset();previousMask=null;previousCentroid=null;lastVideoTime=-1;}
function resetROI(){roi={x:frame.width/2,y:frame.height/2,r:Math.min(frame.width,frame.height)*.3};}
const camera=createCamera({video,
  onStart(){
    if(!renderer)renderer=new PlasmaRenderer(output);
    frame.width=Math.min(640,video.videoWidth);frame.height=Math.round(frame.width*video.videoHeight/video.videoWidth);
    live.width=isolated.width=frame.width;live.height=isolated.height=frame.height;
    $('live-preview').style.aspectRatio=`${frame.width}/${frame.height}`;
    resetROI();clearEffects();lastUpload=-Infinity;lastRender=null;active=true;hasFrame=false;
    live.hidden=false;$('placeholder').hidden=true;controls();raf=requestAnimationFrame(tick);
  },
  onStop(){active=false;cancelAnimationFrame(raf);drag=null;hasFrame=false;clearEffects();live.hidden=true;$('placeholder').hidden=false;controls();}
});
function drawOriginal(){ctx.drawImage(frame,0,0);ctx.strokeStyle='#FF4A1C';ctx.lineWidth=2;ctx.beginPath();ctx.arc(roi.x,roi.y,roi.r,0,Math.PI*2);ctx.stroke();ctx.fillStyle='#FF4A1C';ctx.fillRect(roi.x+roi.r-5,roi.y-5,10,10);}
function updateSource(current){
  frameCtx.drawImage(video,0,0,frame.width,frame.height);
  const pixels=frameCtx.getImageData(0,0,frame.width,frame.height);
  const extracted=extractPlasma(pixels.data,frame.width,frame.height,roi,Number($('threshold').value),previousMask);
  isolatedCtx.putImageData(new ImageData(extracted.mask,frame.width,frame.height),0,0);
  projectedCtx.fillStyle='#000';projectedCtx.fillRect(0,0,640,360);
  const radius=360*.43;
  projectedCtx.drawImage(isolated,roi.x-roi.r,roi.y-roi.r,roi.r*2,roi.r*2,320-radius,180-radius,radius*2,radius*2);
  const centroid=extracted.centroid?projectPoint(extracted.centroid,roi):null;
  const motion=centroid&&previousCentroid?{x:centroid.x-previousCentroid.x,y:centroid.y-previousCentroid.y}:{x:0,y:0};
  const samples=extracted.samples.map(sample=>({...sample,...projectPoint(sample,roi)}));
  renderer.updateSource(projected,{samples,motion,activity:extracted.activity},current);
  previousMask=extracted.mask;previousCentroid=centroid;hasFrame=true;drawOriginal();controls();
}
function tick(now){
  if(!active)return;
  try{
    const current=settings();
    if(video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastUpload>=1000/30){updateSource(current);lastVideoTime=video.currentTime;lastUpload=now;}
    if(lastRender!==null&&now-lastRender>500)clearEffects();
    renderer.render(lastRender===null?0:(now-lastRender)/1000,current);lastRender=now;
  }catch(error){camera.stop();$('message').textContent=`Transformatie niet beschikbaar: ${error.message}`;return;}
  raf=requestAnimationFrame(tick);
}
for(const id of ['effect','palette','color'])$(id).addEventListener('change',()=>{clearEffects();controls();});
$('threshold').oninput=()=>{$('threshold-value').textContent=$('threshold').value;clearEffects();};
$('reset').onclick=()=>{
  $('effect').value='glow';$('threshold').value='110';$('threshold-value').textContent='110';$('intensity').value='1';$('speed').value='1';$('palette').value='original';$('color').value='#ff4a1c';
  if(active){resetROI();if(hasFrame)drawOriginal();}clearEffects();controls();
};
function point(event){const b=live.getBoundingClientRect();return {x:(event.clientX-b.left)*live.width/b.width,y:(event.clientY-b.top)*live.height/b.height};}
live.addEventListener('pointerdown',event=>{
  if(!active)return;const p=point(event),hit=18*live.width/live.getBoundingClientRect().width;
  const resize=Math.hypot(p.x-roi.x-roi.r,p.y-roi.y)<hit;
  if(!resize&&Math.hypot(p.x-roi.x,p.y-roi.y)>roi.r)return;
  drag={resize,dx:p.x-roi.x,dy:p.y-roi.y};live.setPointerCapture(event.pointerId);
});
live.addEventListener('pointermove',event=>{
  if(!active||!drag)return;const p=point(event);
  if(drag.resize)roi.r=Math.max(2,Math.min(Math.hypot(p.x-roi.x,p.y-roi.y),frame.width/2,frame.height/2));else{roi.x=p.x-drag.dx;roi.y=p.y-drag.dy;}
  roi.x=Math.max(roi.r,Math.min(frame.width-roi.r,roi.x));roi.y=Math.max(roi.r,Math.min(frame.height-roi.r,roi.y));clearEffects();if(hasFrame)drawOriginal();
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])live.addEventListener(event,()=>{drag=null;});
$('fullscreen').onclick=async()=>{try{await output.requestFullscreen();}catch(error){$('message').textContent=`Fullscreen niet beschikbaar: ${error.message}`;}};
$('capture').onclick=()=>{
  if(!active||!hasFrame)return;
  // Render opnieuw naar de uitvoerbuffer, zonder een extra webcamframe of deeltjes te maken.
  renderer.render(0,settings());
  const shot=document.createElement('canvas');shot.width=3840;shot.height=1136;const out=shot.getContext('2d');
  out.fillStyle='#000';out.fillRect(0,0,shot.width,shot.height);
  const scale=Math.min(1920/video.videoWidth,1080/video.videoHeight),w=video.videoWidth*scale,h=video.videoHeight*scale;
  out.drawImage(video,(1920-w)/2,(1080-h)/2,w,h);out.drawImage(output,1920,0,1920,1080);
  out.fillStyle='#fff';out.font='24px monospace';out.fillText('Origineel',24,1110);out.fillText(`Test 06 | ${$('effect').value} | ${new Date().toISOString()}`,1944,1110);
  shot.toBlob(blob=>{if(blob)download(blob,`test-06-${$('effect').value}-${Date.now()}.png`);},'image/png');
};
output.addEventListener('webglcontextlost',event=>{event.preventDefault();camera.stop();renderer=null;$('message').textContent='WebGL werd onderbroken. Start de camera opnieuw zodra het beeld hersteld is.';});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){clearEffects();lastRender=null;}});
window.addEventListener('pagehide',event=>{if(!event.persisted){renderer?.dispose();renderer=null;}});
controls();
