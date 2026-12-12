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
const GLOW = [[22, 0.45]]; // [lijndikte, helderheid]: alleen nog voor de kleurzweem van de bezoeker
const HEX = /^#[0-9a-f]{6}$/i;

export class Trails {
  constructor() {
    // Twee canvassen: lijnen en partikels apart. Geen canvas-vervaging: die is traag en deed de beelden
    // per seconde instorten zodra iemand tekende; de zachtheid komt uit brede lagen en de shader.
    this.sharp = document.createElement('canvas'); this.sg = this.sharp.getContext('2d');
    this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d');
    this.sprites = new Map(); // vooraf getekende zachte lichtjes per kleur, voor de partikels
    // Richtingskaart voor 'de stroming volgt de vinger': kleur = tekenrichting, dekking = sterkte.
    this.dir = document.createElement('canvas'); this.dg = this.dir.getContext('2d');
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
        spawn: -1 }); // sommige punten worden later een partikel
    });
    if (m.e) s.ended = true;            // vinger losgelaten (voor de gebaren)
    this.points += pts.length;
    while (this.points > MAX_POINTS && this.strokes.size) { const [k, v] = this.strokes.entries().next().value; this.points -= v.pts.length; this.strokes.delete(k); }
  }
  /** Voor 'Energie roeren': de vingerbewegingen die sinds het vorige beeld afgespeeld zijn, als
   *  [x, y, dx, dy] (0–1, y omhoog; richting × snelheid). Ruimt ook oude punten op. Max. 24 per beeld. */
  segments(now) {
    const out = [], prev = this.segAt ?? now - 16; this.segAt = now;
    for (const [key, s] of this.strokes) {
      let cut = 0; while (cut < s.pts.length - 1 && (now - s.pts[cut].t) / 1000 > 2) cut++;
      if (cut) { s.pts.splice(0, cut); this.points -= cut; }
      if (s.pts.length && (now - s.pts.at(-1).t) / 1000 > 3) { this.points -= s.pts.length; this.strokes.delete(key); continue; }
      for (let i = 1; i < s.pts.length; i++) {
        const b = s.pts[i]; if (b.t <= prev || b.t > now) continue;
        const a = s.pts[i - 1], dt = Math.max(8, b.t - a.t) / 1000;
        const dx = b.x - a.x, dy = a.y - b.y, l = Math.hypot(dx, dy); if (l < 1e-4) continue;
        const speed = Math.min(1, Math.max(0.35, l / dt * 0.9)); // sneller tekenen = krachtiger roeren
        out.push([b.x, 1 - b.y, dx / l * speed, dy / l * speed]);
      }
    }
    if (out.length) this.lastStir = now;
    const step = Math.max(1, out.length / 24), flat = new Float32Array(96); let n = 0;
    for (let f = 0; f < out.length && n < 24; f += step, n++) flat.set(out[Math.floor(f)], n * 4);
    return { segs: flat, n };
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
    const H = 180, W = Math.max(180, Math.round(H * aspect)), c = this.canvas, g = this.ctx, sc = this.sharp, sg = this.sg;
    if (c.width !== W || c.height !== H) { c.width = sc.width = this.dir.width = W; c.height = sc.height = this.dir.height = H; }
    const dg = this.dg; dg.globalCompositeOperation = 'source-over'; dg.globalAlpha = 1; dg.clearRect(0, 0, W, H);
    dg.lineCap = 'round'; dg.lineWidth = 30;
    sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, W, H);
    sg.globalCompositeOperation = 'lighter'; sg.lineCap = 'round'; sg.lineJoin = 'round';

    // 1 · Lijnen, scherp, afgevlakt met curves door de middens van de stukken.
    for (const [key, s] of this.strokes) {
      let cut = 0; while (cut < s.pts.length && (now - s.pts[cut].t) / 1000 > LINE_LIFE) cut++;
      if (cut) { s.pts.splice(0, cut); this.points -= cut; }
      if (!s.pts.length) { this.strokes.delete(key); continue; }
      sg.strokeStyle = s.c;
      let n = 0; while (n < s.pts.length && s.pts[n].t <= now) n++; // alleen al 'afgespeelde' punten
      const P = [];
      for (let i = 0; i < n; i++) {
        const q = s.pts[i], age = (now - q.t) / 1000;
        if (q.spawn > 0 && age >= q.spawn) { this.spawn(q, age, time, s.c, now); q.spawn = -1; }
        const [x, y] = this.drift(q.x, q.y, age, time);
        P.push([x * W, y * H, Math.exp(-age / TAU)]);
      }
      // Richting per stuk (afgevlakt over een paar punten) in de richtingskaart.
      for (let i = 2; i < P.length; i += 2) {
        const a = P[Math.max(0, i - 6)], b = P[Math.min(P.length - 1, i + 4)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); // over meer punten: rustiger richting
        if (l < 0.5 || P[i][2] < 0.02) continue;
        dg.strokeStyle = `rgb(${Math.round(127.5 + 127.5 * dx / l)},${Math.round(127.5 - 127.5 * dy / l)},0)`; // y omhoog, zoals de scène
        dg.globalAlpha = Math.min(1, P[i][2] * 1.2);
        dg.beginPath(); dg.moveTo(P[i - 2][0], P[i - 2][1]); dg.lineTo(b[0], b[1]); dg.stroke();
      }
      // Stukken met dezelfde helderheid (24 stappen) als één pad: weinig tekenopdrachten, geen pareltjes.
      let i = 1;
      while (i < P.length) {
        const lv = Math.round(P[i][2] * 24) / 24; let j = i;
        while (j + 1 < P.length && Math.round(P[j + 1][2] * 24) / 24 === lv) j++;
        if (lv > 0.01) {
          sg.beginPath();
          const m0 = i > 1 ? [(P[i - 2][0] + P[i - 1][0]) / 2, (P[i - 2][1] + P[i - 1][1]) / 2] : P[i - 1];
          sg.moveTo(m0[0], m0[1]);
          for (let k = i; k <= j; k++) { const a = P[k - 1], b = P[k]; sg.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
          // Zachte gloed zonder vervaging: drie brede, doorschijnende lagen over elkaar.
          for (const [w, a] of GLOW) { sg.lineWidth = w; sg.globalAlpha = a * lv; sg.stroke(); }
        }
        i = j + 1;
      }
    }

    // 2 · Eindbeeld (de laatste verzachting gebeurt in de shader, op de grafische kaart).
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    g.drawImage(sc, 0, 0);

    // 3 · Partikels: vooraf getekende zachte lichtjes (geen vervaging per partikel).
    g.globalCompositeOperation = 'lighter';
    this.particles = this.particles.filter(p => (now - p.born) / 1000 < p.life);
    for (const p of this.particles) {
      const age = (now - p.born) / 1000, k = age / p.life;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.995; p.vy = p.vy * 0.995 - 0.002 * dt;
      g.globalAlpha = Math.min(1, age / 0.4) * (1 - k) * (1 - k);
      const d = p.r * 6; g.drawImage(this.sprite(p.c), p.x * W - d / 2, p.y * H - d / 2, d, d);
    }
    g.globalAlpha = 1;
    return true;
  }
  sprite(c) {
    let s = this.sprites.get(c); if (s) return s;
    s = document.createElement('canvas'); s.width = s.height = 32; const g = s.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.18, c); grad.addColorStop(0.5, c + '55'); grad.addColorStop(1, c + '00');
    g.fillStyle = grad; g.fillRect(0, 0, 32, 32); this.sprites.set(c, s); return s;
  }
  spawn(q, age, time, c, now) {
    if (this.particles.length >= MAX_PARTICLES) return;
    const [x, y] = this.drift(q.x, q.y, age, time), a = Math.random() * Math.PI * 2, v = 0.004 + Math.random() * 0.01;
    this.particles.push({ x, y, vx: 0.008 + Math.cos(a) * v, vy: -0.004 + Math.sin(a) * v, born: now,
      life: 3 + Math.random() * 3.5, c, r: 1 + Math.random() * 1.2 });
  }
}
