import { analyseSectors } from './analysis.mjs';
import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
initTestPage();

const $ = id => document.getElementById(id);
const video = $('video'), live = $('live'), binary = $('binary'), graph = $('graph');
const liveCtx = live.getContext('2d'), binaryCtx = binary.getContext('2d');
const frame = document.createElement('canvas');
const frameCtx = frame.getContext('2d', { willReadFrequently: true });
let stream = null, raf = 0, lastSample = -Infinity;
let roi = { x: 320, y: 180, r: 108 }, latest = null, history = [], touchPeriods = [];
let touched = false, frozen = false, endTime = 0;
let recording = false, session = 0, startTime = 0, rows = [], sampleCount = 0, drag = null;
const message = text => { $('message').textContent = text; };
const threshold = () => Number($('threshold').value);
const centerRatio = () => Number($('center-size').value) / 100;

function clampROI() {
  roi.r = Math.max(2, Math.min(roi.r, frame.height / 2, frame.width / 2));
  roi.x = Math.max(roi.r, Math.min(frame.width - roi.r, roi.x));
  roi.y = Math.max(roi.r, Math.min(frame.height - roi.r, roi.y));
}
function updateButtons() {
  const active = Boolean(stream);
  $('capture').disabled = !active || !latest;
  $('start-measurement').disabled = !active || !latest || recording;
  for (const id of ['touch-toggle', 'stop-measurement']) $(id).disabled = !recording;
  $('csv').disabled = !rows.length;
}
function appendRow(event, now = performance.now()) {
  const sample = latest;
  rows.push({ session, timestamp: new Date().toISOString(), elapsed_ms: (now - startTime).toFixed(1), event,
    concentration: sample.score === null ? '' : sample.score.toFixed(4), valid: sample.score === null ? 0 : 1,
    dominant_sector: sample.dominant === null ? '' : sample.dominant + 1,
    ...Object.fromEntries(sample.percentages.map((value, i) => [`sector_${i + 1}_bright_pct`, value.toFixed(4)])),
    ...Object.fromEntries(sample.shares.map((value, i) => [`sector_${i + 1}_share_pct`, sample.score === null ? '' : (value * 100).toFixed(4)])),
    threshold: threshold(), center_ratio: centerRatio(), roi_x: roi.x.toFixed(2), roi_y: roi.y.toFixed(2), roi_radius: roi.r.toFixed(2),
    analysis_width: frame.width, analysis_height: frame.height,
    camera: stream?.getVideoTracks()[0]?.label || '', touched: touched ? 1 : 0 });
  $('csv').disabled = false;
}
function stopMeasurement(reason = 'stop') {
  if (!recording) return;
  endTime = performance.now();
  appendRow(reason, endTime);
  if (touched) touchPeriods.at(-1).end = endTime;
  recording = false; frozen = true; touched = false;
  updateTouchButton(); drawGraph(endTime);
  $('measurement-status').textContent = `Meting ${session} gestopt.`;
  updateButtons();
}
const cameraController = createCamera({ video,
  onStop(reason) {
    stopMeasurement(reason);
    if (reason === 'camera_change') $('measurement-status').textContent = 'Camera gewisseld. Start een nieuwe meting.';
    cancelAnimationFrame(raf);
    stream = null; latest = null; drag = null;
    live.hidden = true; $('placeholder').hidden = false;
    binaryCtx.clearRect(0, 0, binary.width, binary.height);
    $('resolution').textContent = '';
    $('score').textContent = '—'; $('score-status').textContent = 'Camera uit.';
    updateButtons();
  },
  onStart(activeStream) {
    stream = activeStream;
    frame.width = Math.min(640, video.videoWidth);
    frame.height = Math.round(frame.width * video.videoHeight / video.videoWidth);
    live.width = binary.width = frame.width; live.height = binary.height = frame.height;
    $('live-preview').style.aspectRatio = `${frame.width}/${frame.height}`;
    binary.parentElement.style.aspectRatio = `${frame.width}/${frame.height}`;
    roi = { x: frame.width / 2, y: frame.height / 2, r: Math.min(frame.width, frame.height) * 0.3 };
    clampROI();
    if (!frozen) { history = []; touchPeriods = []; }
    lastSample = -Infinity;
    live.hidden = false; $('placeholder').hidden = true;
    $('resolution').textContent = `${video.videoWidth} × ${video.videoHeight} → analyse ${frame.width} × ${frame.height}`;
    raf = requestAnimationFrame(tick); updateButtons();
  }
});
function sectorPath(ctx, x, y, radius, inner, index) {
  const start = -Math.PI / 2 + index * Math.PI / 4, end = start + Math.PI / 4;
  ctx.beginPath(); ctx.arc(x, y, radius, start, end);
  ctx.arc(x, y, inner, end, start, true); ctx.closePath();
}
function drawLive() {
  liveCtx.drawImage(frame, 0, 0);
  const inner = roi.r * centerRatio();
  for (let i = 0; i < 8; i++) {
    sectorPath(liveCtx, roi.x, roi.y, roi.r, inner, i);
    if (latest?.dominant === i) { liveCtx.fillStyle = 'rgba(255,74,28,0.22)'; liveCtx.fill(); }
    liveCtx.strokeStyle = latest?.dominant === i ? '#FF4A1C' : 'rgba(255,255,255,0.8)';
    liveCtx.lineWidth = 1.5; liveCtx.stroke();
  }
  liveCtx.beginPath(); liveCtx.arc(roi.x, roi.y, inner, 0, Math.PI * 2);
  liveCtx.fillStyle = 'rgba(0,0,0,0.6)'; liveCtx.fill();
  liveCtx.fillStyle = '#FF4A1C'; liveCtx.fillRect(roi.x + roi.r - 5, roi.y - 5, 10, 10);
}
function drawDistribution() {
  const w = binary.width, h = binary.height, radius = Math.min(w, h) * 0.43;
  binaryCtx.fillStyle = '#fff'; binaryCtx.fillRect(0, 0, w, h);
  for (let i = 0; i < 8; i++) {
    sectorPath(binaryCtx, w / 2, h / 2, radius, radius * centerRatio(), i);
    const share = latest?.shares[i] || 0;
    binaryCtx.fillStyle = latest?.dominant === i ? '#FF4A1C' : `rgba(17,17,17,${0.04 + share * 0.7})`;
    binaryCtx.fill(); binaryCtx.strokeStyle = '#fff'; binaryCtx.lineWidth = 2; binaryCtx.stroke();
    const angle = -Math.PI / 2 + (i + 0.5) * Math.PI / 4;
    const x = w / 2 + Math.cos(angle) * radius * 0.76, y = h / 2 + Math.sin(angle) * radius * 0.76;
    const fontSize = Math.max(12, Math.round(11 * w / Math.max(200, binary.getBoundingClientRect().width)));
    binaryCtx.fillStyle = '#111'; binaryCtx.textAlign = 'center'; binaryCtx.font = `${fontSize}px monospace`;
    binaryCtx.fillText(`${i + 1}`, x, y - fontSize * 0.3);
    binaryCtx.fillText(latest?.score === null || !latest ? '—' : `${(share * 100).toFixed(1)}%`, x, y + fontSize); 
  }
}
function sample(now) {
  frameCtx.drawImage(video, 0, 0, frame.width, frame.height);
  const pixels = frameCtx.getImageData(0, 0, frame.width, frame.height);
  latest = analyseSectors(pixels.data, frame.width, frame.height, roi, threshold(), centerRatio());
  drawDistribution();
  $('score').textContent = latest.score === null ? '—' : `${latest.score.toFixed(1)}%`;
  $('score-status').textContent = latest.score === null ? 'Geen heldere pixels.' : '';
  if (!frozen) {
    history.push({ time: now, score: latest.score });
    if (!recording) history = history.filter(p => p.time >= now - 30000);
  }
  if (recording) { appendRow('sample', now); sampleCount++; }
  drawLive();
  if (!frozen) drawGraph(now);
  updateButtons();
}
function tick(now) {
  if (!stream) return;
  try {
    if (video.readyState >= 2 && now - lastSample >= 100) { sample(now); lastSample = now; }
  } catch (error) { cameraController.stop(); message(`Analyse gestopt: ${error.message}`); return; }
  raf = requestAnimationFrame(tick);
}
function drawGraph(now = performance.now()) {
  const fullMeasurement = recording || frozen;
  const from = fullMeasurement ? startTime : now - 30000;
  const to = frozen ? endTime : now;
  const duration = Math.max(1, to - from);
  const displayWidth = Math.round(graph.getBoundingClientRect().width);
  if (displayWidth && graph.width !== displayWidth) graph.width = displayWidth;
  graph.height = 160;
  const ctx = graph.getContext('2d'), left = 44, right = graph.width - 18, width = right - left;
  const top = 20, bottom = graph.height - 25, height = bottom - top;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, graph.width, graph.height); ctx.font = '12px monospace';
  ctx.fillStyle = 'rgba(255,74,28,0.10)';
  for (const period of touchPeriods) {
    const x = left + (period.start - from) / duration * width;
    const until = left + ((period.end ?? to) - from) / duration * width;
    ctx.fillRect(x, top, Math.max(0, until - x), height);
  }
  for (const value of [0, 50, 100]) {
    const y = bottom - value / 100 * height;
    ctx.strokeStyle = '#d8d6d1'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.textAlign = 'right'; ctx.fillText(`${value}%`, left - 6, y + 4);
  }
  ctx.strokeStyle = '#FF4A1C'; ctx.lineWidth = 2; ctx.beginPath();
  let connected = false;
  for (const point of history) {
    if (point.score === null) { connected = false; continue; }
    const x = left + (point.time - from) / duration * width, y = bottom - point.score / 100 * height;
    if (connected) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    connected = true;
  }
  ctx.stroke(); ctx.fillStyle = '#6e6b66'; ctx.textAlign = 'left';
  ctx.fillText(fullMeasurement ? '0 s' : '−30 s', left, graph.height - 6);
  ctx.textAlign = 'right'; ctx.fillText(fullMeasurement ? `${((to - from) / 1000).toFixed(1)} s` : 'nu', right, graph.height - 6);
}
function point(event) {
  const bounds = live.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * live.width / bounds.width, y: (event.clientY - bounds.top) * live.height / bounds.height };
}
live.addEventListener('pointerdown', event => {
  if (!stream) return;
  const p = point(event), hitSize = 18 * live.width / live.getBoundingClientRect().width;
  const resize = Math.hypot(p.x - roi.x - roi.r, p.y - roi.y) < hitSize;
  if (!resize && Math.hypot(p.x - roi.x, p.y - roi.y) > roi.r) return;
  drag = { resize, dx: p.x - roi.x, dy: p.y - roi.y };
  live.setPointerCapture(event.pointerId);
});
live.addEventListener('pointermove', event => {
  if (!drag) return;
  const p = point(event);
  if (drag.resize) roi.r = Math.hypot(p.x - roi.x, p.y - roi.y);
  else { roi.x = p.x - drag.dx; roi.y = p.y - drag.dy; }
  clampROI(); drawLive();
});
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) live.addEventListener(name, () => { drag = null; });
$('threshold').oninput = () => { $('threshold-value').textContent = threshold(); };
$('center-size').oninput = () => { $('center-value').textContent = $('center-size').value; };
$('start-measurement').onclick = () => {
  if (!stream || !latest || recording) return;
  session++; sampleCount = 0; startTime = performance.now(); recording = true;
  frozen = false; touched = false; history = []; touchPeriods = [];
  updateTouchButton();
  sample(startTime); appendRow('start', startTime);
  $('measurement-status').textContent = `Meting ${session} loopt.`;
  updateButtons();
};
function updateTouchButton() {
  const button = $('touch-toggle');
  button.textContent = touched ? 'Aangeraakt' : 'Niet aangeraakt';
  button.setAttribute('aria-pressed', String(touched));
}
function toggleTouch() {
  if (!recording) return;
  const now = performance.now(); sample(now);
  touched = !touched;
  if (touched) touchPeriods.push({ start: now, end: null });
  else touchPeriods.at(-1).end = now;
  appendRow(touched ? 'aanraking' : 'loslaten', now);
  updateTouchButton(); drawGraph(now);
}
$('touch-toggle').onclick = toggleTouch;
window.addEventListener('keydown', event => {
  if (event.code !== 'Space' || !recording || event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
  event.preventDefault();
  if (!event.repeat) toggleTouch();
});
window.addEventListener('resize', () => drawGraph());
$('stop-measurement').onclick = () => { if (stream && recording) sample(performance.now()); stopMeasurement(); };
$('csv').onclick = () => {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const escape = value => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [columns.join(','), ...rows.map(row => columns.map(c => escape(row[c])).join(','))].join('\r\n');
  download(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), `test-03-metingen-${Date.now()}.csv`);
};
$('capture').onclick = () => {
  if (!stream || !latest) return;
  sample(performance.now());
  const shot = document.createElement('canvas'); shot.width = frame.width * 2; shot.height = frame.height + 70;
  const ctx = shot.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, shot.width, shot.height);
  ctx.drawImage(live, 0, 0); ctx.drawImage(binary, frame.width, 0);
  ctx.fillStyle = '#111'; ctx.font = '12px monospace';
  ctx.fillText(`Test 03 | ${new Date().toISOString()} | drempel ${threshold()}`, 12, frame.height + 24);
  ctx.fillText(`Concentratie ${latest.score === null ? 'ongeldig' : latest.score.toFixed(2) + '%'} | centrum ${$('center-size').value}%`, 12, frame.height + 49);
  shot.toBlob(blob => { if (blob) download(blob, `test-03-screenshot-${Date.now()}.png`); }, 'image/png');
};
window.addEventListener('beforeunload', event => { if (recording || rows.length) { event.preventDefault(); event.returnValue = ''; } });
drawGraph(); updateButtons();
