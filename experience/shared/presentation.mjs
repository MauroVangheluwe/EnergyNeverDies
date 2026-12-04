// Fullscreen op de pagina, niet alleen op de canvas: de videobron blijft composited.
export function setupPresentation({stage,video,button,onRelease=()=>{},onError=()=>{},doc=document}){
 const body=doc.body;let nativeRequested=false;
 const resumeVideo=()=>{if(video?.srcObject&&video.paused)Promise.resolve(video.play()).catch(e=>onError('Camerabeeld kon niet hervatten: '+e.message));};
 const enter=async()=>{body.classList.add('presenting');onRelease();stage.tabIndex=-1;stage.focus({preventScroll:true});if(video)video.hidden=false;resumeVideo();
  try{if(!doc.documentElement.requestFullscreen)throw Error('Fullscreen API ontbreekt');nativeRequested=true;await doc.documentElement.requestFullscreen();if(doc.fullscreenElement!==doc.documentElement)nativeRequested=false;}catch{nativeRequested=false;}
  // Bij weigering blijft dezelfde schermvullende browserpresentatie actief.
  resumeVideo();
 };
 const leave=()=>{body.classList.remove('presenting');nativeRequested=false;onRelease();resumeVideo();};
 const exit=async()=>{if(doc.fullscreenElement){try{await doc.exitFullscreen();}catch(e){onError(e.message);}}leave();};
 const change=()=>{if(doc.fullscreenElement===doc.documentElement){body.classList.add('presenting');resumeVideo();}else if(nativeRequested)leave();};
 const key=e=>{if(e.code==='Escape'&&body.classList.contains('presenting')){onRelease();if(doc.fullscreenElement)exit();else leave();}};
 button.onclick=enter;doc.addEventListener('fullscreenchange',change);doc.addEventListener('keydown',key);
 return {enter,exit,dispose(){doc.removeEventListener('fullscreenchange',change);doc.removeEventListener('keydown',key);}};
}
