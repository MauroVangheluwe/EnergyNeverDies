import { analyseCircle } from '../02-brightness/analysis.mjs';
import { analyseConcentrations } from './local-analysis.mjs';
import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
import { InteractionDetector, DETECTION_PRESETS } from './detector.mjs';
import { createMeasurementUI } from './measurement-ui.js';
import { createParametersUI } from './parameters-ui.js';
initTestPage();
const $ = id => document.getElementById(id), video = $('video'), live = $('live');
const ctx = live.getContext('2d');
const frame = document.createElement('canvas'), frameCtx = frame.getContext('2d', { willReadFrequently: true });
const detector = new InteractionDetector();
detector.setParameters(DETECTION_PRESETS.stable, 'stable');
const config = { threshold: 220, center: 20 };
let active = false, raf = 0, lastSample = -Infinity, lastVideoTime = -1, latest = null;
let roi = { x: 320, y: 180, r: 108 }, drag = null;
let exclusion = { x: 320, y: 180, r: 21.6 };
function currentSettings() {
  const track = video.srcObject?.getVideoTracks()[0];
  return { active, frameReady: latest !== null, sensitivity: detector.sensitivity, brightnessThreshold: config.threshold,
    ...detector.parameters(), centerSettingPct: config.center, smoothingMs: detector.smoothingMs, activationMs: detector.activationMs, releaseMs: detector.releaseMs,
    roi: { ...roi }, exclusion: { ...exclusion }, analysisWidth: active ? frame.width : null, analysisHeight: active ? frame.height : null,
    camera: track?.getSettings() || null, cameraLabel: track?.label || null };
}
const measurementUI = createMeasurementUI(() => ({ detector, settings: currentSettings() }));
const parameterUI = createParametersUI(detector, event => { measurementUI.note(event); updateOutput(); });
function updateOutput(now = performance.now()) {
  const state = detector.snapshot(now);
  $('touch-status').textContent = state.touched ? 'Aangeraakt' : 'Niet aangeraakt';
  $('indicator').classList.toggle('active', state.touched);
  $('indicator').setAttribute('aria-label', $('touch-status').textContent);
  $('touch-count').textContent = state.count;
  $('dominant-sector').textContent = latest?.sectors.dominant == null ? '—' : latest.sectors.dominant + 1;
  $('calibration-status').textContent = state.phase === 'calibrating'
    ? `Niet aanraken · nog ${state.remaining.toFixed(1)} s`
    : state.phase === 'ready' ? state.reason || 'Gekalibreerd · detectie actief.' : state.reason;
  $('calibrate').disabled = !active || !latest || state.phase === 'calibrating';
  $('capture').disabled = !active || !latest;
  measurementUI.refresh();
}
function invalidate(reason) { detector.invalidate(reason); measurementUI.note('calibration_invalidated'); updateOutput(); }
const camera = createCamera({ video,
  onStart() {
    frame.width = Math.min(640, video.videoWidth); frame.height = Math.round(frame.width * video.videoHeight / video.videoWidth);
    live.width = frame.width; live.height = frame.height;
    $('live-preview').style.aspectRatio = `${frame.width}/${frame.height}`;
    roi = { x: frame.width / 2, y: frame.height / 2, r: Math.min(frame.width, frame.height) * 0.3 };
    exclusion = { x: roi.x, y: roi.y, r: roi.r * config.center / 100 };
    clampInner(); syncCenterSetting();
    active = true; latest = null; lastSample = -Infinity; lastVideoTime = -1;
    live.hidden = false; $('placeholder').hidden = true;
    invalidate(`Kalibreer ${detector.calibrationMs / 1000} seconden zonder aanraking.`); raf = requestAnimationFrame(tick);
  },
  onStop(reason) {
    measurementUI.stop(reason || 'camera_stop');
    active = false; cancelAnimationFrame(raf); latest = null; drag = null;
    live.hidden = true; $('placeholder').hidden = false;
    invalidate('Start de camera en kalibreer zonder aanraking.');
  }
});
function drawLive() {
  ctx.drawImage(frame, 0, 0);
  const rotation = latest?.sectors.rotation || 0;
  for (let i = 0; i < 8; i++) {
    const start = -Math.PI / 2 + rotation + i * Math.PI / 4, end = start + Math.PI / 4;
    ctx.beginPath(); ctx.moveTo(roi.x, roi.y); ctx.arc(roi.x, roi.y, roi.r, start, end); ctx.closePath();
    if (latest?.sectors.dominant === i) { ctx.fillStyle = 'rgba(255,74,28,0.22)'; ctx.fill(); }
    ctx.strokeStyle = latest?.sectors.dominant === i ? '#FF4A1C' : 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(exclusion.x, exclusion.y, exclusion.r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = '#FF4A1C'; ctx.fillRect(roi.x + roi.r - 5, roi.y - 5, 10, 10);
  ctx.fillStyle = '#fff'; ctx.fillRect(exclusion.x + exclusion.r - 5, exclusion.y - 5, 10, 10);
}

function sample(now) {
  frameCtx.drawImage(video, 0, 0, frame.width, frame.height);
  const pixels = frameCtx.getImageData(0, 0, frame.width, frame.height);
  const light = analyseCircle(pixels.data, frame.width, frame.height, roi, config.threshold);
  const brightness = light.percentage;
  const sectors = analyseConcentrations(pixels.data, frame.width, frame.height, roi, config.threshold, config.center / 100, exclusion);
  latest = { brightness, sectors };
  const before = { phase:detector.phase, touched:detector.touched, baseline:detector.baseline, calibrationSamples:detector.samples.length };
  detector.update({ brightness, concentration: sectors.score }, now);
  measurementUI.sample(now, { mean:light.mean, brightness, sectors, trace:detector.trace, before });
  drawLive(); updateOutput(now);
}
function tick(now) {
  if (!active) return;
  try {
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime && now - lastSample >= 100) {
      sample(now); lastSample = now; lastVideoTime = video.currentTime;
    } else if (Number.isFinite(lastSample) && now - lastSample > 500 && detector.phase !== 'uncalibrated') {
      invalidate('Camerabeeld onderbroken. Kalibreer opnieuw.');
    }
  } catch (error) { camera.stop(); $('message').textContent = `Analyse niet beschikbaar: ${error.message}`; return; }
  raf = requestAnimationFrame(tick);
}
$('calibrate').onclick = () => {
  if (!active || !latest) return;
  detector.calibrate(performance.now()); measurementUI.note('calibration_started'); updateOutput();
};
$('sensitivity').oninput = () => {
  if (detector.setSensitivity(Number($('sensitivity').value)) === false) return;
  parameterUI.sync();
  $('sensitivity-value').textContent = detector.sensitivity; measurementUI.note('sensitivity_changed'); updateOutput();
};
$('reset-count').onclick = () => { detector.resetCounter(); measurementUI.note('counter_reset'); updateOutput(); };
for (const [id, min, max, fallback] of [['threshold',0,255,220],['center-size',5,60,20]]) {
  $(id).onchange = () => {
    const value = $(id).value === '' ? fallback : Number($(id).value);
    const lower = id === 'center-size' ? Math.min(min, Number($(id).min)) : min;
    const upper = id === 'center-size' ? Math.max(max, Number($(id).max)) : max;
    const clamped = Math.round(Math.max(lower, Math.min(upper, Number.isFinite(value) ? value : fallback)));
    $(id).value = clamped;
    if (id === 'threshold') config.threshold = clamped;
    else if (id === 'center-size') { config.center = clamped; exclusion.r = roi.r * clamped / 100; clampInner(); syncCenterSetting(); }
    latest = null; invalidate('Instellingen gewijzigd. Kalibreer opnieuw.');
  };
}
function point(event) {
  const bounds = live.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * live.width / bounds.width, y: (event.clientY - bounds.top) * live.height / bounds.height };
}
function clampInner() {
  exclusion.r = Math.max(2, Math.min(exclusion.r, frame.width / 2, frame.height / 2));
  exclusion.x = Math.max(exclusion.r, Math.min(frame.width - exclusion.r, exclusion.x));
  exclusion.y = Math.max(exclusion.r, Math.min(frame.height - exclusion.r, exclusion.y));
}
function syncCenterSetting() {
  config.center = exclusion.r / roi.r * 100;
  const field = $('center-size');
  field.value = Math.round(config.center * 100) / 100;
  // Een buitenste cirkel mag kleiner worden zonder de binnenste mee te schalen.
  field.min = Math.min(5, Number(field.value)); field.max = Math.max(60, Number(field.value));
}
live.addEventListener('pointerdown', event => {
  if (!active) return;
  const p = point(event), hitSize = 14 * live.width / live.getBoundingClientRect().width;
  const near = (x,y) => Math.hypot(p.x-x,p.y-y) < hitSize;
  let target;
  if (near(exclusion.x+exclusion.r,exclusion.y)) target='inner-resize';
  else if (near(roi.x+roi.r,roi.y)) target='outer-resize';
  else if (Math.hypot(p.x-exclusion.x,p.y-exclusion.y)<=exclusion.r) target='inner-move';
  else if (Math.hypot(p.x-roi.x,p.y-roi.y)<=roi.r) target='outer-move';
  else return;
  const circle = target.startsWith('inner') ? exclusion : roi;
  drag = { target, dx:p.x-circle.x, dy:p.y-circle.y }; live.setPointerCapture(event.pointerId);
});
live.addEventListener('pointermove', event => {
  if (!drag || !active) return;
  const p = point(event), circle = drag.target.startsWith('inner') ? exclusion : roi;
  const previous = { ...circle };
  if (drag.target.endsWith('resize')) circle.r = Math.max(2, Math.min(Math.hypot(p.x-circle.x,p.y-circle.y),frame.width/2,frame.height/2));
  else { circle.x=p.x-drag.dx; circle.y=p.y-drag.dy; }
  circle.x=Math.max(circle.r,Math.min(frame.width-circle.r,circle.x));
  circle.y=Math.max(circle.r,Math.min(frame.height-circle.r,circle.y));
  if (circle.x===previous.x && circle.y===previous.y && circle.r===previous.r) return;
  syncCenterSetting();
  latest=null; invalidate('Cirkel gewijzigd. Kalibreer opnieuw.'); drawLive();
});
for (const name of ['pointerup','pointercancel','lostpointercapture']) live.addEventListener(name, () => { drag = null; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && active) invalidate('Test onderbroken. Kalibreer opnieuw.');
});
$('capture').onclick = () => {
  if (!active || !latest) return;
  const shot = document.createElement('canvas'); shot.width = live.width; shot.height = live.height + 70;
  const out = shot.getContext('2d'); out.fillStyle = '#fff'; out.fillRect(0, 0, shot.width, shot.height); out.drawImage(live,0,0);
  out.fillStyle = '#111'; out.font = '14px monospace';
  out.fillText(`Test 05 | ${new Date().toISOString()}`, 12, live.height + 24);
  out.fillText(`${$('touch-status').textContent} | sector ${$('dominant-sector').textContent} | teller ${detector.count}`, 12, live.height + 48);
  shot.toBlob(blob => { if (blob) download(blob, `test-05-${Date.now()}.png`); }, 'image/png');
};
updateOutput();
