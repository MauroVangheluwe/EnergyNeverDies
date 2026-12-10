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
  roi() { try { return { cx: 0.5, cy: 0.5, r: 0.2, excl: 0.19, ...JSON.parse(localStorage.getItem('env4-lab-roi')) }; } catch { return { cx: 0.5, cy: 0.5, r: 0.2, excl: 0.19 }; } }
  async start() {
    this.wanted = true;
    if (this.stream) return;
    const deviceId = localStorage.getItem('env4-lab-camera');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: {
        deviceId: deviceId ? { ideal: deviceId } : undefined, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
    } catch (e) { this.status = 'Camera niet beschikbaar'; this.stream = null; return; }
    const track = this.stream.getVideoTracks()[0];
    track.addEventListener('ended', () => { this.stream = null; this.status = 'Camera losgekoppeld'; });
    this.video.srcObject = this.stream; await this.video.play().catch(() => {});
    this.worker.postMessage({ type: 'options', options: { exclusion: this.roi().excl } });
    this.status = 'Camera aan'; this.loop();
    // Automatisch kalibreren kort na het starten (niet aanraken tijdens de eerste ~15 s).
    setTimeout(() => { if (this.stream) { this.calibrate(); this.calibratedAt = Date.now(); } }, 1500);
  }
  stop() { this.wanted = false; this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; clearTimeout(this.timer); this.status = 'Camera uit'; }
  calibrate() { this.worker.postMessage({ type: 'calibrate', now: performance.now() }); }
  loop() {
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      this.loop();
      if (!this.stream || this.busy || this.video.readyState < 2) return;
      const r = this.roi(), vw = this.video.videoWidth, vh = this.video.videoHeight, side = r.r * 2 * vh;
      this.busy = true;
      try {
        const bitmap = await createImageBitmap(this.video, r.cx * vw - side / 2, r.cy * vh - side / 2, side, side, { resizeWidth: 160, resizeHeight: 160, resizeQuality: 'medium' });
        this.worker.postMessage({ type: 'frame', bitmap, now: performance.now(), wantMask: false, wantRays: true }, [bitmap]);
      } catch { this.busy = false; }
    }, 1000 / 15);
  }
  /** Is er recent een geldig resultaat? Zo niet, dan geen aanraking. */
  get fresh() { return performance.now() - this.lastAt < 700; }
}
