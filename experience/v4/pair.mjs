// Twee projectoren met twee vensters, elk op volledig scherm op zijn eigen projector.
// Chrome laat één venster niet over twee schermen lopen. Daarom:
//  - venster A (deze pagina) rekent het beeld één keer en toont projector A;
//  - venster B (mirror.html) krijgt elk frame een kopie van hetzelfde canvas (geen tweede renderer).
import { outputPlan } from './output-layout.mjs';

export const isPair = () => new URLSearchParams(location.search).has('pair');

/** Externe schermen (projectoren), van links naar rechts. */
export async function projectorScreens() {
  if (!('getScreenDetails' in window)) return [];
  try { const d = await window.getScreenDetails(); return d.screens.filter(s => !s.isInternal).sort((a, b) => a.left - b.left); }
  catch { return []; }
}

export class Pair {
  constructor(sourceCanvas) {
    this.source = sourceCanvas; this.win = null; this.ctx = null; this.canvas = null;
  }
  /** Moet vanuit een klik gebeuren: A op volledig scherm op projector 1, daarna venster B op projector 2. */
  async start() {
    const screens = await projectorScreens();
    const a = screens[0], b = screens[1];
    try { await document.documentElement.requestFullscreen(a ? { screen: a } : undefined); } catch {}
    if (b) this.open(b);
    return { a: !!a, b: !!b };
  }
  open(b) {
    const url = new URL('./mirror.html', location.href).href;
    this.win = window.open(url, 'env4-mirror', `popup,left=${b.left},top=${b.top},width=${b.width},height=${b.height}`);
    this.ctx = null;
  }
  get open_() { return !!this.win && !this.win.closed; }
  /** Direct na het renderen aanroepen (in dezelfde frame), anders is het WebGL-beeld al gewist. */
  copy(layout) {
    if (!this.win || this.win.closed) return;
    const doc = this.win.document, c = doc?.getElementById('c');
    if (!c) return;
    const w = Math.round(this.win.innerWidth * Math.min(this.win.devicePixelRatio || 1, 1.5)), h = Math.round(this.win.innerHeight * Math.min(this.win.devicePixelRatio || 1, 1.5));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; this.ctx = null; }
    this.ctx ??= c.getContext('2d', { alpha: false });
    const W = this.source.width, H = this.source.height, both = W / H > 2.6;
    let sx = 0, sw = W, fH = false, fV = false;
    if (both) { sx = W / 2; sw = W / 2; }                 // Continuous: rechterhelft is al juist gerenderd
    else {                                                 // Hetzelfde/gespiegeld: A is al gerenderd; B = A met eigen spiegeling
      const [pa, pb] = outputPlan(layout, 2 * W, H);
      fH = pa.flipH !== pb.flipH; fV = pa.flipV !== pb.flipV;
    }
    const ctx = this.ctx;
    ctx.setTransform(fH ? -1 : 1, 0, 0, fV ? -1 : 1, fH ? w : 0, fV ? h : 0);
    ctx.drawImage(this.source, sx, 0, sw, H, 0, 0, w, h);
  }
  close() { this.win?.close(); this.win = null; }
}
