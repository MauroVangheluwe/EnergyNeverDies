// Plasmaboldetectie in de output: dezelfde camera-instellingen, cirkel en worker als het Detection Lab.
// Valt de camera weg, dan loopt de installatie gewoon verder zonder interactie.
export class DetectionClient {
  constructor(onResult) {
    this.onResult = onResult;
    this.video = Object.assign(document.createElement('video'), { muted: true, playsInline: true });
    Object.assign(this.video.style, { position: 'fixed', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', left: '0', top: '0' });
    document.body.append(this.video);
    this.worker = new Worker(new URL('../detection/worker.mjs', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }) => { if (data.type === 'result') { this.busy = false; this.last = data; this.lastAt = performance.now(); this.onResult(data); } };
    this.status = 'Camera uit'; this.stream = null; this.busy = false; this.timer = null; this.wanted = false; this.lastAt = 0;
    navigator.mediaDevices?.addEventListener?.('devicechange', () => { if (this.wanted && !this.stream) setTimeout(() => this.start().catch(() => {}), 1000); });
  }
  roi() { try { return { cx: 0.5, cy: 0.5, r: 0.2, excl: 0.19, ex: 0, ey: 0, ...JSON.parse(localStorage.getItem('env4-lab-roi')) }; } catch { return { cx: 0.5, cy: 0.5, r: 0.2, excl: 0.19, ex: 0, ey: 0 }; } }
  exclOptions() { const r = this.roi(); return { exclusion: r.excl, exclX: r.ex || 0, exclY: r.ey || 0 }; }
  /** Kies de camera: eerst de Dell, dan de camera die in het Detection Lab gekozen werd, dan een externe. */
  async pickCamera() {
    const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    const dell = cams.find(d => /dell|wb7022|ultrasharp/i.test(d.label));
    const saved = cams.find(d => d.deviceId === localStorage.getItem('env4-lab-camera'));
    const external = cams.find(d => d.label && !/facetime|built-in|ingebouwd/i.test(d.label));
    return (dell || saved || external)?.deviceId;
  }
  reason(e) {
    const n = e?.name || '';
    if (n === 'NotReadableError' || n === 'TrackStartError') return 'Camera bezet door ander programma';
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Geen toestemming voor camera';
    if (n === 'NotFoundError' || n === 'OverconstrainedError') return 'Camera niet gevonden';
    return 'Camera niet beschikbaar';
  }
  async start() {
    this.wanted = true;
    if (this.stream) return;
    const open = id => navigator.mediaDevices.getUserMedia({ audio: false, video: {
      deviceId: id ? { exact: id } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    try {
      let id = await this.pickCamera();
      try { this.stream = await open(id); }
      catch (e) { if (!id) throw e; this.stream = await open(undefined); }
      // Labels zijn pas zichtbaar na toestemming: kreeg je de ingebouwde camera, probeer dan alsnog de Dell.
      const label = this.stream.getVideoTracks()[0]?.label || '';
      if (!/dell|wb7022|ultrasharp/i.test(label)) {
        const dell = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'videoinput' && /dell|wb7022|ultrasharp/i.test(d.label));
        if (dell) { this.stream.getTracks().forEach(t => t.stop()); this.stream = await open(dell.deviceId); }
      }
    } catch (e) { this.status = this.reason(e); this.stream = null; return; }
    const track = this.stream.getVideoTracks()[0];
    track.addEventListener('ended', () => { this.stream = null; this.status = 'Camera losgekoppeld'; });
    this.video.srcObject = this.stream; await this.video.play().catch(() => {});
    this.worker.postMessage({ type: 'options', options: this.exclOptions() });
    this.status = /dell|wb7022|ultrasharp/i.test(track.label) ? 'Dell aan' : 'Camera aan (geen Dell)'; this.loop();
    // Belichting vastzetten (indien gevraagd) en daarna automatisch kalibreren. Niet aanraken tijdens de eerste ~15 s.
    setTimeout(() => this.recalibrate(), 1000);
  }
  stop() { this.wanted = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; clearTimeout(this.timer); this.status = 'Camera uit'; }
  /** Dashboard vraagt een voorbeeld: de volgende 5 s camerabeeld en detectiebeeld meesturen. */
  wantPreview(method) {
    if (method !== this.pvMethod) { this.pvMethod = method; this.worker.postMessage({ type: 'options', options: { ...this.exclOptions(), view: method } }); }
    this.previewUntil = performance.now() + 5000;
  }
  /** Cirkel aangepast in het Detection Lab (zelfde browser): meteen overnemen. */
  roiChanged() { this.worker.postMessage({ type: 'options', options: this.exclOptions() }); }
  calibrate() { this.worker.postMessage({ type: 'calibrate', now: performance.now() }); this.calibratedAt = Date.now(); }
  /** Eerst de belichting opnieuw laten instellen en vastzetten (als dat aan staat), dan kalibreren. */
  async recalibrate() {
    if (!this.stream) return;
    await this.lockExposure(this.lockWanted !== false);
    if (this.stream) this.calibrate();
  }
  /** Belichting en witbalans: even automatisch laten instellen op het licht van nu, dan vastzetten.
   *  Zo schommelt de camera niet meer mee met de projectie op muren en plafond. */
  async lockExposure(on = true) {
    const t = this.stream?.getVideoTracks()[0];
    const c = t?.getCapabilities?.() || {};
    const canExp = c.exposureMode?.includes?.('manual'), canWb = c.whiteBalanceMode?.includes?.('manual');
    this.caps = Object.keys(c).filter(k => /exposure|white|brightness|iso/i.test(k)).join(', ') || 'geen';
    const auto = {};
    if (c.exposureMode?.includes?.('continuous')) auto.exposureMode = 'continuous';
    if (c.whiteBalanceMode?.includes?.('continuous')) auto.whiteBalanceMode = 'continuous';
    try {
      if (Object.keys(auto).length) await t.applyConstraints({ advanced: [auto] });
      if (!on) { this.exposure = 'automatisch'; return; }
      await new Promise(r => setTimeout(r, 1500));          // laten bijstellen op het huidige licht
      const s = t.getSettings(), lock = {}, f = Math.min(1.5, Math.max(0.05, this.exposureFactor ?? 0.5));
      // 'Camera-helderheid': de automatische belichting × factor. Lager = donkerder beeld, scherpere stralen.
      if (canExp) {
        lock.exposureMode = 'manual';
        if (Number.isFinite(s.exposureTime) && c.exposureTime) lock.exposureTime = Math.max(c.exposureTime.min, Math.min(c.exposureTime.max, s.exposureTime * f));
      } else if (c.exposureCompensation && Number.isFinite(c.exposureCompensation.min)) {
        const ec = c.exposureCompensation; lock.exposureCompensation = ec.min + (ec.max - ec.min) * Math.min(1, f / 2 + 0.25);
      } else if (c.brightness && Number.isFinite(c.brightness.min)) {
        const b = c.brightness; lock.brightness = b.min + (b.max - b.min) * Math.min(1, f);
      }
      if (canWb) { lock.whiteBalanceMode = 'manual'; if (Number.isFinite(s.colorTemperature)) lock.colorTemperature = s.colorTemperature; }
      if (!Object.keys(lock).length) { this.exposure = 'niet instelbaar'; return; }
      await t.applyConstraints({ advanced: [lock] });
      const after = t.getSettings();
      this.exposure = canExp ? (after.exposureMode === 'manual' ? `vast ×${f.toFixed(2)}` : 'niet gelukt')
        : lock.exposureCompensation !== undefined ? `compensatie ${(+after.exposureCompensation).toFixed?.(1)}`
        : lock.brightness !== undefined ? `helderheid ${after.brightness}` : 'witbalans vast';
    } catch (e) { this.exposure = 'niet gelukt (' + (e?.name || 'fout') + ')'; }
  }
  loop() {
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      this.loop();
      if (!this.stream || this.busy || this.video.readyState < 2) return;
      const r = this.roi(), vw = this.video.videoWidth, vh = this.video.videoHeight, side = r.r * 2 * vh;
      this.busy = true;
      try {
        const bitmap = await createImageBitmap(this.video, r.cx * vw - side / 2, r.cy * vh - side / 2, side, side, { resizeWidth: 160, resizeHeight: 160, resizeQuality: 'medium' });
        // Voorbeeld voor het dashboard (camerabeeld + detectiebeeld), alleen zolang het dashboard erom vraagt.
        const preview = this.previewUntil > performance.now() && (this.pv = (this.pv || 0) + 1) % 3 === 0;
        if (preview) {
          this.pc ??= Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
          const g = this.pc.getContext('2d', { willReadFrequently: true });
          g.drawImage(bitmap, 0, 0); this.previewImg = g.getImageData(0, 0, 160, 160).data;
        }
        this.worker.postMessage({ type: 'frame', bitmap, now: performance.now(), wantMask: preview, wantRays: true }, [bitmap]);
      } catch { this.busy = false; }
    }, 1000 / 15);
  }
  /** Is er recent een geldig resultaat? Zo niet, dan geen aanraking. */
  get fresh() { return performance.now() - this.lastAt < 700; }
}
