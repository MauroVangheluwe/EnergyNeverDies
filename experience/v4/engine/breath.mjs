// Vooraf berekende analyse van Breath: kenmerken per 50 ms, onsets en passages.
const KEYS = ['sub', 'bass', 'mid', 'flux', 'rms', 'dens'];
const STATE_KEYS = ['temp', 'ambient', 'flow', 'electric', 'sparks', 'speed', 'turbulence'];
const TRANSITION = 14; // seconden: overgang tussen twee passages, gecentreerd op de gemeten grens

export class Breath {
  static async load(url) {
    const r = await fetch(url); if (!r.ok) throw Error('Analysebestand van Breath ontbreekt');
    return new Breath(await r.json());
  }
  constructor(data) {
    this.data = data; this.step = data.step; this.duration = data.duration;
    this.frames = Object.fromEntries(KEYS.map(k => [k, Uint8Array.from(data.frames[k])]));
    this.onsetTimes = Float32Array.from(data.onsets.map(o => o[0]));
    this.onsetStrength = Float32Array.from(data.onsets.map(o => o[1]));
    this.passages = data.passages;
    this.cursor = 0; this.lastTime = null;
  }
  /** Continue kenmerken op tijdstip t (0..1, lineair geïnterpoleerd). */
  sample(t) {
    const x = Math.max(0, t) / this.step, i = Math.floor(x), a = x - i, out = {};
    for (const k of KEYS) {
      const f = this.frames[k], v0 = f[Math.min(i, f.length - 1)], v1 = f[Math.min(i + 1, f.length - 1)];
      out[k] = (v0 + (v1 - v0) * a) / 255;
    }
    return out;
  }
  /** Ontwerpstaat van de passage, met vloeiende overgang naar de volgende. */
  state(t) {
    const P = this.passages; let i = 0;
    while (i + 1 < P.length && t >= P[i + 1].start) i++;
    const cur = P[i], next = P[i + 1], prev = P[i - 1];
    const s = {}; let name = cur.name, mixTo = null, w = 0;
    if (next && t > next.start - TRANSITION / 2) { mixTo = next; w = smooth((t - (next.start - TRANSITION / 2)) / TRANSITION); }
    else if (prev && t < cur.start + TRANSITION / 2) { mixTo = prev; w = 1 - smooth((t - (cur.start - TRANSITION / 2)) / TRANSITION); }
    for (const k of STATE_KEYS) s[k] = mixTo ? cur[k] + (mixTo[k] - cur[k]) * w : cur[k];
    // Begin en einde sluiten op elkaar aan voor de loop.
    const edge = Math.min(1, t / 4, (this.duration - t) / 4);
    s.fade = Math.max(0, edge);
    s.name = name; s.index = i;
    return s;
  }
  /** Nieuwe onsets sinds de vorige oproep (geen inhaalslag na zoeken of loop). */
  newOnsets(t) {
    const out = [];
    if (this.lastTime === null || t < this.lastTime || t - this.lastTime > 1) { this.cursor = lowerBound(this.onsetTimes, t); this.lastTime = t; return out; }
    while (this.cursor < this.onsetTimes.length && this.onsetTimes[this.cursor] <= t) {
      out.push(this.onsetStrength[this.cursor]); this.cursor++;
    }
    this.lastTime = t; return out;
  }
}
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
function lowerBound(a, v) { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; }
