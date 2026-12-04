import { analyseCircle } from './analysis.mjs';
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
    mean: sample.mean.toFixed(4), p99: sample.p99, percentage: sample.percentage.toFixed(4),
    threshold: threshold(), roi_x: roi.x.toFixed(2), roi_y: roi.y.toFixed(2), roi_radius: roi.r.toFixed(2),
    analysis_width: frame.width, analysis_height: frame.height, roi_pixels: sample.count,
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
    for (const id of ['mean', 'p99', 'percentage']) $(id).textContent = '—';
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
function drawLive() {
  liveCtx.drawImage(frame, 0, 0);
  liveCtx.strokeStyle = '#FF4A1C'; liveCtx.lineWidth = 2;
  liveCtx.beginPath(); liveCtx.arc(roi.x, roi.y, roi.r, 0, Math.PI * 2); liveCtx.stroke();
  liveCtx.fillStyle = '#FF4A1C'; liveCtx.fillRect(roi.x + roi.r - 5, roi.y - 5, 10, 10);
}
function sample(now) {
  frameCtx.drawImage(video, 0, 0, frame.width, frame.height);
  const pixels = frameCtx.getImageData(0, 0, frame.width, frame.height);
  latest = analyseCircle(pixels.data, frame.width, frame.height, roi, threshold());
  binaryCtx.putImageData(new ImageData(latest.mask, frame.width, frame.height), 0, 0);
  $('mean').textContent = latest.mean.toFixed(1);
  $('p99').textContent = latest.p99;
  $('percentage').textContent = `${latest.percentage.toFixed(2)}%`;
  if (!frozen) {
    history.push({ time: now, mean: latest.mean, p99: latest.p99, percentage: latest.percentage });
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
  graph.height = window.innerHeight < 800 ? 180 : 220;
  const rowHeight = (graph.height - 30) / 3, plotHeight = rowHeight - 24;
  const ctx = graph.getContext('2d'), left = 68, right = graph.width - 22, width = right - left;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, graph.width, graph.height);
  const series = [['mean', 'Gemiddelde helderheid', 255], ['p99', 'Piekhelderheid', 255], ['percentage', 'Heldere pixels (%)', 100]];
  ctx.font = '12px monospace';
  series.forEach(([field, label, max], index) => {
    const top = 20 + index * rowHeight, bottom = top + plotHeight;
    ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.fillText(`${label} · 0–${max}`, left, top - 8);
    ctx.fillStyle = 'rgba(255, 74, 28, 0.10)';
    for (const period of touchPeriods) {
      const x = left + (period.start - from) / duration * width;
      const until = left + ((period.end ?? to) - from) / duration * width;
      ctx.fillRect(x, top, Math.max(0, until - x), plotHeight);
    }
    ctx.fillStyle = '#111';
    ctx.strokeStyle = '#d8d6d1'; ctx.lineWidth = 1;
    for (const value of [0, max / 2, max]) {
      const y = bottom - value / max * plotHeight;
      ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(right, y); ctx.stroke();
      ctx.textAlign = 'right'; ctx.fillText(String(value), left - 10, y + 4);
    }
    ctx.strokeStyle = '#FF4A1C'; ctx.lineWidth = 2; ctx.beginPath();
    history.forEach((point, i) => {
      const x = left + (point.time - from) / duration * width;
      const y = bottom - point[field] / max * plotHeight;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }); ctx.stroke();
  });
  ctx.fillStyle = '#6e6b66'; ctx.textAlign = 'left'; ctx.fillText(fullMeasurement ? '0 s' : '−30 s', left, graph.height - 6);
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
  download(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), `test-02-metingen-${Date.now()}.csv`);
};
$('capture').onclick = () => {
  if (!stream || !latest) return;
  sample(performance.now());
  const shot = document.createElement('canvas'); shot.width = frame.width * 2; shot.height = frame.height + 70;
  const ctx = shot.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, shot.width, shot.height);
  ctx.drawImage(live, 0, 0); ctx.drawImage(binary, frame.width, 0);
  ctx.fillStyle = '#111'; ctx.font = '12px monospace';
  ctx.fillText(`Test 02 | ${new Date().toISOString()} | drempel ${threshold()}`, 12, frame.height + 24);
  ctx.fillText(`Gem. ${latest.mean.toFixed(2)} | P99 ${latest.p99} | Boven drempel ${latest.percentage.toFixed(2)}%`, 12, frame.height + 49);
  shot.toBlob(blob => { if (blob) download(blob, `test-02-screenshot-${Date.now()}.png`); }, 'image/png');
};
window.addEventListener('beforeunload', event => { if (recording || rows.length) { event.preventDefault(); event.returnValue = ''; } });
drawGraph(); updateButtons();
