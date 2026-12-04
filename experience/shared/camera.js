// Eén cameravoorkeur voor alle tests; geen externe dependencies.
const preferenceKey = 'end-experience-camera-device';
const leaseKey='end-experience-camera-owner',owner=crypto.randomUUID();
export function createCamera({ video, onStart, onStop = () => {} }) {
  const button = document.getElementById('camera-toggle');
  const select = document.getElementById('camera');
  const status = document.getElementById('camera-status');
  const message = document.getElementById('message');
  let stream = null, busy = false, remembered = '';
  try { remembered = localStorage.getItem(preferenceKey) || ''; } catch {}
  function controls() {
    button.disabled = busy;
    button.textContent = stream ? 'Stop camera' : 'Start camera';
    select.disabled = busy || !select.options.length || !select.options[0].value;
    status.textContent = busy ? 'Camera laden…' : stream ? 'Camera actief' : 'Camera uit';
  }
  async function devices() {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    const list = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const current = stream?.getVideoTracks()[0]?.getSettings().deviceId || select.value || remembered;
    select.replaceChildren(...list.map((d, i) => new Option(d.label || `Camera ${i + 1}`, d.deviceId)));
    if (list.some(d => d.deviceId === current)) select.value = current;
    controls();
  }
  function stop(reason = 'camera_stop') {
    const previous = stream;
    try{if(JSON.parse(localStorage.getItem(leaseKey)||'null')?.owner===owner)localStorage.removeItem(leaseKey);}catch{}
    // De test ontvangt het oude streamobject nog voor het registreren van een stopmarker.
    if (previous) onStop(reason);
    stream = null;
    previous?.getTracks().forEach(track => track.stop());
    video.srcObject = null;
    controls();
  }
  async function start(deviceId = select.value || remembered) {
    if (busy) return;
    busy = true; stop('camera_change'); controls(); message.textContent = '';
    try{localStorage.setItem(leaseKey,JSON.stringify({owner,time:Date.now()}));}catch{}
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Gebruik localhost via een lokale server voor cameratoegang.');
      const constraints = { audio: false, video: { width: { ideal: 1920 }, height: { ideal: 1080 }, ...(deviceId ? { deviceId: { exact: deviceId } } : {}) } };
      try { stream = await navigator.mediaDevices.getUserMedia(constraints); }
      catch (error) {
        if (!deviceId || !['NotFoundError', 'OverconstrainedError'].includes(error.name)) throw error;
        delete constraints.video.deviceId;
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      }
      try{const lease=JSON.parse(localStorage.getItem(leaseKey)||'null');if(lease&&lease.owner!==owner)throw Error('Camera is gestart in de andere versie.');}catch(e){if(e.message==='Camera is gestart in de andere versie.')throw e;}
      video.srcObject = stream; await video.play();
      const activeStream = stream, track = stream.getVideoTracks()[0];
      remembered = track.getSettings().deviceId || deviceId || '';
      try { localStorage.setItem(preferenceKey, remembered); } catch {}
      track.addEventListener('ended', () => {
        if (stream !== activeStream) return;
        stop('camera_disconnected'); message.textContent = 'Camera werd losgekoppeld.';
      }, { once: true });
      await onStart(stream);
      await devices().catch(() => {});
    } catch (error) { stop('camera_error'); message.textContent = `Camera niet beschikbaar: ${error.message}`; }
    finally { busy = false; controls(); }
  }
  button.onclick = () => stream ? stop() : start();
  select.onchange = () => {
    remembered = select.value;
    try { localStorage.setItem(preferenceKey, remembered); } catch {}
    if (stream) return start(remembered);
  };
  navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (!busy) devices().catch(() => {}); });
  window.addEventListener('pagehide', () => stop());
  window.addEventListener('storage',e=>{if(e.key!==leaseKey||!e.newValue)return;try{if(JSON.parse(e.newValue).owner!==owner&&stream){stop('other_version');message.textContent='Camera actief in de andere versie; kalibratie behouden.';}}catch{}});
  controls(); devices().catch(() => {});
  return { start, stop, async selectDevice(id){remembered=id||'';try{localStorage.setItem(preferenceKey,remembered);}catch{}await devices();if([...select.options].some(o=>o.value===remembered))select.value=remembered;}, get stream() { return stream; } };
}
