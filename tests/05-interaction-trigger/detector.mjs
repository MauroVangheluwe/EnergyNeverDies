export const DETECTION_PRESETS = Object.freeze({
  original: Object.freeze({ activationThreshold:1.853535, releaseThreshold:1.019444, smoothingMs:180, activationMs:200, releaseMs:250, calibrationMs:5000 }),
  experimental: Object.freeze({ activationThreshold:1.95, releaseThreshold:1.65, smoothingMs:180, activationMs:300, releaseMs:200, calibrationMs:5000 }),
  stable: Object.freeze({ activationThreshold:1.95, releaseThreshold:1.65, smoothingMs:180, activationMs:300, releaseMs:200, calibrationMs:15000 })
});
// Instelbare proefdetector; deze parameters zijn geen fysieke testresultaten.
export class InteractionDetector {
  constructor() {
    this.count = 0;
    this.sensitivity = 90;
    this.parameterMode = 'sensitivity';
    this.activationThreshold = 1.853535;
    this.releaseThreshold = 1.019444;
    this.smoothingMs = 180;
    this.activationMs = 200;
    this.releaseMs = 250;
    this.calibrationMs = 5000;
    this.invalidate();
  }
  clearSignal() {
    this.touched = false; this.smooth = null; this.lastTime = null;
    this.pendingOn = null; this.pendingOff = null; this.valid = false;
  }
  invalidate(reason = 'Kalibreer eerst zonder aanraking.') {
    this.phase = 'uncalibrated'; this.baseline = null; this.samples = [];
    this.calibrationStart = null; this.lastCalibrationSample = null;
    this.reason = reason; this.clearSignal();
  }
  calibrate(now) {
    this.invalidate(); this.phase = 'calibrating'; this.calibrationStart = now;
    this.attempts = 0; this.reason = '';
  }
  resetCounter() { this.count = 0; }
  setSensitivity(value) {
    if (this.parameterMode !== 'sensitivity' || !Number.isFinite(value)) return false;
    this.sensitivity = Math.max(1, Math.min(100, value));
    // Een wijziging mag geen reeds lopende wachttijd voltooien.
    this.pendingOn = null; this.pendingOff = null;
  }
  thresholds() {
    const on = this.parameterMode === 'sensitivity' ? 5 - (this.sensitivity - 1) / 99 * 3.5 : this.activationThreshold;
    const off = this.parameterMode === 'sensitivity' ? on * 0.55 : this.releaseThreshold;
    return { on, off, concentrationOn:on * 0.6,
      concentrationOff:this.parameterMode === 'sensitivity' ? on * 0.6 * 0.55 : off * 0.6 };
  }
  parameters() {
    const thresholds = this.thresholds();
    return { parameterMode:this.parameterMode, activationThreshold:thresholds.on, releaseThreshold:thresholds.off,
      concentrationActivationGate:thresholds.concentrationOn, concentrationReleaseGate:thresholds.concentrationOff,
      smoothingMs:this.smoothingMs, activationMs:this.activationMs, releaseMs:this.releaseMs, calibrationMs:this.calibrationMs };
  }
  setParameters(parameters, mode = 'manual') {
    if (!['sensitivity','original','experimental','stable','manual'].includes(mode)) return false;
    const keys = ['activationThreshold','releaseThreshold','smoothingMs','activationMs','releaseMs'];
    if (!keys.every(key => Number.isFinite(parameters[key]) && parameters[key] >= 0)) return false;
    const calibrationMs = parameters.calibrationMs ?? this.calibrationMs;
    if (!Number.isFinite(calibrationMs) || calibrationMs <= 0) return false;
    const calibrationChanged = calibrationMs !== this.calibrationMs;
    for (const key of keys) this[key] = parameters[key];
    this.calibrationMs = calibrationMs;
    this.parameterMode = mode; this.pendingOn = null; this.pendingOff = null;
    if (calibrationChanged) this.invalidate(`Kalibratieduur gewijzigd. Kalibreer ${this.calibrationMs / 1000} seconden zonder aanraking.`);
    return true;
  }
  snapshot(now) {
    return { phase: this.phase, touched: this.touched, count: this.count, valid: this.valid,
      remaining: this.phase === 'calibrating' ? Math.max(0, (this.calibrationMs - (now - this.calibrationStart)) / 1000) : 0,
      reason: this.reason };
  }
  update(measurement, now) {
    this.trace = null; // Alleen registreren; geen invloed op de detectiebeslissingen.
    const valid = Number.isFinite(measurement?.concentration) && Number.isFinite(measurement?.brightness);
    if (this.phase === 'calibrating') {
      if (this.lastCalibrationSample !== null && now - this.lastCalibrationSample > 500) {
        this.invalidate('Kalibratie onderbroken. Kalibreer opnieuw zonder aanraking.'); return this.snapshot(now);
      }
      this.lastCalibrationSample = now; this.attempts++;
      if (valid) this.samples.push(measurement);
      if (now - this.calibrationStart >= this.calibrationMs) {
        if (this.samples.length < 20 || this.samples.length / this.attempts < 0.8) {
          this.invalidate('Te weinig bruikbaar beeld. Controleer de selectie en kalibreer opnieuw.');
        } else {
          const stats = key => {
            const mean = this.samples.reduce((sum, item) => sum + item[key], 0) / this.samples.length;
            const deviation = Math.sqrt(this.samples.reduce((sum, item) => sum + (item[key] - mean) ** 2, 0) / this.samples.length);
            return { mean, deviation };
          };
          this.baseline = { concentration: stats('concentration'), brightness: stats('brightness') };
          this.samples = []; this.phase = 'ready'; this.reason = ''; this.clearSignal();
        }
      }
      return this.snapshot(now);
    }
    if (this.phase !== 'ready') return this.snapshot(now);
    if (!valid) {
      this.clearSignal(); this.reason = 'Geen bruikbaar signaal. Controleer de selectie.';
      return this.snapshot(now);
    }
    if (this.lastTime !== null && now - this.lastTime > 500) this.clearSignal();
    const dt = this.lastTime === null ? 0 : Math.max(0, now - this.lastTime);
    const alpha = this.smooth === null || this.smoothingMs === 0 ? 1 : 1 - Math.exp(-dt / this.smoothingMs);
    this.smooth = this.smooth === null ? { ...measurement } : {
      concentration: this.smooth.concentration + alpha * (measurement.concentration - this.smooth.concentration),
      brightness: this.smooth.brightness + alpha * (measurement.brightness - this.smooth.brightness)
    };
    this.lastTime = now; this.valid = true; this.reason = '';
    const c = Math.max(0, (this.smooth.concentration - this.baseline.concentration.mean) / Math.max(2, this.baseline.concentration.deviation));
    const b = Math.max(0, (this.smooth.brightness - this.baseline.brightness.mean) / Math.max(0.25, this.baseline.brightness.deviation));
    const combined = 0.8 * c + 0.2 * Math.min(3, b);
    const { on, off, concentrationOn, concentrationOff } = this.thresholds();
    // Observeer bestaande lokale variabelen. De ruwe score is uitsluitend een
    // CSV-projectie van dezelfde formule op de ongesmoothde invoer.
    const rawC = Math.max(0, (measurement.concentration - this.baseline.concentration.mean) / Math.max(2, this.baseline.concentration.deviation));
    const rawB = Math.max(0, (measurement.brightness - this.baseline.brightness.mean) / Math.max(0.25, this.baseline.brightness.deviation));
    this.trace = { dt, alpha, c, b, rawC, rawB, rawScore: 0.8 * rawC + 0.2 * Math.min(3, rawB),
      score: combined, on, off, concentrationOn, concentrationOff,
      pendingOnBefore: this.pendingOn, pendingOffBefore: this.pendingOff };

    if (!this.touched) {
      const candidate = c >= concentrationOn && combined >= on;
      this.pendingOn = candidate ? this.pendingOn ?? now : null;
      this.trace.candidate = candidate; this.trace.pendingOnChecked = this.pendingOn;
      this.trace.activationElapsed = this.pendingOn === null ? null : now - this.pendingOn;
      if (this.pendingOn !== null && now - this.pendingOn >= this.activationMs) {
        this.touched = true; this.count++; this.pendingOn = null; this.pendingOff = null;
      }
    } else {
      const release = c < concentrationOff || combined < off;
      this.pendingOff = release ? this.pendingOff ?? now : null;
      this.trace.release = release; this.trace.pendingOffChecked = this.pendingOff;
      this.trace.releaseElapsed = this.pendingOff === null ? null : now - this.pendingOff;
      if (this.pendingOff !== null && now - this.pendingOff >= this.releaseMs) {
        this.touched = false; this.pendingOff = null;
      }
    }
    return this.snapshot(now);
  }
}
