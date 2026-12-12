// Energy Never Dies V4 — beeldkenmerken van de plasmabol.
// Puur rekenwerk (geen DOM): draait in de detectieworker en in node-tests.
// Invoer: een vierkante RGBA-uitsnede van de ROI (N x N), de bol gecentreerd.

const SECTORS = 8;
const RIM_BINS = 32;

/** Vaste maskers per (N, uitsluitingsverhouding). Eén keer berekend, daarna hergebruikt. */
// ex, ey: verschuiving van het binnenste cirkeltje (de elektrode) t.o.v. het middelpunt, als fractie van de straal.
// Hoeken en sectoren worden vanuit dat punt gemeten: de stralen vertrekken vanuit de elektrode.
export function createGeometry(N, exclusion = 0.19, rimInner = 0.78, rimOuter = 0.98, ex = 0, ey = 0) {
  const c = N / 2, R = N / 2 - 0.5;
  const size = N * N;
  const inCircle = new Uint8Array(size);
  const inAnnulus = new Uint8Array(size);   // binnen de bol, buiten de centrale uitsluiting
  const sector0 = new Int8Array(size).fill(-1);
  const sector1 = new Int8Array(size).fill(-1);
  const rimBin = new Int8Array(size).fill(-1);
  const cosA = new Float32Array(size), sinA = new Float32Array(size);
  let circleCount = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, dx = x + 0.5 - c, dy = y + 0.5 - c, r = Math.hypot(dx, dy) / R;
    if (r > 1) continue;
    inCircle[i] = 1; circleCount++;
    // Hoek met de klok mee vanaf bovenaan (zoals Test 03/05).
    const ddx = dx - ex * R, ddy = dy - ey * R, rE = Math.hypot(ddx, ddy) / R; // t.o.v. de elektrode
    let a = Math.atan2(ddx, -ddy); if (a < 0) a += Math.PI * 2;
    cosA[i] = Math.sin(a); sinA[i] = -Math.cos(a); // eenheidsvector in beeldrichting (x, y)
    if (rE >= exclusion) {
      inAnnulus[i] = 1;
      sector0[i] = Math.floor(a / (Math.PI * 2 / SECTORS)) % SECTORS;
      sector1[i] = Math.floor(((a - Math.PI / SECTORS + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / SECTORS)) % SECTORS;
    }
    if (r >= rimInner && r <= rimOuter) rimBin[i] = Math.floor(a / (Math.PI * 2 / RIM_BINS)) % RIM_BINS;
  }
  return { N, exclusion, ex, ey, inCircle, inAnnulus, sector0, sector1, rimBin, cosA, sinA, circleCount };
}

/** Concentratiescore uit Test 03/05: 100 × (8 Σp² − 1) / 7, met p = genormaliseerde sectorpercentages. */
export function concentration(counts, bright) {
  let sum = 0; const pct = new Array(SECTORS);
  for (let s = 0; s < SECTORS; s++) { pct[s] = counts[s] ? 100 * bright[s] / counts[s] : 0; sum += pct[s]; }
  if (!sum) return { score: null, dominant: null };
  let sq = 0, best = -1, bestP = -1, tie = false;
  for (let s = 0; s < SECTORS; s++) {
    const p = pct[s] / sum; sq += p * p;
    if (p > bestP + 1e-10) { bestP = p; best = s; tie = false; } else if (Math.abs(p - bestP) <= 1e-10) tie = true;
  }
  return { score: Math.max(0, Math.min(100, 100 * (8 * sq - 1) / 7)), dominant: tie ? null : best };
}

function bestOfGrids(g, isBright) {
  const n0 = new Array(SECTORS).fill(0), b0 = new Array(SECTORS).fill(0), n1 = new Array(SECTORS).fill(0), b1 = new Array(SECTORS).fill(0);
  for (let i = 0; i < g.sector0.length; i++) {
    const s0 = g.sector0[i]; if (s0 < 0) continue;
    const s1 = g.sector1[i], br = isBright(i);
    n0[s0]++; n1[s1]++; if (br) { b0[s0]++; b1[s1]++; }
  }
  const a = concentration(n0, b0), b = concentration(n1, b1);
  if (a.score === null && b.score === null) return { score: null, dominant: null, grid: null };
  return (b.score ?? -1) > (a.score ?? -1) ? { ...b, grid: 1 } : { ...a, grid: 0 };
}

function rgbToHsv(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  let h = 0;
  if (d) {
    if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return [h, max ? d / max : 0, max / 255];
}

/**
 * Alle kenmerken voor alle methodes op hetzelfde frame.
 * opts: { absThreshold:220, relPercentile:0.97, relMin:40, hue:[200,350], satMin:0.3, valMin:0.25 }
 */
export function computeFeatures(rgba, g, opts = {}) {
  const { absThreshold = 220, relPercentile = 0.97, relMin = 40, hue = [200, 350], satMin = 0.3, valMin = 0.25 } = opts;
  const size = g.N * g.N, Y = new Float32Array(size), hist = new Uint32Array(256);
  let sumY = 0, maxY = 0, sat = 0, annulusCount = 0;
  for (let i = 0; i < size; i++) {
    if (!g.inCircle[i]) continue;
    const o = i * 4, y = 0.2126 * rgba[o] + 0.7152 * rgba[o + 1] + 0.0722 * rgba[o + 2];
    Y[i] = y; sumY += y; if (y > maxY) maxY = y; if (y >= 250) sat++;
    if (g.inAnnulus[i]) { hist[Math.min(255, y | 0)]++; annulusCount++; }
  }
  const meanY = sumY / g.circleCount, satFrac = sat / g.circleCount;

  // M0 — absolute drempel (bestaande methode).
  let bright0 = 0; for (let i = 0; i < size; i++) if (g.inCircle[i] && Y[i] > absThreshold) bright0++;
  const brightPct0 = 100 * bright0 / g.circleCount;
  const c0 = bestOfGrids(g, i => Y[i] > absThreshold);

  // M1 — relatieve drempel: percentiel binnen de ring, met een ondergrens tegen ruis in het donker.
  let target = annulusCount * relPercentile, acc = 0, T1 = 255;
  for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) { T1 = v; break; } }
  T1 = Math.max(T1, relMin);
  const c1 = bestOfGrids(g, i => Y[i] > T1);

  // M2 — randcontact: helderste hoeksegment aan de glasrand t.o.v. de mediaan van de rand.
  const rimSum = new Float64Array(RIM_BINS), rimN = new Uint32Array(RIM_BINS);
  for (let i = 0; i < size; i++) { const b = g.rimBin[i]; if (b >= 0) { rimSum[b] += Y[i]; rimN[b]++; } }
  const rim = Array.from(rimSum, (s, b) => rimN[b] ? s / rimN[b] : 0);
  const sorted = [...rim].sort((a, b) => a - b), median = sorted[RIM_BINS >> 1];
  let rimMax = -1, rimArg = 0; rim.forEach((v, b) => { if (v > rimMax) { rimMax = v; rimArg = b; } });
  const rimRatio = (rimMax + 4) / (median + 4);
  const rimAngle = (rimArg + 0.5) / RIM_BINS * Math.PI * 2;

  // M3-basis — ruimtelijke richting van de heldere pixels (gewogen eenheidsvectoren).
  let vx = 0, vy = 0, w = 0;
  for (let i = 0; i < size; i++) {
    if (!g.inAnnulus[i] || Y[i] <= T1) continue;
    const k = Y[i] - T1; vx += g.cosA[i] * k; vy += g.sinA[i] * k; w += k;
  }
  const spatialR = w ? Math.hypot(vx, vy) / w : 0;
  let theta = Math.atan2(vx, -vy); if (theta < 0) theta += Math.PI * 2;

  // M4 — kleurpoort: enkel pixels in het plasmakleurbereik.
  const gated = new Uint8Array(size); let gatedCount = 0;
  const inHue = h => hue[0] <= hue[1] ? h >= hue[0] && h <= hue[1] : h >= hue[0] || h <= hue[1];
  for (let i = 0; i < size; i++) {
    if (!g.inAnnulus[i]) continue;
    const o = i * 4, [h, s, v] = rgbToHsv(rgba[o], rgba[o + 1], rgba[o + 2]);
    if (s >= satMin && v >= valMin && inHue(h)) { gated[i] = 1; gatedCount++; }
  }
  const c4 = gatedCount >= 20 ? bestOfGrids(g, i => gated[i] === 1 && Y[i] > T1 * 0.8) : { score: null, dominant: null };

  const tooDark = maxY < 25, overexposed = satFrac > 0.35;
  return {
    meanY, maxY, satFrac, valid: !tooDark && !overexposed,
    reason: tooDark ? 'Beeld te donker (bol uit of belichting te laag)' : overexposed ? 'Overbelicht (belichting te hoog)' : '',
    brightPct0, C0: c0.score, dominant0: c0.dominant,
    T1, C1: c1.score, dominant1: c1.dominant,
    rimRatio, rimAngle,
    spatialR, theta,
    C4: c4.score, gatedFrac: annulusCount ? gatedCount / annulusCount : 0,
    _Y: Y, _T1: T1, _gated: gated
  };
}

/** Maskerbeeld voor de preview (wit = meetellende pixels) per methode. */
export function maskImage(f, g, method, absThreshold = 220) {
  const N = g.N, out = new Uint8ClampedArray(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    let on = 0, dim = 0;
    if (g.inCircle[i]) {
      if (method === 'M0') on = f._Y[i] > absThreshold;
      else if (method === 'M4') on = f._gated[i] && f._Y[i] > f._T1 * 0.8;
      else if (method === 'M2') on = g.rimBin[i] >= 0 && f._Y[i] > f._T1;
      else on = g.inAnnulus[i] && f._Y[i] > f._T1;
      dim = g.inAnnulus[i] ? 28 : 10;
    }
    const o = i * 4, v = on ? 255 : dim;
    out[o] = v; out[o + 1] = on ? 255 : dim; out[o + 2] = v; out[o + 3] = 255;
  }
  return out;
}
