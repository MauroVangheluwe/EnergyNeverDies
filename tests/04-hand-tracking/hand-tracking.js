import { FilesetResolver, HandLandmarker } from './vendor/vision_bundle.mjs';
import { createCamera } from '../camera.js';
import { initTestPage, download } from '../test-page.js';
import { FINGERTIPS, handState, isTipInside } from './geometry.mjs';
initTestPage();
const $ = id => document.getElementById(id), video = $('video'), canvas = $('live');
const ctx = canvas.getContext('2d');
const connections = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
let trackerPromise, tracker, active = false, raf = 0, lastVideoTime = -1, lastFrame = -Infinity;
let hands = [], roi = { x: 320, y: 180, r: 108 }, drag = null;
async function loadTracker() {
  if (!trackerPromise) trackerPromise = (async () => {
    const files = await FilesetResolver.forVisionTasks(new URL('./vendor/wasm', import.meta.url).href);
    const options = { baseOptions: { modelAssetPath: new URL('./models/hand_landmarker.task', import.meta.url).href, delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 2 };
    try { return await HandLandmarker.createFromOptions(files, options); }
    catch { options.baseOptions.delegate = 'CPU'; return HandLandmarker.createFromOptions(files, options); }
  })().catch(error => { trackerPromise = null; throw error; });
  return trackerPromise;
}
const camera = createCamera({ video,
  async onStart() {
    $('message').textContent = 'Handherkenning laden…';
    tracker = await loadTracker();
    canvas.width = Math.min(960, video.videoWidth);
    canvas.height = Math.round(canvas.width * video.videoHeight / video.videoWidth);
    $('live-preview').style.aspectRatio = `${canvas.width}/${canvas.height}`;
    roi = { x: canvas.width / 2, y: canvas.height / 2, r: Math.min(canvas.width, canvas.height) * 0.3 };
    hands = []; lastVideoTime = -1; lastFrame = -Infinity; active = true;
    canvas.hidden = false; $('placeholder').hidden = true; $('message').textContent = '';
    $('capture').disabled = false; raf = requestAnimationFrame(tick);
  },
  onStop() {
    active = false; cancelAnimationFrame(raf); hands = []; drag = null;
    canvas.hidden = true; $('placeholder').hidden = false; $('capture').disabled = true;
    $('hand-status').textContent = 'Geen hand'; $('hand-status').classList.remove('near'); $('hand-count').textContent = '0';
  }
});
function draw() {
  const state = handState(hands, roi, canvas.width, canvas.height);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  ctx.lineWidth = 1.3; ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  for (const hand of hands) {
    for (const [a,b] of connections) {
      ctx.beginPath(); ctx.moveTo(hand[a].x * canvas.width, hand[a].y * canvas.height);
      ctx.lineTo(hand[b].x * canvas.width, hand[b].y * canvas.height); ctx.stroke();
    }
    hand.forEach((point,i) => {
      const tip = FINGERTIPS.includes(i);
      ctx.fillStyle = tip && isTipInside(point, roi, canvas.width, canvas.height) ? '#FF4A1C' : tip ? '#fff' : 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(point.x * canvas.width, point.y * canvas.height, tip ? 4 : 1.8, 0, Math.PI * 2); ctx.fill();
    });
  }
  ctx.strokeStyle = state.near ? '#FF4A1C' : '#fff'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(roi.x, roi.y, roi.r, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(roi.x + roi.r - 5, roi.y - 5, 10, 10);
  $('hand-status').textContent = state.label; $('hand-status').classList.toggle('near', state.near); $('hand-count').textContent = state.count;
}
function tick(now) {
  if (!active) return;
  try {
    if (video.readyState >= 2 && video.currentTime !== lastVideoTime && now - lastFrame >= 33) {
      hands = tracker.detectForVideo(video, now).landmarks.slice(0,2);
      lastVideoTime = video.currentTime; lastFrame = now; draw();
    }
  } catch (error) { camera.stop(); $('message').textContent = `Handherkenning niet beschikbaar: ${error.message}`; return; }
  raf = requestAnimationFrame(tick);
}
function point(event) {
  const bounds = canvas.getBoundingClientRect();
  return { x: (event.clientX - bounds.left) * canvas.width / bounds.width, y: (event.clientY - bounds.top) * canvas.height / bounds.height };
}
canvas.addEventListener('pointerdown', event => {
  if (!active) return;
  const p = point(event), hitSize = 18 * canvas.width / canvas.getBoundingClientRect().width;
  const resize = Math.hypot(p.x - roi.x - roi.r, p.y - roi.y) < hitSize;
  if (!resize && Math.hypot(p.x - roi.x, p.y - roi.y) > roi.r) return;
  drag = { resize, dx: p.x - roi.x, dy: p.y - roi.y }; canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (!drag || !active) return;
  const p = point(event);
  if (drag.resize) roi.r = Math.max(2, Math.min(Math.hypot(p.x - roi.x, p.y - roi.y), canvas.width / 2, canvas.height / 2));
  else { roi.x = p.x - drag.dx; roi.y = p.y - drag.dy; }
  roi.x = Math.max(roi.r, Math.min(canvas.width - roi.r, roi.x));
  roi.y = Math.max(roi.r, Math.min(canvas.height - roi.r, roi.y)); draw();
});
for (const name of ['pointerup','pointercancel','lostpointercapture']) canvas.addEventListener(name, () => { drag = null; });
$('capture').onclick = () => {
  if (!active) return;
  draw();
  canvas.toBlob(blob => { if (blob) download(blob, `test-04-${Date.now()}.png`); }, 'image/png');
};
window.addEventListener('pagehide', () => { tracker?.close(); tracker = null; trackerPromise = null; });
