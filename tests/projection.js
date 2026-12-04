// Deel uitsluitend het bestaande beeld; geen tweede renderer, audio of camera.
const root = new URL('../', import.meta.url);
const bar = document.createElement('div');
bar.className = 'actions projection-controls';
bar.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin:.75rem 0';
const choice = document.createElement('select');
choice.setAttribute('aria-label', 'Beeld voor projectievenster');
const open = document.createElement('button');
open.textContent = 'Open projectievenster';
const status = document.createElement('span');
status.setAttribute('role', 'status');
status.style.fontSize = '.85rem';
bar.append(choice, open, status);
const anchor = document.querySelector('.transport, .suite-bar, main .actions');
if (anchor) anchor.after(bar);
else (document.querySelector('main') || document.body).prepend(bar);
let popup, stream, ownsStream = false;
let displayRequest;
const sources = [...document.querySelectorAll('canvas, video:not([id="video"])')];
const camera = document.querySelector('video#video');
if (camera) sources.push(camera);
sources.sort((a,b) => Number(/^(output|visual-output)$/.test(b.id)) - Number(/^(output|visual-output)$/.test(a.id)));
for (const [i, source] of sources.entries()) {
  choice.add(new Option(source.getAttribute('aria-label') || source.id || `Beeld ${i+1}`, String(i)));
}
if (navigator.mediaDevices?.getDisplayMedia) choice.add(new Option('Tabblad of scherm delen', 'screen'));
choice.hidden = choice.options.length < 2;
function disconnect() {
  if (ownsStream) stream?.getTracks().forEach(track => track.stop());
  stream = null; ownsStream = false;
}
async function connect() {
  disconnect();
  if (choice.value === 'screen') {
    stream = await displayRequest;
    ownsStream = true;
  } else {
  const source = sources[Number(choice.value)];
  if (!source) throw Error('Open eerst een test of experience om een beeld te projecteren.');
  if (source instanceof HTMLCanvasElement) {
    stream = source.captureStream(30); ownsStream = true;
  } else {
    stream = source.srcObject;
    if (!stream) throw Error('Start eerst de camera bij het experiment.');
  }
  }
  popup.document.querySelector('video').srcObject = stream;
  popup.document.querySelector('video').play().catch(() => {});
  status.textContent = 'Livebeeld geopend · bediening blijft hier. Houd dit tabblad zichtbaar om throttling te beperken.';
}
open.onclick = () => {
  if (!choice.options.length) {status.textContent = 'Open eerst een test of experience om een beeld te projecteren.'; return;}
  popup = window.open(new URL('tests/projection.html', root), 'energy-projection', 'popup,width=1280,height=720');
  if (!popup) {status.textContent = 'Sta pop-ups toe voor deze website.'; return;}
  if (choice.value === 'screen') {
    displayRequest = navigator.mediaDevices.getDisplayMedia({video:true,audio:false});
    displayRequest.catch(e => {status.textContent=e.message;});
  }
  const ready = async () => {
    try { await connect(); } catch (e) { status.textContent = e.message; }
  };
  popup.addEventListener('load', ready, {once:true});
  popup.focus();
};
choice.onchange = () => {status.textContent='Klik Open projectievenster om deze bron te tonen.';};
window.addEventListener('pagehide', () => {disconnect(); if (popup && !popup.closed) popup.close();});
setInterval(() => {if (stream && popup?.closed) {disconnect();status.textContent='Projectievenster gesloten.';}}, 1500);
