// Detectieworker: alle beeldanalyse buiten de hoofdthread.
// Ontvangt een verkleinde ROI-uitsnede (ImageBitmap), berekent alle methodes en stuurt resultaten terug.
import { createGeometry, computeFeatures, maskImage } from './features.mjs';
import { createMethods } from './methods.mjs';

let geometry = null, canvas = null, ctx = null, methods = createMethods(), lastNow = null;
let options = { N: 160, exclusion: 0.19, absThreshold: 220, relPercentile: 0.97, relMin: 40, hue: [200, 350], satMin: 0.3, valMin: 0.25, view: 'M1' };

function ensure(N) {
  const ex = options.exclX || 0, ey = options.exclY || 0;
  if (!geometry || geometry.N !== N || geometry.exclusion !== options.exclusion || geometry.ex !== ex || geometry.ey !== ey)
    geometry = createGeometry(N, options.exclusion, undefined, undefined, ex, ey);
  if (!canvas || canvas.width !== N) { canvas = new OffscreenCanvas(N, N); ctx = canvas.getContext('2d', { willReadFrequently: true }); }
}

onmessage = ({ data }) => {
  if (data.type === 'options') { options = { ...options, ...data.options }; geometry = null; return; }
  if (data.type === 'calibrate') { methods.calibrate(data.now); return; }
  if (data.type === 'params') { methods.setParams(data.id, data.params); return; }
  if (data.type === 'reset') { methods = createMethods(); lastNow = null; return; }
  if (data.type !== 'frame') return;
  const started = performance.now();
  const { bitmap, now } = data, N = bitmap.width;
  ensure(N);
  ctx.clearRect(0, 0, N, N);
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const rgba = ctx.getImageData(0, 0, N, N).data;
  const f = computeFeatures(rgba, geometry, options);
  const dt = lastNow === null ? 1 / 15 : Math.min(1, (now - lastNow) / 1000); lastNow = now;
  const results = methods.update(f, now, dt);
  let mask = null;
  if (data.wantMask) mask = maskImage(f, geometry, options.view, options.absThreshold);
  const rays = data.wantRays ? rayImage(f, geometry, 160) : null;
  const { _Y, _T1, _gated, ...features } = f;
  const transfer = []; if (mask) transfer.push(mask.buffer); if (rays) transfer.push(rays.buffer);
  postMessage({ type: 'result', now, features, results, mask, rays, raysN: 160, N, ms: performance.now() - started }, transfer);
};

/** Stralenbeeld voor de projectie: de heldere plasmastralen in de bol, verkleind tot M×M (0–255).
 *  Relatief t.o.v. de bol zelf (percentielen), zodat het werkt bij elk licht. Geen camerabeeld, enkel helderheid. */
function rayImage(f, g, M) {
  const N = g.N, Y = f._Y, hist = new Uint32Array(256); let n = 0;
  for (let i = 0; i < N * N; i++) if (g.inCircle[i]) { hist[Math.min(255, Y[i] | 0)]++; n++; }
  const pct = q => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n * q) return v; } return 255; };
  const lo = pct(0.6), hi = Math.max(lo + 12, pct(0.995));
  const out = new Uint8Array(M * M), k = N / M;
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    let s = 0, c = 0;
    for (let yy = 0; yy < k; yy++) for (let xx = 0; xx < k; xx++) { const i = (y * k + yy) * N + x * k + xx; if (g.inCircle[i]) { s += Y[i]; c++; } }
    if (!c) continue;
    const v = Math.max(0, Math.min(1, (s / c - lo) / (hi - lo)));
    out[y * M + x] = Math.round(255 * v * v);   // kwadratisch: alleen de stralen blijven echt over
  }
  return out;
}
