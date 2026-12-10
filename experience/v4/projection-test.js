// Projectietest: rendert de scène één keer en kopieert ze per projector (zoals de V4-output).
import { loadLayout, saveLayout, outputPlan, outputCount, MODES } from './output-layout.mjs';
import { Pair, isPair } from './pair.mjs';

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
let layout = loadLayout(), selected = 0, hud = true, screens = null;

// ---------- Setup: schermen ----------
$('detect').onclick = async () => {
  if (!('getScreenDetails' in window)) { $('screensState').textContent = 'Deze browser kan geen schermen zoeken. Gebruik Google Chrome.'; return; }
  try {
    screens = await window.getScreenDetails();
    renderScreens(); screens.addEventListener('screenschange', renderScreens);
  } catch (e) { $('screensState').textContent = 'Geen toestemming gekregen. Klik opnieuw en kies Toestaan.'; }
};
function renderScreens() {
  $('screens').innerHTML = screens.screens.map(s => `<li>${s.isInternal ? 'Laptopscherm' : 'Projector / extern scherm'} · ${s.width} × ${s.height}${s.label ? ` · ${s.label}` : ''}</li>`).join('');
  const ext = screens.screens.filter(s => !s.isInternal).length;
  $('screensState').textContent = ext ? `${ext} projector(en) gevonden` : 'Geen projector gevonden · controleer de kabels';
}
$('openSpan').onclick = () => {
  const ext = screens?.screens.filter(s => !s.isInternal).sort((a, b) => a.left - b.left) ?? [];
  if (!ext.length) { $('message').textContent = 'Klik eerst op Zoek projectoren.'; return; }
  // Chrome laat één venster niet over twee schermen lopen: venster A op projector 1, B volgt na een klik.
  const a = ext[0], pairMode = ext.length >= 2;
  const w = window.open(`${location.pathname}?output=1${pairMode ? '&pair=1' : ''}`, 'env4-projection',
    `popup,left=${a.left},top=${a.top},width=${a.width},height=${a.height}`);
  $('message').textContent = !w ? 'Chrome blokkeerde het venster. Klik rechts in de adresbalk op het pop-up-icoon en kies Altijd toestaan.'
    : pairMode ? 'Klik nu één keer op het testbeeld van projector A, daarna één keer op projector B.' : 'Testbeeld geopend. Klik erop en druk F voor volledig scherm.';
};
$('openHere').onclick = () => { window.open(`${location.pathname}?output=1`, 'env4-projection-local', 'popup,width=1280,height=360'); };

// Knoppen voor modus en richting; het testbeeld volgt via de gedeelde opslag.
function syncButtons() {
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('chosen', b.dataset.mode === layout.mode));
  document.querySelectorAll('[data-flip]').forEach(b => b.classList.toggle('chosen', !!layout.outputs[+b.dataset.out][b.dataset.flip]));
}
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { layout.mode = b.dataset.mode; saveLayout(layout); syncButtons(); });
document.querySelectorAll('[data-flip]').forEach(b => b.onclick = () => { const o = layout.outputs[+b.dataset.out]; o[b.dataset.flip] = !o[b.dataset.flip]; saveLayout(layout); syncButtons(); });
syncButtons();
addEventListener('storage', e => { if (e.key === 'env4-output-layout') { layout = loadLayout(); syncButtons(); } });

// ---------- Outputmodus ----------
const canvas = $('stage'), ctx = canvas.getContext('2d', { alpha: false });
const scene = document.createElement('canvas'), sctx = scene.getContext('2d', { alpha: false });
addEventListener('storage', e => { if (e.key === 'env4-output-layout') layout = loadLayout(); });
if (params.has('output')) {
  document.body.classList.add('output');
  addEventListener('resize', resize); resize(); requestAnimationFrame(frame);
}
function resize() { const w = Math.round(canvas.clientWidth * devicePixelRatio), h = Math.round(canvas.clientHeight * devicePixelRatio); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } }
const pair = params.has('output') && isPair() ? new Pair(canvas) : null;
if (pair) {
  const go = document.createElement('div'); go.id = 'pairGo';
  go.innerHTML = '<div>Projector A · klik hier<small>Zet dit beeld op volledig scherm en opent projector B. Klik daarna ook één keer op projector B.</small></div>';
  document.body.append(go);
  go.onclick = async () => { await pair.start(); go.style.display = 'none'; };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) go.style.display = 'grid'; });
  addEventListener('pagehide', () => pair.close());
}

addEventListener('keydown', e => {
  if (!document.body.classList.contains('output')) return;
  const k = e.key.toLowerCase();
  if (['1', '2', '3'].includes(k)) layout.mode = MODES[+k - 1];
  else if (k === 'a') selected = 0; else if (k === 'b') selected = 1;
  else if (k === 'h') layout.outputs[selected].flipH ^= true;
  else if (k === 'v') layout.outputs[selected].flipV ^= true;
  else if (k === 'r') layout.outputs[selected].rot180 ^= true;
  else if (k === 'd') hud = !hud;
  else if (k === 'f') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
  else if (k === 'escape' && !document.fullscreenElement) window.close();
  else return;
  layout.outputs.forEach(o => { o.flipH = !!o.flipH; o.flipV = !!o.flipV; o.rot180 = !!o.rot180; });
  saveLayout(layout);
});

let frames = 0, fps = 0, lastFps = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  if (pair) { canvas.style.width = layout.mode === 'continuous' ? '200vw' : '100vw'; }
  resize();
  frames++; if (now - lastFps > 1000) { fps = frames * 1000 / (now - lastFps); frames = 0; lastFps = now; }
  const n = outputCount(canvas.width, canvas.height), perW = canvas.width / n;
  const wide = layout.mode === 'continuous' && n === 2;
  const sw = Math.round(perW * (wide ? 2 : 1)), sh = canvas.height;
  if (scene.width !== sw || scene.height !== sh) { scene.width = sw; scene.height = sh; }
  drawScene(sctx, sw, sh, now, wide);                       // één keer renderen
  for (const p of outputPlan(layout, canvas.width, canvas.height)) {   // per projector kopiëren
    ctx.save();
    ctx.translate(p.dest.x + (p.flipH ? p.dest.w : 0), p.flipV ? p.dest.h : 0);
    ctx.scale(p.flipH ? -1 : 1, p.flipV ? -1 : 1);
    ctx.drawImage(scene, p.src.x * sw, 0, p.src.w * sw, sh, 0, 0, p.dest.w, p.dest.h);
    ctx.restore();
    // Outputlabel (niet gespiegeld) zodat je weet welke projector welke is.
    ctx.fillStyle = p.index === selected ? '#FF4A1C' : '#FFD52B'; ctx.font = `600 ${Math.round(sh / 18)}px Archivo, sans-serif`;
    // Bij twee vensters wordt dit beeld gekopieerd naar B; daar zou 'Projector A' verkeerd zijn, dus dan geen label.
    if (!(pair && n === 1)) { ctx.textAlign = 'center'; ctx.fillText(`Projector ${'AB'[p.index]}`, p.dest.x + p.dest.w / 2, sh * 0.62); }
  }
  pair?.copy(layout); // kopie naar projector B
  if (hud) {
    const s = layout.outputs[selected];
    const names = { identical: 'Hetzelfde beeld', mirrored: 'Gespiegeld', continuous: 'Eén breed beeld' };
    const expect = params.get('expect'), short = expect && innerWidth < +expect.split('x')[0] * 0.9;
    $('hud').textContent = `${names[layout.mode]} · ${pair ? (pair.open_ ? 'projector A + B' : 'alleen projector A') : n === 2 ? 'twee projectoren' : 'één scherm'} · ${fps.toFixed(0)} beelden/s` + (short ? `\nLET OP: venster is maar ${innerWidth} px breed (verwacht ${expect.split('x')[0]}): zet 'aparte Spaces' uit.` : '') + `\nD = deze info verbergen · Esc = sluiten`;
  }
  $('hud').style.visibility = hud ? 'visible' : 'hidden';
}

function drawScene(c, w, h, now, wide) {
  c.fillStyle = '#05070c'; c.fillRect(0, 0, w, h);
  const step = h / 9; c.strokeStyle = '#1b2333'; c.lineWidth = Math.max(1, h / 1080);
  for (let x = 0; x <= w; x += step) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  for (let y = 0; y <= h; y += step) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  // Rand en cirkel: controle op bijsnijden en beeldverhouding.
  c.strokeStyle = '#FF4A1C'; c.lineWidth = h / 180; c.strokeRect(c.lineWidth / 2, c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth);
  const parts = wide ? 2 : 1;
  for (let i = 0; i < parts; i++) {
    const cx = (i + 0.5) * w / parts; c.strokeStyle = '#1345CF'; c.lineWidth = h / 300;
    c.beginPath(); c.arc(cx, h / 2, h * 0.4, 0, Math.PI * 2); c.stroke();
  }
  // Oriëntatie: tekst wordt mee gespiegeld, dus je ziet meteen of een output omgekeerd staat.
  c.fillStyle = '#e9ecf2'; c.font = `600 ${Math.round(h / 16)}px Archivo, sans-serif`; c.textAlign = 'center';
  c.fillText('↑ BOVEN', w / 2, h * 0.11);
  c.textAlign = 'left'; c.fillText('← LINKS', w * 0.03, h / 2);
  c.textAlign = 'right'; c.fillText('RECHTS →', w * 0.97, h / 2);
  // Kleurbalken uit het palet + grijswaarden (zichtbaarheid op doek).
  const bars = ['#1345CF', '#FF4A1C', '#FFD52B', '#FFFFFF', '#808080', '#404040', '#202020', '#101010'];
  const bw = Math.min(w, h * 1.6) / bars.length, bx = (w - bw * bars.length) / 2;
  bars.forEach((col, i) => { c.fillStyle = col; c.fillRect(bx + i * bw, h * 0.74, bw, h * 0.1); });
  // Bewegende lijn: synchronisatie en scheurtjes tussen beide outputs zichtbaar maken.
  const x = (now / 4000 % 1) * w; c.fillStyle = '#FFD52B'; c.fillRect(x - h / 200, 0, h / 100, h);
  c.fillStyle = '#8b93a5'; c.font = `${Math.round(h / 40)}px 'IBM Plex Mono', monospace`; c.textAlign = 'center';
  c.fillText(`${wide ? 'Continuous: één brede scène' : 'Eén scène, gekopieerd per projector'} · ${Math.floor(now / 1000)} s`, w / 2, h * 0.92);
}
