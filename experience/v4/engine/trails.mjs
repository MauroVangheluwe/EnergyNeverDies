// Kleurgloed van telefoons. Elke bezoeker tekent met zijn vinger; op dezelfde plek in de projectie kleuren de
// bestaande lagen zacht in zijn kleur. Het spoor drijft mee met het veld, valt na een paar seconden uiteen in
// enkele partikels en dooft dan uit.
// Vloeiend ondanks het netwerk: elk punt draagt zijn eigen tijd (ms sinds het begin van de streep) en wordt met
// een kleine vertraging afgespeeld, zodat schokken in de verbinding niet zichtbaar zijn.
const DELAY = 180;          // ms afspeelvertraging (vangt haperingen in de verbinding op)
const LINE_LIFE = 10;       // s tot de lijn zelf weg is
const TAU = 3.2;            // s: hoe snel de lijn uitdooft (lang en zacht)
const MAX_POINTS = 6000;    // bovengrens over alle bezoekers samen
const MAX_PARTICLES = 700;
const HEX = /^#[0-9a-f]{6}$/i;

export class Trails {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.strokes = new Map();   // sleutel id:streep → { c, pts: [{x, y, t, spawn}], id, t0 }
    this.particles = [];        // { x, y, vx, vy, born, life, c, r }
    this.points = 0; this.empty = true;
  }
  /** Bericht van een telefoon: { id, c, s, p: [[x, y, ms], ...], e }. Coördinaten 0–1, oorsprong linksboven. */
  add(m, now = performance.now()) {
    if (!m || typeof m.id !== 'string' || !Array.isArray(m.p)) return;
    const key = `${m.id.slice(0, 16)}:${m.s | 0}`, c = HEX.test(m.c) ? m.c : '#5AA8FF';
    let s = this.strokes.get(key);
    const pts = m.p.slice(0, 80).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]));
    if (!pts.length) return;
    if (!s) {
      const first = Number.isFinite(pts[0][2]) ? pts[0][2] : 0;
      s = { c, pts: [], id: m.id, t0: now + DELAY - first, lastMs: -1 };
      this.strokes.set(key, s);
    }
    pts.forEach(([x, y, ms], i) => {
      // Oudere telefoonpagina zonder tijd: verdeel de punten over 50 ms.
      if (!Number.isFinite(ms)) ms = (s.lastMs < 0 ? 0 : s.lastMs) + (i + 1) * (50 / pts.length);
      if (ms <= s.lastMs) return; s.lastMs = ms;
      // Kwam het pakket te laat (trage verbinding), dan niet in het verleden plaatsen maar meteen tonen.
      const t = Math.max(s.t0 + ms, now - 40);
      s.pts.push({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), t,
        spawn: Math.random() < 0.3 ? 1.5 + Math.random() * 3.5 : -1 }); // sommige punten worden later een partikel
    });
    this.points += pts.length;
    while (this.points > MAX_POINTS && this.strokes.size) { const [k, v] = this.strokes.entries().next().value; this.points -= v.pts.length; this.strokes.delete(k); }
  }
  /** Aantal verschillende telefoons dat de laatste 3 s tekende. */
  activeCount(now = performance.now()) {
    const ids = new Set();
    for (const s of this.strokes.values()) { const p = s.pts.at(-1); if (p && now - p.t < 3000) ids.add(s.id); }
    return ids.size;
  }
  /** Plek (0–1) van een punt: het spoor drijft met de leeftijd langzaam mee met het veld. */
  drift(x, y, age, time) {
    return [x + age * 0.010 + Math.sin(y * 6 + time * 0.4) * 0.004 * age,
            y - age * 0.006 + Math.cos(x * 5 + time * 0.3) * 0.004 * age];
  }
  /** Tekent alles opnieuw (geen opstapeling, dus geen restgloed). Geeft false als er niets te tonen is. */
  draw(now, aspect, time, dt = 1 / 60) {
    if (!this.strokes.size && !this.particles.length) { if (this.empty) return false; this.empty = true; }
    else this.empty = false;
    const H = 180, W = Math.max(180, Math.round(H * aspect)), c = this.canvas, g = this.ctx;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'butt'; g.lineJoin = 'round';

    // 1 · Lijnen: zacht en vaag, afgevlakt met curves door de middens van de stukken.
    g.filter = 'blur(6px)'; g.lineWidth = 18;
    for (const [key, s] of this.strokes) {
      let cut = 0; while (cut < s.pts.length && (now - s.pts[cut].t) / 1000 > LINE_LIFE) cut++;
      if (cut) { s.pts.splice(0, cut); this.points -= cut; }
      if (!s.pts.length) { this.strokes.delete(key); continue; }
      g.strokeStyle = s.c;
      // Alleen punten die al 'afgespeeld' zijn.
      let n = 0; while (n < s.pts.length && s.pts[n].t <= now) n++;
      const P = [];
      for (let i = 0; i < n; i++) {
        const q = s.pts[i], age = (now - q.t) / 1000;
        if (q.spawn > 0 && age >= q.spawn) { this.spawn(q, age, time, s.c, now); q.spawn = -1; }
        const [x, y] = this.drift(q.x, q.y, age, time);
        P.push([x * W, y * H, Math.exp(-age / TAU)]);
      }
      for (let i = 1; i < P.length; i++) {
        const a = P[i - 1], b = P[i], alpha = 0.62 * b[2];
        if (alpha < 0.008) continue;
        // Kwadratische curve van midden tot midden: geen hoeken, geen overlappende uiteinden.
        const m0 = i > 1 ? [(P[i - 2][0] + a[0]) / 2, (P[i - 2][1] + a[1]) / 2] : a;
        const m1 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        g.globalAlpha = alpha; g.beginPath(); g.moveTo(m0[0], m0[1]); g.quadraticCurveTo(a[0], a[1], m1[0], m1[1]); g.stroke();
      }
    }

    // 2 · Partikels: het spoor valt uiteen in enkele zwevende lichtjes die uitdoven.
    g.filter = 'blur(1.5px)';
    this.particles = this.particles.filter(p => (now - p.born) / 1000 < p.life);
    for (const p of this.particles) {
      const age = (now - p.born) / 1000, k = age / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.995; p.vy = p.vy * 0.995 - 0.002 * dt;
      const fade = Math.min(1, age / 0.4) * (1 - k) * (1 - k);
      g.globalAlpha = fade; g.fillStyle = p.c;
      g.beginPath(); g.arc(p.x * W, p.y * H, p.r, 0, Math.PI * 2); g.fill();
    }
    g.globalAlpha = 1; g.filter = 'none';
    return true;
  }
  spawn(q, age, time, c, now) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const [x, y] = this.drift(q.x, q.y, age, time), a = Math.random() * Math.PI * 2, v = 0.004 + Math.random() * 0.01;
    this.particles.push({ x, y, vx: 0.008 + Math.cos(a) * v, vy: -0.004 + Math.sin(a) * v, born: now,
      life: 3 + Math.random() * 3.5, c, r: 1 + Math.random() * 1.2 });
  }
}
