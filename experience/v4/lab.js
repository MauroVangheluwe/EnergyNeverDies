// Energy Never Dies V4 — Detection Lab.
// Vergelijkt detectiemethodes op exact dezelfde camerabeelden. Analyse gebeurt in een worker;
// deze pagina doet alleen camera, ROI-uitsnede, weergave, markering en statistiek.
import { renderCameraControls, cameraInfo } from './camera-controls.mjs';

const $ = id => document.getElementById(id);
const METHODS = [
  { id: 'M0', letter: 'A', label: 'Huidige methode', desc: 'Zoals in V1–V3: vaste helderheidsdrempel', tunable: false },
  { id: 'M1', letter: 'B', label: 'Helderheid vergelijken', desc: 'Grens schuift mee met het licht', tunable: true, zOn: 3 },
  { id: 'M2', letter: 'C', label: 'Licht aan de rand', desc: 'Eén felle vlek tegen het glas', tunable: true, zOn: 3 },
  { id: 'M3', letter: 'D', label: 'Straal staat stil', desc: 'De straal blijft op één plek', tunable: true, zOn: 3 },
  { id: 'M4', letter: 'E', label: 'Kleur van het plasma', desc: 'Telt alleen plasmakleuren', tunable: true, zOn: 3 },
  { id: 'M5', letter: 'F', label: 'Combinatie', desc: 'Twee van B, C en D moeten akkoord zijn', tunable: true, zOn: 2.5 }
];
const STATE_LABEL = { idle: 'Niet aangeraakt', touch: 'Aangeraakt', uncertain: 'Twijfel', calibrating: 'Kalibreren…', none: 'Geen beeld' };
const HISTORY_S = 20;

const video = $('video'), preview = $('preview'), pctx = preview.getContext('2d');
const maskCanvas = $('mask'), mctx = maskCanvas.getContext('2d');
const worker = new Worker(new URL('./detection/worker.mjs', import.meta.url), { type: 'module' });

let stream = null, track = null, source = 'none', busy = false, lastSend = 0, timer = null;
let roi = { ex: 0, ey: 0, ...load('env4-lab-roi', { cx: 0.5, cy: 0.5, r: 0.2, excl: 0.19 }) };
let truth = false, truthSince = null, truthEvents = [], rows = [], perf = { worker: [], sent: [], preview: [] };
const cards = {}, stats = {}, history = {};

function load(key, fallback) { try { return { ...fallback, ...JSON.parse(localStorage.getItem(key)) }; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
function message(text) { $('message').textContent = text; }

// ---------- Methodes ----------
for (const m of METHODS) {
  const el = document.createElement('div'); el.className = 'method';
  el.innerHTML = `<span class="letter">${m.letter}</span>
  <div><div class="name">${m.label}</div><div class="desc">${m.desc}</div></div>
  <span class="state wait" data-k="state">—</span>
  <div class="numbers">Herkend <b data-k="tp">0 van 0</b> · vals alarm <b data-k="fp">0</b><br>Reactie <b data-k="lat">—</b> · juist <b data-k="acc">—</b></div>
  <canvas width="400" height="70" aria-label="Verloop ${m.letter}"></canvas>`;
  $('methods').append(el);
  cards[m.id] = { el, canvas: el.querySelector('canvas'), q: k => el.querySelector(`[data-k=${k}]`) };
  if (m.tunable) {
    const label = document.createElement('label'); label.innerHTML = `${m.letter} <input type="number" step="0.1" min="0.5" max="20" value="${m.zOn}">`;
    const input = label.querySelector('input');
    input.addEventListener('change', () => worker.postMessage({ type: 'params', id: m.id, params: { zOn: +input.value, zOff: +input.value / 2 } }));
    $('sensitivity').append(label);
  }
  history[m.id] = [];
  resetStats(m.id);
}
function resetStats(id) { stats[id] = { onsets: [], offsets: [], tp: 0, fn: 0, fp: 0, latOn: [], latOff: [], frames: 0, correct: 0, touched: false }; }

// ---------- Camera ----------
async function listCameras() {
  const devices = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const current = $('camera').value || localStorage.getItem('env4-lab-camera');
  $('camera').textContent = '';
  devices.forEach((d, i) => $('camera').add(new Option(d.label || `Camera ${i + 1}`, d.deviceId)));
  if (current && devices.some(d => d.deviceId === current)) $('camera').value = current;
  else { const dell = devices.find(d => /dell|wb7022|ultrasharp/i.test(d.label)); if (dell) $('camera').value = dell.deviceId; }
}
async function startCamera() {
  stopSource();
  const [w, h] = $('resolution').value.split('x').map(Number);
  const deviceId = $('camera').value;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { deviceId: deviceId ? { exact: deviceId } : undefined, width: { ideal: w }, height: { ideal: h }, frameRate: { ideal: 30 } } });
  } catch (e) { message(`Camera starten mislukt: ${e.message}`); $('camState').textContent = 'Camera niet beschikbaar'; return; }
  track = stream.getVideoTracks()[0];
  localStorage.setItem('env4-lab-camera', track.getSettings().deviceId || deviceId);
  track.addEventListener('ended', () => { $('camState').textContent = 'Camera losgekoppeld · sluit opnieuw aan'; source = 'lost'; markAll('none'); });
  video.srcObject = stream; await video.play();
  source = 'camera'; await listCameras();
  const s = track.getSettings();
  $('camState').textContent = `Camera aan · ${s.width} × ${s.height}`;
  refreshCaps();
  schedule();
}
function stopSource() {
  stream?.getTracks().forEach(t => t.stop()); stream = null; track = null;
  if (video.src) { URL.revokeObjectURL(video.src); video.removeAttribute('src'); }
  video.srcObject = null; source = 'none'; clearTimeout(timer);
  $('camState').textContent = 'Camera uit'; markAll('none');
}
function refreshCaps() {
  renderCameraControls($('cameraControls'), track, (key, value, err) => {
    message(err ? `${key} kon niet worden ingesteld (${err.message}).` : `${key} aangepast. Kalibreer daarna opnieuw.`);
    $('caps').textContent = JSON.stringify(cameraInfo(track), null, 2);
  });
  $('caps').textContent = track ? JSON.stringify(cameraInfo(track), null, 2) : '—';
}
// Automatisch herstarten na loskoppelen en opnieuw aansluiten.
navigator.mediaDevices?.addEventListener?.('devicechange', async () => {
  await listCameras().catch(() => {});
  if (source === 'lost') setTimeout(() => startCamera().catch(() => {}), 1000);
});

$('start').onclick = startCamera;
$('stop').onclick = stopSource;
$('clip').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  stopSource();
  video.src = URL.createObjectURL(file); video.loop = true; await video.play();
  source = 'clip'; roi = { ...roi, cx: 0.5, cy: 0.5, r: 0.48 };
  $('camState').textContent = `Clip speelt: ${file.name}`; schedule();
};

// ---------- ROI op de preview ----------
function videoRect() {
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9, cw = preview.width, ch = preview.height;
  const s = Math.min(cw / vw, ch / vh), w = vw * s, h = vh * s;
  return { x: (cw - w) / 2, y: (ch - h) / 2, w, h, s, vw, vh };
}
let drag = null;
// Slepen in het binnenste cirkeltje (of met Alt/Option ingedrukt) verplaatst het binnenste cirkeltje; elders de hele cirkel.
function canvasPoint(e) { const b = preview.getBoundingClientRect(); return [(e.clientX - b.left) * preview.width / b.width, (e.clientY - b.top) * preview.height / b.height]; }
function innerCenter() { const r = videoRect(), rr = roi.r * r.h; return [r.x + roi.cx * r.w + roi.ex * rr, r.y + roi.cy * r.h + roi.ey * rr, rr]; }
preview.addEventListener('pointerdown', e => {
  const [px, py] = canvasPoint(e), [ix, iy, rr] = innerCenter();
  drag = e.altKey || Math.hypot(px - ix, py - iy) < Math.max(10, rr * roi.excl) ? 'inner' : 'roi';
  if (drag === 'roi') moveRoi(e); else moveInner(e);
  preview.setPointerCapture(e.pointerId);
});
preview.addEventListener('pointermove', e => { if (drag === 'roi') moveRoi(e); else if (drag === 'inner') moveInner(e); });
preview.addEventListener('pointerup', () => { drag = null; save('env4-lab-roi', roi); sendGeometry(); });
function moveInner(e) {
  const [px, py] = canvasPoint(e), r = videoRect(), rr = roi.r * r.h;
  const ex = (px - (r.x + roi.cx * r.w)) / rr, ey = (py - (r.y + roi.cy * r.h)) / rr, d = Math.hypot(ex, ey), max = 0.6;
  roi.ex = d > max ? ex / d * max : ex; roi.ey = d > max ? ey / d * max : ey;
}
function sendGeometry() { worker.postMessage({ type: 'options', options: { exclusion: roi.excl, exclX: roi.ex, exclY: roi.ey } }); }
$('resetInner')?.addEventListener('click', () => { roi.ex = 0; roi.ey = 0; save('env4-lab-roi', roi); sendGeometry(); });
preview.addEventListener('wheel', e => {
  e.preventDefault();
  if (e.shiftKey) { roi.excl = Math.max(0, Math.min(0.6, roi.excl + Math.sign(e.deltaY) * 0.01)); $('excl').value = Math.round(roi.excl * 100); }
  else roi.r = Math.max(0.03, Math.min(0.5, roi.r * (1 + Math.sign(e.deltaY) * 0.03)));
  sendGeometry();
  save('env4-lab-roi', roi);
}, { passive: false });
function moveRoi(e) {
  const b = preview.getBoundingClientRect(), r = videoRect();
  const px = (e.clientX - b.left) * preview.width / b.width, py = (e.clientY - b.top) * preview.height / b.height;
  roi.cx = Math.max(0, Math.min(1, (px - r.x) / r.w)); roi.cy = Math.max(0, Math.min(1, (py - r.y) / r.h));
}

// ---------- Preview (alleen weergave, los van de analyse) ----------
let lastPreview = 0;
function drawPreview(now) {
  requestAnimationFrame(drawPreview);
  if (!$('showPreview').checked || now - lastPreview < 33) return;
  lastPreview = now;
  const r = videoRect();
  pctx.fillStyle = '#000'; pctx.fillRect(0, 0, preview.width, preview.height);
  if (video.readyState >= 2) pctx.drawImage(video, r.x, r.y, r.w, r.h);
  const cx = r.x + roi.cx * r.w, cy = r.y + roi.cy * r.h, rr = roi.r * r.h;
  pctx.lineWidth = 2; pctx.strokeStyle = '#FF4A1C'; pctx.beginPath(); pctx.arc(cx, cy, rr, 0, Math.PI * 2); pctx.stroke();
  pctx.setLineDash([4, 4]); pctx.strokeStyle = '#8b93a5'; pctx.beginPath(); pctx.arc(cx + roi.ex * rr, cy + roi.ey * rr, rr * roi.excl, 0, Math.PI * 2); pctx.stroke(); pctx.setLineDash([]);
  if (recorder) drawRecording();
}
requestAnimationFrame(drawPreview);

// ---------- Analyse-scheduler: hoogstens één frame onderweg, geen achterstand ----------
function schedule() {
  clearTimeout(timer);
  const period = 1000 / Number($('hz').value);
  timer = setTimeout(async () => {
    schedule();
    if (busy || (source !== 'camera' && source !== 'clip') || video.readyState < 2) return;
    const r = videoRect(), N = Number($('roiN').value), side = roi.r * 2 * r.vh;
    busy = true;
    try {
      const bitmap = await createImageBitmap(video, roi.cx * r.vw - side / 2, roi.cy * r.vh - side / 2, side, side,
        { resizeWidth: N, resizeHeight: N, resizeQuality: 'medium' });
      perf.sent.push(performance.now()); if (perf.sent.length > 60) perf.sent.shift();
      worker.postMessage({ type: 'frame', bitmap, now: performance.now(), wantMask: true }, [bitmap]);
    } catch (e) { busy = false; message(`Frame overgeslagen: ${e.message}`); }
  }, period);
}
$('hz').onchange = schedule;

worker.onmessage = ({ data }) => {
  if (data.type !== 'result') return;
  busy = false;
  perf.worker.push(data.ms); if (perf.worker.length > 60) perf.worker.shift();
  const now = data.now;
  if (data.mask) { maskCanvas.width = maskCanvas.height = data.N; mctx.putImageData(new ImageData(data.mask, data.N, data.N), 0, 0); }
  const f = data.features;
  $('lightNote').textContent = !f.valid ? f.reason
    : f.satFrac > 0.05 ? 'Let op: een deel van de bol is overbelicht. Zet de belichting lager.'
    : f.maxY < 80 ? 'Beeld is vrij donker. Lukt herkennen niet, zet de belichting iets hoger.'
    : 'Belichting ziet er goed uit.';
  const row = { t: (now / 1000).toFixed(3), truth: truth ? 1 : 0, meanY: f.meanY.toFixed(1), maxY: f.maxY.toFixed(0), T1: f.T1 };
  for (const m of METHODS) {
    const r = data.results[m.id]; if (!r) continue;
    updateCard(m.id, r, now);
    row[`${m.id}_state`] = r.state; row[`${m.id}_score`] = Number.isFinite(r.score) ? r.score.toFixed(3) : '';
  }
  rows.push(row); if (rows.length > 60 * 60 * 30) rows.shift();
};

function markAll(state) { for (const m of METHODS) { const s = cards[m.id].q('state'); s.className = 'state wait'; s.textContent = STATE_LABEL[state]; cards[m.id].el.classList.remove('on'); } }

function updateCard(id, r, now) {
  const c = cards[id], st = stats[id];
  c.q('state').className = `state ${r.state === 'touch' ? '' : 'wait'}`; c.q('state').textContent = STATE_LABEL[r.state] || r.state;
  c.q('state').title = r.reason || '';
  c.el.classList.toggle('on', r.state === 'touch');
  // Gebeurtenissen
  const touched = r.state === 'touch';
  if (touched && !st.touched) {
    st.onsets.push(now);
    const truthRecently = truth || truthEvents.some(e => e.off !== null && now - e.off < 500);
    if (!truthRecently) st.fp++;
  }
  if (!touched && st.touched) {
    st.offsets.push(now);
    const last = truthEvents.at(-1);
    if (last && last.off !== null && now - last.off < 3000 && now >= last.off) st.latOff.push(now - last.off);
  }
  st.touched = touched;
  if (r.state === 'touch' || r.state === 'idle') { st.frames++; if (touched === truth) st.correct++; }
  c.q('tp').textContent = `${st.tp} van ${st.tp + st.fn}`;
  c.q('fp').textContent = String(st.fp);
  const avg = a => a.length ? `${(a.reduce((s, x) => s + x, 0) / a.length / 1000).toFixed(2).replace('.', ',')} s` : '—';
  c.q('lat').textContent = `${avg(st.latOn)} aan · ${avg(st.latOff)} los`;
  c.q('acc').textContent = st.frames ? `${(100 * st.correct / st.frames).toFixed(0)}%` : '—';
  // Grafiek
  const h = history[id]; h.push({ t: now, s: Number.isFinite(r.score) ? r.score : null, on: r.on, off: r.off, touch: touched, truth });
  while (h.length && now - h[0].t > HISTORY_S * 1000) h.shift();
  drawChart(c.canvas, h, now);
}

function drawChart(cv, h, now) {
  const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, max = Math.max(6, ...h.map(p => p.s ?? 0), (h.at(-1)?.on ?? 3) * 1.6);
  const X = t => W - (now - t) / (HISTORY_S * 1000) * W, Y = v => H - 6 - v / max * (H - 12);
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,74,28,0.22)';
  for (let i = 0; i < h.length; i++) if (h[i].truth) ctx.fillRect(X(h[i].t), 0, Math.max(2, W / (HISTORY_S * 15)), H);
  ctx.fillStyle = 'rgba(17,17,17,0.85)';
  for (let i = 0; i < h.length; i++) if (h[i].touch) ctx.fillRect(X(h[i].t), H - 5, Math.max(2, W / (HISTORY_S * 15)), 5);
  const last = h.at(-1); if (last) {
    ctx.strokeStyle = '#ff4a1c'; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.moveTo(0, Y(last.on)); ctx.lineTo(W, Y(last.on)); ctx.stroke();
    ctx.strokeStyle = '#b8b5ae'; ctx.beginPath(); ctx.moveTo(0, Y(last.off)); ctx.lineTo(W, Y(last.off)); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.beginPath(); let pen = false;
  for (const p of h) { if (p.s === null) { pen = false; continue; } const x = X(p.t), y = Y(p.s); pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
  ctx.stroke();
}

// ---------- Echte aanrakingen markeren (spatie) ----------
function setTruth(on) {
  if (on === truth) return;
  const now = performance.now(); truth = on; $('truth').classList.toggle('on', on);
  $('truth').textContent = on ? 'Aanraking wordt gemarkeerd…' : 'Houd SPATIE ingedrukt zolang je de bol aanraakt';
  if (on) { truthSince = now; truthEvents.push({ on: now, off: null }); }
  else {
    const ev = truthEvents.at(-1); ev.off = now;
    // Na een korte marge beoordelen of iedere methode deze aanraking gezien heeft.
    setTimeout(() => {
      for (const m of METHODS) {
        const st = stats[m.id], first = st.onsets.find(t => t >= ev.on - 300 && t <= ev.off + 300);
        const already = st.touched && st.onsets.at(-1) < ev.on; // was al actief vóór de aanraking
        if (first !== undefined || already) { st.tp++; if (first !== undefined) st.latOn.push(Math.max(0, first - ev.on)); } else st.fn++;
      }
    }, 400);
  }
}
const typing = e => ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName);
addEventListener('keydown', e => { if (e.code === 'Space' && !typing(e)) { e.preventDefault(); setTruth(true); } });
addEventListener('keyup', e => { if (e.code === 'Space' && !typing(e)) { e.preventDefault(); setTruth(false); } });
addEventListener('blur', () => setTruth(false));

// ---------- Kalibratie, opties, export ----------
$('calibrate').onclick = () => { worker.postMessage({ type: 'calibrate', now: performance.now() }); message('Kalibreren: raak de bol 15 seconden niet aan.'); };
$('resetStats').onclick = () => { METHODS.forEach(m => resetStats(m.id)); truthEvents = []; rows = []; message('Tellers gewist.'); };
$('view').onchange = () => worker.postMessage({ type: 'options', options: { view: $('view').value } });
for (const id of ['absThreshold', 'relPercentile', 'relMin', 'hue0', 'hue1', 'satMin']) $(id).onchange = sendOptions;
function sendOptions() {
  worker.postMessage({ type: 'options', options: { absThreshold: +$('absThreshold').value, relPercentile: +$('relPercentile').value, relMin: +$('relMin').value,
    hue: [+$('hue0').value, +$('hue1').value], satMin: +$('satMin').value, exclusion: roi.excl, exclX: roi.ex, exclY: roi.ey, view: $('view').value } });
}
$('excl').value = Math.round(roi.excl * 100);
$('excl').onchange = () => { roi.excl = Math.max(0, Math.min(60, +$('excl').value)) / 100; save('env4-lab-roi', roi); sendOptions(); };
sendOptions();

function download(name, text, type = 'text/plain') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
$('exportCsv').onclick = () => {
  if (!rows.length) return message('Nog geen meetdata.');
  const keys = Object.keys(rows.at(-1));
  const summary = METHODS.map(m => { const s = stats[m.id]; return `# ${m.id}: herkend ${s.tp}/${s.tp + s.fn}, vals alarm ${s.fp}, frames correct ${s.frames ? (100 * s.correct / s.frames).toFixed(1) : '-'}%`; }).join('\n');
  download(`detection-lab-${stamp()}.csv`, `# Energy Never Dies V4 Detection Lab · ${new Date().toISOString()} · bron ${source}\n${summary}\n` + keys.join(',') + '\n' + rows.map(r => keys.map(k => r[k] ?? '').join(',')).join('\n'), 'text/csv');
};
$('exportCaps').onclick = () => download(`camera-capabilities-${stamp()}.json`, JSON.stringify({ browser: navigator.userAgent, ...cameraInfo(track) }, null, 2), 'application/json');
$('refreshCaps').onclick = refreshCaps;

// ---------- ROI-clip opnemen (alleen de bol, buiten de cirkel zwart) ----------
let recorder = null, recCanvas = null, recCtx = null, chunks = [];
function drawRecording() {
  const r = videoRect(), side = roi.r * 2 * r.vh, S = recCanvas.width;
  recCtx.fillStyle = '#000'; recCtx.fillRect(0, 0, S, S);
  recCtx.save(); recCtx.beginPath(); recCtx.arc(S / 2, S / 2, S / 2, 0, Math.PI * 2); recCtx.clip();
  recCtx.drawImage(video, roi.cx * r.vw - side / 2, roi.cy * r.vh - side / 2, side, side, 0, 0, S, S); recCtx.restore();
}
$('record').onclick = () => {
  if (recorder) { recorder.stop(); return; }
  if (source !== 'camera') return message('Start eerst de camera.');
  recCanvas = document.createElement('canvas'); recCanvas.width = recCanvas.height = 320; recCtx = recCanvas.getContext('2d');
  const type = ['video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  recorder = new MediaRecorder(recCanvas.captureStream(30), { mimeType: type, videoBitsPerSecond: 6_000_000 }); chunks = [];
  recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
  recorder.onstop = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: 'video/webm' }));
    a.download = `plasma-roi-${stamp()}.webm`; a.click(); recorder = null; $('record').textContent = '● Neem clip op'; $('record').classList.remove('active');
  };
  recorder.start(1000); $('record').textContent = '■ Stop en bewaar clip'; $('record').classList.add('active');
  message('Opname loopt. Alleen de bol wordt opgenomen. Klik opnieuw om te stoppen en te bewaren.');
};

// ---------- Prestaties ----------
setInterval(() => {
  const avg = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0;
  const hz = perf.sent.length > 1 ? (perf.sent.length - 1) / ((perf.sent.at(-1) - perf.sent[0]) / 1000) : 0;
  $('perf').textContent = `Meting: ${hz.toFixed(1)} keer per seconde · ${avg(perf.worker).toFixed(1)} ms rekentijd per meting (achtergrondtaak)`;
}, 1000);

await listCameras().catch(() => {});
