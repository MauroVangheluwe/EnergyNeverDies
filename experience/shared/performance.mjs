// Vluchtige softwarediagnostiek. Geen opslag, automatische presetwijzigingen of GPU-claims.
export function createPerformanceMonitor(getSettings){
  const panel=document.createElement('details');panel.className='test-disclosure';
  const title=document.createElement('summary');title.textContent='Technische details · live performance';
  const output=document.createElement('pre');output.style.cssText='white-space:pre-wrap;font-size:.85rem';
  panel.append(title,output);document.querySelector('.transport')?.after(panel);
  const frames=[],cpu=[];let previous=null,lastUI=0,hidden=0,longTasks=0;
  let observer;
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    observer=new PerformanceObserver(list=>{longTasks+=list.getEntries().length;});observer.observe({type:'longtask'});
  }
  const peers=new Map(),id=crypto.randomUUID();
  const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('end-render-performance'):null;
  if(channel)channel.onmessage=({data})=>{if(data?.id!==id&&data?.kind==='renderer')peers.set(data.id,{at:performance.now(),visible:data.visible,path:data.path});};
  const heartbeat=setInterval(()=>channel?.postMessage({kind:'renderer',id,path:location.pathname,visible:!document.hidden}),2000);
  document.addEventListener('visibilitychange',()=>{previous=null;if(document.hidden)hidden++;});
  const p95=values=>values.length?[...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]:0;
  function frame(now,cpuMs){
    if(document.hidden){previous=null;return;}
    if(previous!==null){frames.push(now-previous);if(frames.length>180)frames.shift();}
    previous=now;cpu.push(cpuMs);if(cpu.length>180)cpu.shift();
    if(!panel.open||now-lastUI<1000)return;lastUI=now;
    for(const [key,p] of peers)if(now-p.at>6000)peers.delete(key);
    const s=getSettings(),mean=frames.reduce((a,b)=>a+b,0)/frames.length;
    const others=[...peers.values()].filter(p=>p.visible);
    output.textContent=`${s.version} · ${location.origin}\nPreset: ${s.name}\nResolutie: ${s.width} × ${s.height} · ${s.quality} · ${s.layers} actieve lagen\nDoel: ${s.fps||'schermfrequentie'} FPS · rendercadans: ${mean?(1000/mean).toFixed(1):'—'} FPS\nFrame-interval p95: ${p95(frames).toFixed(1)} ms\nCPU-werk p95: ${p95(cpu).toFixed(1)} ms (geen GPU-tijd)\nLange hoofdtaken >50 ms sinds openen: ${longTasks}\nVerborgen-tabmomenten: ${hidden}\nAndere zichtbare experiencepagina’s: ${others.length}${others.length?' · sluit ongebruikte experiences':''}\nCamera gerapporteerd: ${s.cameraCaptureFPS?.toFixed(1)??'—'} FPS · gedecodeerd: ${s.cameraDecodedFPS?.toFixed(1)??'—'} FPS\nCamerapreview (alleen zichtbaar): ${s.cameraPreviewHz?.toFixed(1)??'—'} FPS · analyse: ${s.cameraHz?.toFixed(1)??'—'} Hz\nVergelijk lokaal en online met dezelfde preset, resolutie, FPS en camera.\nDit zijn softwaremetingen; geen fysieke projectie- of GPU-benchmark.`;
  }
  window.addEventListener('pagehide',()=>{clearInterval(heartbeat);channel?.close();observer?.disconnect();},{once:true});
  return {frame};
}
