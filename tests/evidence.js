import {moveEvidence,dropPlacement} from './evidence-order.mjs';
// Zelfde IndexedDB-records en Blob-bestanden; volgorde is de volgorde van items.
export async function initEvidence(testId) {
  const results=document.querySelector('.test-results');let section=results.querySelector('.evidence');
  if(!section){section=document.createElement('div');section.className='evidence';results.append(section);}
  const originals=[...section.querySelectorAll('figure')].map((figure,index)=>({id:`original-${index}`,src:figure.querySelector('a').getAttribute('href'),type:'image/png',name:figure.querySelector('img').alt,caption:figure.querySelector('figcaption')?.textContent||''}));
  const tools=document.createElement('div');tools.className='evidence-tools';const label=document.createElement('label');label.textContent='Bewijsmateriaal toevoegen';
  const input=document.createElement('input');input.type='file';input.multiple=true;input.disabled=true;label.append(input);tools.append(label);
  const feedback=document.createElement('p');feedback.className='small muted';feedback.setAttribute('role','status');
  const gallery=document.createElement('div');gallery.className='notes evidence-gallery';
  const marker=document.createElement('div');marker.className='evidence-drop-marker';marker.hidden=true;marker.setAttribute('aria-hidden','true');
  section.replaceChildren(Object.assign(document.createElement('h3'),{textContent:originals.length?'Visuele vergelijking':'Bewijsmateriaal'}),tools,feedback,gallery,marker);
  let items=originals,db,ready=false,queue=Promise.resolve(),drag=null;const views=new Map();
  function write(next){return new Promise((resolve,reject)=>{const tx=db.transaction('tests','readwrite');tx.objectStore('tests').put({id:testId,items:next});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
  function change(transform,render=true,message='Lokaal opgeslagen in deze browser.') {
    const task=queue.then(async()=>{const next=transform(items);await write(next);items=next;if(render)reconcile();feedback.textContent=message;return true;}).catch(()=>{feedback.textContent='Opslaan mislukt. Controleer beschikbare browseropslag.';return false;});
    queue=task.then(()=>{});return task;
  }
  function release(view){for(const video of view.figure.querySelectorAll('video'))video.pause();if(view.url)URL.revokeObjectURL(view.url);view.figure.remove();}
  function insertPreservingMedia(node,before){
    if(node.parentNode===gallery&&typeof gallery.moveBefore==='function'){gallery.moveBefore(node,before);return;}
    const videos=[...node.querySelectorAll('video')].map(video=>({video,paused:video.paused,time:video.currentTime,rate:video.playbackRate}));
    gallery.insertBefore(node,before);
    for(const state of videos){state.video.playbackRate=state.rate;if(Math.abs(state.video.currentTime-state.time)>.05)state.video.currentTime=state.time;if(!state.paused)state.video.play()?.catch(()=>{});}
  }
  function createView(item){
    const url=item.blob?URL.createObjectURL(item.blob):null,src=url||item.src,type=item.type||item.blob?.type||'';
    const figure=document.createElement('figure');figure.dataset.evidenceId=item.id;
    let image=null;
    if(type.startsWith('video/')){const video=document.createElement('video');video.src=src;video.controls=true;video.preload='metadata';video.draggable=false;figure.append(video);}
    else if(type.startsWith('image/')){const link=document.createElement('a');link.href=src;link.target='_blank';link.rel='noopener';link.draggable=false;link.setAttribute('aria-label','Bekijk afbeelding op volledige grootte');image=document.createElement('img');image.src=src;image.alt=item.caption||item.name;image.draggable=false;link.append(image);figure.append(link);}
    else{const link=document.createElement('a');link.href=src;link.download=item.name;link.textContent=item.name;link.className='evidence-file';link.draggable=false;figure.append(link);}
    const caption=document.createElement('input');caption.type='text';caption.placeholder='Bijschrift (optioneel)';caption.value=item.caption||'';caption.setAttribute('aria-label',`Bijschrift bij ${item.name}`);
    caption.addEventListener('input',()=>{const text=caption.value;change(list=>list.map(current=>current.id===item.id?{...current,caption:text}:current),false);if(image)image.alt=text||item.name;});
    const remove=document.createElement('button');remove.type='button';remove.textContent='Verwijderen';remove.className='subtle';remove.onclick=()=>change(list=>list.filter(current=>current.id!==item.id));
    const handle=document.createElement('button');handle.type='button';handle.textContent='⠿';handle.className='evidence-drag-handle';handle.title='Sleep om te verplaatsen; pijltoetsen verplaatsen één plaats';handle.setAttribute('aria-label',`Verplaats ${item.name}`);
    handle.addEventListener('pointerdown',event=>{if(!ready||(event.button!==undefined&&event.button!==0))return;drag={id:item.id,x:event.clientX,y:event.clientY,moved:false,target:null,handle,figure,pointerId:event.pointerId};handle.setPointerCapture(event.pointerId);});
    handle.addEventListener('pointermove',event=>{
      if(!drag||drag.handle!==handle)return;
      if(!drag.moved&&Math.hypot(event.clientX-drag.x,event.clientY-drag.y)<6)return;
      event.preventDefault();drag.moved=true;figure.classList.add('evidence-dragging');handle.setAttribute('aria-grabbed','true');
      const bounds=gallery.getBoundingClientRect();
      if(event.clientX<bounds.left-16||event.clientX>bounds.left+bounds.width+16||event.clientY<bounds.top-16||event.clientY>bounds.top+bounds.height+16){drag.target=null;marker.hidden=true;return;}
      drag.target=dropPlacement([...views].filter(([id])=>id!==item.id).map(([id,view])=>({id,rect:view.figure.getBoundingClientRect()})),event.clientX,event.clientY);
      if(!drag.target){marker.hidden=true;return;}
      const {rect,axis,after}=drag.target;marker.hidden=false;
      Object.assign(marker.style,axis==='vertical'?{left:`${rect.left}px`,top:`${rect.top+(after?rect.height:0)}px`,width:`${rect.width}px`,height:'3px'}:{left:`${rect.left+(after?rect.width:0)}px`,top:`${rect.top}px`,width:'3px',height:`${rect.height}px`});
      if(event.clientY<40)window.scrollBy?.(0,-12);else if(event.clientY>window.innerHeight-40)window.scrollBy?.(0,12);
    });
    async function finish(cancelled=false){
      if(!drag||drag.handle!==handle)return;const state=drag;drag=null;marker.hidden=true;figure.classList.remove('evidence-dragging');handle.setAttribute('aria-grabbed','false');
      if(handle.hasPointerCapture?.(state.pointerId))handle.releasePointerCapture(state.pointerId);
      if(!cancelled&&state.moved&&state.target){await change(list=>moveEvidence(list,state.id,state.target.id,state.target.after),true,'Volgorde lokaal opgeslagen.');handle.focus({preventScroll:true});}
    }
    handle.addEventListener('pointerup',()=>finish());handle.addEventListener('pointercancel',()=>finish(true));handle.addEventListener('lostpointercapture',()=>finish(true));
    handle.addEventListener('keydown',async event=>{
      if(!ready||!['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key))return;event.preventDefault();
      const direction=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1,index=items.findIndex(current=>current.id===item.id),target=items[index+direction];
      if(target){await change(list=>moveEvidence(list,item.id,target.id,direction>0),true,'Volgorde lokaal opgeslagen.');handle.focus({preventScroll:true});}
    });
    const controls=document.createElement('figcaption');controls.append(caption,remove,handle);figure.append(controls);
    return {figure,caption,remove,handle,image,url,blob:item.blob,src:item.src,type:item.type};
  }
  function reconcile(){
    const ids=new Set(items.map(item=>item.id));
    for(const [id,view] of views)if(!ids.has(id)){release(view);views.delete(id);}
    items.forEach((item,index)=>{
      let view=views.get(item.id);
      if(view&&(view.blob!==item.blob||view.src!==item.src||view.type!==item.type)){release(view);views.delete(item.id);view=null;}
      if(!view){view=createView(item);views.set(item.id,view);}
      if(document.activeElement!==view.caption)view.caption.value=item.caption||'';
      if(view.image)view.image.alt=item.caption||item.name;
      view.caption.disabled=view.remove.disabled=view.handle.disabled=!ready;
      if(gallery.children[index]!==view.figure)insertPreservingMedia(view.figure,gallery.children[index]||null);
    });
  }
  reconcile();
  try{
    db=await new Promise((resolve,reject)=>{const request=indexedDB.open('end-test-evidence',1);request.onupgradeneeded=()=>request.result.createObjectStore('tests',{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);request.onblocked=()=>reject(new Error('Opslag geblokkeerd'));});
    const stored=await new Promise((resolve,reject)=>{const request=db.transaction('tests','readonly').objectStore('tests').get(testId);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
    if(stored)items=stored.items;ready=true;reconcile();input.disabled=false;
    input.onchange=async()=>{
      const files=[...input.files];if(!files.length)return;input.disabled=true;
      try { await addFiles(files); } catch { feedback.textContent='Opslaan mislukt. Bewaar ook je originele bestanden.'; }
      input.value='';input.disabled=false;
    };
  }catch{feedback.textContent='Lokale bestandsopslag is niet beschikbaar. Bestaand bewijs blijft zichtbaar.';}
  async function addFiles(files) {
    if (!ready) throw new Error('Lokale bewijsmateriaalopslag is niet beschikbaar.');
    const ok = await change(list=>[...list,...files.map(file=>({id:crypto.randomUUID(),blob:file,name:file.name,type:file.type||'application/octet-stream',size:file.size,lastModified:file.lastModified,caption:''}))]);
    if (!ok) throw new Error('Bewijsmateriaal kon niet worden opgeslagen.');
  }
  window.addEventListener('pagehide',()=>{for(const view of views.values())if(view.url)URL.revokeObjectURL(view.url);});
  return {addFiles};
}
