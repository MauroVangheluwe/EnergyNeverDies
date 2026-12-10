// Human Energy: van aanraking naar een vloeiende energie-envelope.
// Snel op (≈150 ms), sterker naarmate het contact langer duurt, en langzaam uitdoven na loslaten.
export class HumanEnergy {
  constructor() { this.level = 0; this.contact = false; this.since = 0; this.x = 0; this.y = -0.15; this.tx = 0; this.ty = -0.15; this.count = 0; }
  setContact(on, now) {
    if (on === this.contact) return false;
    this.contact = on; this.since = now;
    if (on) this.count++;
    return true;
  }
  /** Richting op de bol (radialen, 0 = boven, met de klok mee) → plek in het beeld. */
  setDirection(theta, mirror = false) {
    if (!Number.isFinite(theta)) return;
    const s = mirror ? -1 : 1;
    this.tx = s * Math.sin(theta) * 0.55; this.ty = Math.cos(theta) * 0.45;
  }
  update(now, dt, settings) {
    const h = settings.human;
    let target = 0;
    if (h.enabled && this.contact) {
      const held = (now - this.since) / 1000;
      target = Math.min(1, 0.55 + 0.45 * Math.log1p(held) / Math.log(5)); // groeit tot ~4 s
    }
    const tau = target > this.level ? 0.15 : Math.max(0.2, h.decay / 3);   // ≈95% uitgedoofd na 'decay' seconden
    this.level += (target - this.level) * (1 - Math.exp(-dt / tau));
    if (this.level < 0.001 && !this.contact) this.level = 0;
    // Plek volgt de richting traag; zonder richting een rustige zweefbeweging rond het midden.
    const k = 1 - Math.exp(-dt / 0.35);
    this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k;
    return this.level * h.strength;
  }
}
