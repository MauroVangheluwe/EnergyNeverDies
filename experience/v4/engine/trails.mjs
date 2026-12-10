// Kleurgloed van telefoons. Elke bezoeker tekent met zijn vinger; op dezelfde plek in de projectie kleuren de
// bestaande lagen (wolken, stroming, lijnen) zacht in zijn kleur. Geen getekende lijn: een abstracte gloed die
// langzaam meedrijft met het veld en in ~5 s uitdooft.
// Getekend als zachte, vage vorm op een klein 2D-canvas en elke frame als textuur aan de scène-shader gegeven.
const LIFE = 5.5;          // seconden tot een punt verdwenen is
const MAX_POINTS = 5000;   // bovengrens over alle bezoekers samen
const HEX = /^#[0-9a-f]{6}$/i;

export class Trails {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.strokes = new Map();   // sleutel id:stroke → { c, pts: [{x, y, t}], id }
    this.points = 0; this.lastActive = 0;
  }
  /** Bericht van een telefoon: { id, c, s, p: [[x, y], ...], e }. Coördinaten 0–1, oorsprong linksboven. */
  add(m, now = performance.now()) {
    if (!m || typeof m.id !== 'string' || !Array.isArray(m.p)) return;
    const key = `${m.id.slice(0, 16)}:${m.s | 0}`, c = HEX.test(m.c) ? m.c : '#5AA8FF';
    let s = this.strokes.get(key);
    if (!s) { s = { c, pts: [], id: m.id }; this.strokes.set(key, s); }
    const pts = m.p.slice(0, 80), n = pts.length;
    pts.forEach(([x, y], i) => {
      if (!Number.isFinite(x) || !Number.isFinite(y)) return;
      // Punten komen per 50 ms in een pakketje; verdeel ze over die tijd zodat het spoor vloeiend groeit.
      s.pts.push({ x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)), t: now - (n - 1 - i) * (50 / n) });
    });
    this.points += n; this.lastActive = now;
    while (this.points > MAX_POINTS && this.strokes.size) { const [k, v] = this.strokes.entries().next().value; this.points -= v.pts.length; this.strokes.delete(k); }
  }
  /** Aantal verschillende telefoons dat de laatste 3 s tekende. */
  activeCount(now = performance.now()) {
    const ids = new Set();
    for (const s of this.strokes.values()) { const p = s.pts.at(-1); if (p && now - p.t < 3000) ids.add(s.id); }
    return ids.size;
  }
  /** Tekent alle sporen opnieuw (geen opstapeling, dus geen restgloed). Geeft false als er niets te tonen is. */
  draw(now, aspect, time) {
    if (!this.strokes.size) { if (this.empty) return false; this.empty = true; }
    else this.empty = false;
    const H = 135, W = Math.max(135, Math.round(H * aspect)), c = this.canvas, g = this.ctx;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'; g.lineJoin = 'round';
    g.filter = 'blur(7px)'; // zacht en vaag, zoals de andere lagen
    for (const [key, s] of this.strokes) {
      // Oude punten weg.
      let cut = 0; while (cut < s.pts.length && (now - s.pts[cut].t) / 1000 > LIFE) cut++;
      if (cut) { s.pts.splice(0, cut); this.points -= cut; }
      if (s.pts.length < 2) { if (!s.pts.length) this.strokes.delete(key); continue; }
      g.strokeStyle = s.c;
      // Stukken met (bijna) dezelfde helderheid als één pad tekenen: geen overlappende uiteinden, dus geen 'pareltjes'.
      const P = s.pts.map(q => this.place(q, now, time, W, H));
      const level = q => Math.round(Math.exp(-(now - q.t) / 1000 / 1.7) * 12) / 12;
      g.lineWidth = 16;
      let i = 1;
      while (i < s.pts.length) {
        const lv = level(s.pts[i]); let j = i;
        while (j + 1 < s.pts.length && level(s.pts[j + 1]) === lv) j++;
        if (lv > 0.01) {
          g.globalAlpha = lv * 0.55;
          g.beginPath(); g.moveTo(P[i - 1][0], P[i - 1][1]);
          for (let k = i; k <= j; k++) g.lineTo(P[k][0], P[k][1]);
          g.stroke();
        }
        i = j + 1;
      }
    }
    g.globalAlpha = 1; g.filter = 'none';
    return true;
  }
  /** Plek in het canvas: het spoor drijft met de leeftijd langzaam mee met het veld. */
  place(p, now, time, W, H) {
    const age = (now - p.t) / 1000;
    const dx = age * 0.012 + Math.sin(p.y * 6 + time * 0.4) * 0.006 * age;
    const dy = -age * 0.008 + Math.cos(p.x * 5 + time * 0.3) * 0.006 * age;
    return [(p.x + dx) * W, (p.y + dy) * H];
  }
}
