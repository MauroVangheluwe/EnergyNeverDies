import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
import { filterPlan, buildGeometryMask, applyFilters, processingFPS } from './filters.mjs';
initTestPage();
const $=id=>document.getElementById(id),video=$('video'),live=$('live'),output=$('output');
const liveCtx=live.getContext('2d'),outCtx=output.getContext('2d');
const frame=document.createElement('canvas'),frameCtx=frame.getContext('2d',{willReadFrequently:true});
const filtered=document.createElement('canvas'),filteredCtx=filtered.getContext('2d');
let active=false,raf=0,lastVideoTime=-1,lastProcess=-Infinity,lastFPS=-Infinity;
let source=null,reference=null,target=null,geometry=null,hasFrame=false,frameTimes=[];
let roi={x:480,y:270,r:162},core={x:480,y:270,r:32.4},drag=null;
function options(){return {method:$('method').value,threshold:Number($('threshold').value),strength:Number($('strength').value),removeCore:$('remove-core').checked,softEdge:$('soft-edge').checked,
  colorTolerance:Number($('color-tolerance').value),difference:Number($('difference').value),
  combined:{mask:$('combine-mask').checked,brightness:$('combine-brightness').checked,color:$('combine-color').checked,background:$('combine-background').checked}};}
function resetCircles(){roi={x:frame.width/2,y:frame.height/2,r:Math.min(frame.width,frame.height)*.4};core={x:roi.x,y:roi.y,r:roi.r*.2};geometry=null;}
function blackOutput(){outCtx.fillStyle='#000';outCtx.fillRect(0,0,output.width,output.height);}
function drawContain(context,image,x,y,width,height){const scale=Math.min(width/image.width,height/image.height),w=image.width*scale,h=image.height*scale;context.drawImage(image,x+(width-w)/2,y+(height-h)/2,w,h);}
function updateControls(){
  const current=options(),plan=filterPlan(current);
  $('threshold').disabled=!plan.brightness;$('color-tolerance').disabled=!plan.color;$('difference').disabled=!plan.background;
  $('combined-options').disabled=current.method!=='combined';
  $('reference-capture').hidden=!plan.background;$('reference-capture').disabled=!active||!hasFrame;
  $('reference-status').hidden=!plan.background;
  $('reference-status').textContent=(reference?'Referentie vastgelegd. ':'Leg eerst een referentiebeeld vast. ')+ 'Bewegende handen en veranderende reflecties verdwijnen hiermee niet noodzakelijk.';
  $('capture').disabled=!active||!hasFrame;
  $('fullscreen').disabled=!active||!hasFrame||typeof output.requestFullscreen!=='function';
  $('filtered-title').textContent=$('compare-original').checked?'Origineel · vergelijking':'Gefilterd';
  output.setAttribute('aria-label',$('compare-original').checked?'Origineel camerabeeld ter vergelijking':'Gefilterd camerabeeld op zwarte achtergrond');
  $('threshold-value').textContent=current.threshold;$('strength-value').textContent=`${Math.round(current.strength*100)}%`;$('difference-value').textContent=current.difference;
}
const camera=createCamera({video,
  onStart(){
    frame.width=Math.min(960,video.videoWidth);frame.height=Math.round(frame.width*video.videoHeight/video.videoWidth);
    live.width=filtered.width=frame.width;live.height=filtered.height=frame.height;
    $('live-preview').style.aspectRatio=`${frame.width}/${frame.height}`;
    source=null;reference=null;target=new Uint8ClampedArray(frame.width*frame.height*4);hasFrame=false;frameTimes=[];lastFPS=-Infinity;
    lastVideoTime=-1;lastProcess=-Infinity;resetCircles();active=true;live.hidden=false;$('placeholder').hidden=true;$('fps').textContent='FPS —';
    blackOutput();updateControls();raf=requestAnimationFrame(tick);
  },
  onStop(){
    active=false;cancelAnimationFrame(raf);source=null;reference=null;target=null;geometry=null;drag=null;hasFrame=false;frameTimes=[];
    live.hidden=true;$('placeholder').hidden=false;$('fps').textContent='FPS —';blackOutput();updateControls();
  }
});
function drawOriginal(){
  liveCtx.drawImage(frame,0,0);
  liveCtx.strokeStyle='#FF4A1C';liveCtx.lineWidth=2;liveCtx.beginPath();liveCtx.arc(roi.x,roi.y,roi.r,0,Math.PI*2);liveCtx.stroke();liveCtx.fillStyle='#FF4A1C';liveCtx.fillRect(roi.x+roi.r-5,roi.y-5,10,10);
  liveCtx.strokeStyle='#fff';liveCtx.lineWidth=1.5;liveCtx.setLineDash($('remove-core').checked?[]:[4,4]);liveCtx.beginPath();liveCtx.arc(core.x,core.y,core.r,0,Math.PI*2);liveCtx.stroke();liveCtx.setLineDash([]);liveCtx.fillStyle='#fff';liveCtx.fillRect(core.x+core.r-5,core.y-5,10,10);
}
function drawOutput(){blackOutput();if(hasFrame)drawContain(outCtx,$('compare-original').checked?frame:filtered,0,0,output.width,output.height);}
function processCurrent(){
  if(!active||!source)return;
  const current=options();
  if(!geometry)geometry=buildGeometryMask(frame.width,frame.height,roi,core,current);
  applyFilters(source.data,frame.width,frame.height,current,geometry,reference,target);
  filteredCtx.putImageData(new ImageData(target,frame.width,frame.height),0,0);
  hasFrame=true;drawOriginal();drawOutput();updateControls();
}
function tick(now){
  if(!active)return;
  try{
    if(video.readyState>=2&&video.currentTime!==lastVideoTime&&now-lastProcess>=1000/30-1){
      frameCtx.drawImage(video,0,0,frame.width,frame.height);source=frameCtx.getImageData(0,0,frame.width,frame.height);
      processCurrent();lastVideoTime=video.currentTime;lastProcess=now;
      const finished=performance.now();frameTimes.push(finished);while(frameTimes.length&&frameTimes[0]<finished-1000)frameTimes.shift();
    }
    if(now-lastFPS>=250){
      const fps=now-lastProcess>1000&&Number.isFinite(lastProcess)?0:processingFPS(frameTimes);
      $('fps').textContent=fps===null?'FPS —':`${fps.toFixed(1).replace('.',',')} FPS`;lastFPS=now;
    }
  }catch(error){camera.stop();$('message').textContent=`Filter niet beschikbaar: ${error.message}`;return;}
  raf=requestAnimationFrame(tick);
}
function changed(){geometry=null;updateControls();processCurrent();}
$('method').onchange=changed;
for(const id of ['threshold','strength','color-tolerance','difference'])$(id).oninput=changed;
for(const id of ['remove-core','soft-edge','combine-mask','combine-brightness','combine-color','combine-background'])$(id).onchange=changed;
$('compare-original').onchange=()=>{updateControls();drawOutput();};
$('reference-capture').onclick=()=>{if(!active||!source)return;reference=new Uint8ClampedArray(source.data);updateControls();processCurrent();};
$('reset').onclick=()=>{
  $('method').value='masking';$('threshold').value='110';$('strength').value='1';$('remove-core').checked=true;$('soft-edge').checked=true;$('compare-original').checked=false;
  $('combine-mask').checked=true;$('combine-brightness').checked=true;$('combine-color').checked=true;$('combine-background').checked=false;$('color-tolerance').value='0.5';$('difference').value='25';
  reference=null;if(active)resetCircles();changed();
};
function point(event){const b=live.getBoundingClientRect();return {x:(event.clientX-b.left)*live.width/b.width,y:(event.clientY-b.top)*live.height/b.height};}
live.addEventListener('pointerdown',event=>{
  if(!active)return;const p=point(event),hit=14*live.width/live.getBoundingClientRect().width,near=(x,y)=>Math.hypot(p.x-x,p.y-y)<hit;
  let kind;
  if(near(core.x+core.r,core.y))kind='core-resize';else if(near(roi.x+roi.r,roi.y))kind='roi-resize';else if(Math.hypot(p.x-core.x,p.y-core.y)<=core.r)kind='core-move';else if(Math.hypot(p.x-roi.x,p.y-roi.y)<=roi.r)kind='roi-move';else return;
  const circle=kind.startsWith('core')?core:roi;drag={kind,dx:p.x-circle.x,dy:p.y-circle.y};live.setPointerCapture(event.pointerId);
});
live.addEventListener('pointermove',event=>{
  if(!active||!drag)return;const p=point(event),circle=drag.kind.startsWith('core')?core:roi;
  if(drag.kind.endsWith('resize'))circle.r=Math.max(2,Math.min(Math.hypot(p.x-circle.x,p.y-circle.y),frame.width/2,frame.height/2));else{circle.x=p.x-drag.dx;circle.y=p.y-drag.dy;}
  circle.x=Math.max(circle.r,Math.min(frame.width-circle.r,circle.x));circle.y=Math.max(circle.r,Math.min(frame.height-circle.r,circle.y));changed();
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])live.addEventListener(name,()=>{drag=null;});
$('fullscreen').onclick=async()=>{try{await output.requestFullscreen();}catch(error){$('message').textContent=`Fullscreen niet beschikbaar: ${error.message}`;}};
$('capture').onclick=()=>{
  if(!active||!hasFrame)return;
  const shot=document.createElement('canvas');shot.width=3840;shot.height=1136;const context=shot.getContext('2d');context.fillStyle='#000';context.fillRect(0,0,shot.width,shot.height);
  drawContain(context,frame,0,0,1920,1080);drawContain(context,filtered,1920,0,1920,1080);
  context.fillStyle='#fff';context.font='24px monospace';context.fillText('Origineel',24,1110);context.fillText(`Test 07 | ${$('method').value}${filterPlan(options()).background&&!reference?' | zonder referentie':''} | ${new Date().toISOString()}`,1944,1110);
  shot.toBlob(blob=>{if(blob)download(blob,`test-07-${$('method').value}-${Date.now()}.png`);},'image/png');
};
document.addEventListener('visibilitychange',()=>{if(document.hidden){frameTimes=[];lastFPS=-Infinity;$('fps').textContent='FPS —';}});
blackOutput();updateControls();
