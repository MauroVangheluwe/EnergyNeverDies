// Energy Never Dies V4 — beslislogica per detectiemethode.
// Eén gemeenschappelijke statusmachine: rust / aanraking / onzeker, met hysterese,
// timers en een trage adaptieve baseline die bevriest tijdens contact en onzekerheid.
import { InteractionDetector, DETECTION_PRESETS } from '../../../tests/05-interaction-trigger/detector.mjs';

export const STATES = { idle: 'Rust', touch: 'Aanraking', uncertain: 'Onzeker', calibrating: 'Kalibreren', none: 'Geen beeld' };

export const DEFAULTS = Object.freeze({
  zOn: 3.0,            // activatiedrempel (standaardafwijkingen boven de baseline)
  zOff: 1.5,           // loslaatdrempel
  onMs: 150,           // signaal moet zo lang boven zOn blijven
  offMs: 300,          // signaal moet zo lang onder zOff blijven
  smoothMs: 120,       // smoothing van de score
  baselineTauS: 120,   // tijdconstante van de automatische baseline
  calibrationMs: 5000, // korte kalibratie zonder aanraking
  sdFloor: 0,          // minimale spreiding per kenmerk (per methode overschreven)
  maxContactS: 60,     // na zo lang contact mag de baseline weer bijleren
  uncertainReleaseMs: 1000
});

class Envelope {
  constructor(p) { this.p = p; this.reset(); }
  reset() { this.touched = false; this.pendingOn = null; this.pendingOff = null; this.since = null; this.score = null; this.last = null; }
  step(raw, now) {
    const p = this.p, dt = this.last === null ? 0 : Math.max(0, now - this.last);
    if (this.last !== null && dt > 600) this.score = null;
    const a = this.score === null || !p.smoothMs ? 1 : 1 - Math.exp(-dt / p.smoothMs);
    this.score = this.score === null ? raw : this.score + a * (raw - this.score);
    this.last = now;
    let changed = false;
    if (!this.touched) {
      this.pendingOn = this.score >= p.zOn ? this.pendingOn ?? now : null;
      if (this.pendingOn !== null && now - this.pendingOn >= p.onMs) { this.touched = true; this.since = now; this.pendingOn = null; changed = true; }
    } else {
      this.pendingOff = this.score < p.zOff ? this.pendingOff ?? now : null;
      if (this.pendingOff !== null && now - this.pendingOff >= p.offMs) { this.touched = false; this.since = now; this.pendingOff = null; changed = true; }
    }
    return changed;
  }
}

/** Methode met één kenmerk, z-score t.o.v. een adaptieve baseline. */
export class AdaptiveMethod {
  constructor(id, label, describe, feature, params = {}) {
    this.id = id; this.label = label; this.describe = describe; this.feature = feature;
    this.p = { ...DEFAULTS, ...params };
    this.env = new Envelope(this.p);
    this.mean = null; this.var = null; this.cal = null; this.uncertainSince = null; this.lastValue = null; this.calibratedOnce = false;
  }
  setParams(p) { Object.assign(this.p, p); }
  calibrate(now) { this.cal = { start: now, values: [] }; this.env.reset(); }
  get calibrated() { return this.mean !== null; }
  update(f, now, ctx) {
    const v = f.valid ? this.feature(f, ctx) : null;
    this.lastValue = v;
    if (this.cal) {
      if (Number.isFinite(v)) this.cal.values.push(v);
      if (now - this.cal.start >= this.p.calibrationMs) {
        const vals = this.cal.values; this.cal = null;
        if (vals.length >= 10) {
          this.mean = vals.reduce((s, x) => s + x, 0) / vals.length;
          this.var = vals.reduce((s, x) => s + (x - this.mean) ** 2, 0) / vals.length;
          this.calibratedOnce = true;
        }
      }
      return this.result('calibrating', null, false);
    }
    if (!Number.isFinite(v)) {
      this.uncertainSince ??= now;
      let changed = false;
      if (this.env.touched && now - this.uncertainSince > this.p.uncertainReleaseMs) { this.env.touched = false; changed = true; }
      return this.result(f.valid ? 'uncertain' : 'uncertain', null, changed, f.reason || 'Geen meetbaar signaal');
    }
    this.uncertainSince = null;
    if (this.mean === null) { this.mean = v; this.var = 0; } // start zonder kalibratie: leert vanaf het eerste beeld
    const sd = Math.max(this.p.sdFloor, Math.sqrt(this.var));
    const z = sd > 0 ? (v - this.mean) / sd : 0;
    const changed = this.env.step(Math.max(0, z), now);
    // Baseline enkel bijleren in rust en zonder lopende activatie; na maxContactS toch weer bijleren.
    const longContact = this.env.touched && now - this.env.since > this.p.maxContactS * 1000;
    if ((!this.env.touched && this.env.pendingOn === null) || longContact) {
      const dt = ctx.dt ?? 1 / 15, a = 1 - Math.exp(-dt / this.p.baselineTauS);
      const d = v - this.mean; this.mean += a * d; this.var = (1 - a) * (this.var + a * d * d);
    }
    return this.result(this.env.touched ? 'touch' : 'idle', this.env.score, changed);
  }
  result(state, score, changed, reason = '') {
    return { id: this.id, state, score, on: this.p.zOn, off: this.p.zOff, changed, value: this.lastValue,
      baseline: this.mean, spread: this.var === null ? null : Math.sqrt(this.var), reason, touched: this.env.touched, calibrated: this.calibratedOnce };
  }
}

/** M0: ongewijzigde Test 05-detector (preset Stabiel), gevoed met dezelfde metingen als in V1–V3. */
export class LegacyMethod {
  constructor() {
    this.id = 'M0'; this.label = 'M0 · Huidig (Test 05)';
    this.describe = 'Absolute drempel 220 + sectorconcentratie, z-score t.o.v. statische kalibratie.';
    this.det = new InteractionDetector();
    this.det.setParameters(DETECTION_PRESETS.stable, 'stable');
    this.wasTouched = false;
  }
  setParams() {}
  calibrate(now) { this.det.calibrate(now); this.wasTouched = false; }
  get calibrated() { return this.det.phase === 'ready'; }
  update(f, now) {
    const snap = this.det.update({ concentration: f.C0 ?? NaN, brightness: f.brightPct0 }, now);
    const t = this.det.thresholds(), changed = snap.touched !== this.wasTouched; this.wasTouched = snap.touched;
    const state = snap.phase === 'calibrating' ? 'calibrating' : snap.phase !== 'ready' ? 'uncertain' : !snap.valid ? 'uncertain' : snap.touched ? 'touch' : 'idle';
    return { id: this.id, state, score: this.det.trace?.score ?? null, on: t.on, off: t.off, changed, value: f.C0,
      baseline: this.det.baseline?.concentration.mean ?? null, spread: this.det.baseline?.concentration.deviation ?? null,
      reason: snap.reason, touched: snap.touched, calibrated: snap.phase === 'ready' };
  }
}

/** M5: fusie — de score is het gemiddelde van de twee sterkste van M1, M2 en M3, zodat twee kenmerken akkoord moeten gaan. */
export class FusionMethod {
  constructor(sources, params = {}) {
    this.id = 'M5'; this.label = 'M5 · Fusie (M1 + M2 + M3)';
    this.describe = 'Twee van de drie onafhankelijke kenmerken moeten tegelijk stijgen.';
    this.sources = sources; this.p = { ...DEFAULTS, zOn: 2.5, zOff: 1.2, ...params }; this.env = new Envelope(this.p);
  }
  setParams(p) { Object.assign(this.p, p); }
  calibrate() { this.env.reset(); }
  get calibrated() { return this.sources.every(s => s.calibrated); }
  update(f, now, ctx) {
    const rs = this.sources.map(s => ctx.results[s.id]);
    if (rs.some(r => !r || r.state === 'calibrating')) return { id: this.id, state: 'calibrating', score: null, on: this.p.zOn, off: this.p.zOff, changed: false, touched: false };
    const zs = rs.filter(r => Number.isFinite(r.score)).map(r => Math.min(8, r.score)).sort((a, b) => b - a);
    if (zs.length < 2) {
      const changed = this.env.touched; this.env.touched = false;
      return { id: this.id, state: 'uncertain', score: null, on: this.p.zOn, off: this.p.zOff, changed, reason: 'Te weinig geldige kenmerken', touched: false };
    }
    const raw = (zs[0] + zs[1]) / 2, changed = this.env.step(raw, now);
    return { id: this.id, state: this.env.touched ? 'touch' : 'idle', score: this.env.score, on: this.p.zOn, off: this.p.zOff, changed, touched: this.env.touched, calibrated: rs.every(r => r.calibrated) };
  }
}

/** Temporele stabiliteit van de dominante richting (voor M3). */
export class DirectionHistory {
  constructor(windowMs = 500) { this.windowMs = windowMs; this.items = []; }
  push(theta, weight, now) {
    this.items.push({ theta, weight, now });
    while (this.items.length && now - this.items[0].now > this.windowMs) this.items.shift();
  }
  stability() {
    let x = 0, y = 0, w = 0;
    for (const it of this.items) { x += Math.cos(it.theta) * it.weight; y += Math.sin(it.theta) * it.weight; w += it.weight; }
    return w ? Math.hypot(x, y) / w : 0;
  }
  clear() { this.items = []; }
}

export function createMethods(params = {}) {
  const direction = new DirectionHistory(500);
  const m1 = new AdaptiveMethod('M1', 'M1 · Relatieve helderheid', 'Drempel = 97e percentiel binnen de bol i.p.v. 220; daarna sectorconcentratie.',
    f => f.C1, { sdFloor: 2, ...params.M1 });
  const m2 = new AdaptiveMethod('M2', 'M2 · Randcontact', 'Helderste segment aan de glasrand gedeeld door de mediaan van de rand.',
    f => f.rimRatio, { sdFloor: 0.05, ...params.M2 });
  const m3 = new AdaptiveMethod('M3', 'M3 · Stilstaande straal', 'Concentratie van de richting × stabiliteit van die richting over 0,5 s.',
    (f, ctx) => { direction.push(f.theta, Math.max(0.01, f.spatialR), ctx.now); return f.spatialR * direction.stability(); },
    { sdFloor: 0.03, ...params.M3 });
  const m4 = new AdaptiveMethod('M4', 'M4 · Kleurpoort', 'Alleen pixels in het plasmakleurbereik (HSV), daarna concentratie.',
    f => f.C4, { sdFloor: 2, ...params.M4 });
  const m5 = new FusionMethod([m1, m2, m3], params.M5);
  const list = [new LegacyMethod(), m1, m2, m3, m4, m5];
  return {
    list,
    calibrate(now) { direction.clear(); list.forEach(m => m.calibrate(now)); },
    setParams(id, p) { list.find(m => m.id === id)?.setParams(p); },
    update(f, now, dt) {
      const ctx = { now, dt, results: {} };
      for (const m of list) ctx.results[m.id] = m.update(f, now, ctx);
      return ctx.results;
    }
  };
}
