// Human Energy: van aanraking naar een vloeiende energie-envelope.
// Snel op (≈150 ms), sterker naarmate het contact langer duurt, en langzaam uitdoven na loslaten.
export class HumanEnergy {
  constructor() { this.level = 0; this.contact = false; this.since = 0; this.x = 0; this.y = -0.15; this.tx = 0; this.ty = -0.15; this.count = 0; }
  setContact(on, now) {
    if (on === this.contact) return false;
    this.contact = on; this.since = now;
    if (on) { this.count++; this.x = this.tx; this.y = this.ty; } // meteen op de plek van de vinger, niet erheen glijden
    return true;
  }
  /** Richting op de bol (radialen, 0 = boven, met de klok mee) → plek in het beeld. */
  /** Plek van de vlek = het uiteinde van de straal: het punt op de glasrand in de richting van de aanraking,
   *  op dezelfde plek en schaal als de stralen uit de bol in het midden van het beeld (R = straal van die bol). */
  setDirection(theta, mirror = false, R = 0.83) {
    if (!Number.isFinite(theta)) return;
    const s = mirror ? -1 : 1;
    this.tx = s * Math.sin(theta) * R; this.ty = Math.cos(theta) * R;
  }
  update(now, dt, settings) {
    const h = settings.human;
    if (h.enabled && this.contact) {
      const held = (now - this.since) / 1000;
      const target = Math.min(1, 0.55 + 0.45 * Math.log1p(held) / Math.log(5)); // groeit tot ~4 s
      this.level += (target - this.level) * (1 - Math.exp(-dt / 0.15));       // snel op (≈150 ms)
      this.fadeFrom = null;
    } else if (this.level > 0) {
      // Uitdoven in precies 'decay' seconden, hoe lang er ook vastgehouden werd: van het niveau bij het
      // loslaten zacht naar nul (traag begin, traag einde). Voorheen duurde het langer na een lange aanraking.
      if (this.fadeFrom == null) { this.fadeFrom = this.level; this.fadeAt = now; }
      const x = Math.min(1, (now - this.fadeAt) / 1000 / Math.max(0.2, h.decay));
      this.level = this.fadeFrom * 0.5 * (1 + Math.cos(Math.PI * x));
      if (x >= 1) { this.level = 0; this.fadeFrom = null; }
    }
    // Plek volgt de richting traag; zonder richting een rustige zweefbeweging rond het midden.
    // Alleen meebewegen tijdens het aanraken; na het loslaten dooft de vlek uit op de laatste plek.
    if (this.contact) { const k = 1 - Math.exp(-dt / 0.35); this.x += (this.tx - this.x) * k; this.y += (this.ty - this.y) * k; }
    return this.level * h.strength;
  }
}
