// Gebaren van telefoons voor de extra effecten A–E (elk apart aan te zetten in het dashboard, standaard uit).
//  A · Aanwezigheid   zolang een vinger op het scherm ligt, buigt het veld eromheen
//  B · Tik = golf     een korte tik stuurt een ring door het veld
//  C · Veeg = windstoot  een snelle veeg blaast de vonken in die richting
//  D · Vasthouden = opladen  stil houden verzamelt energie; loslaten laat ze uiteenspatten
//  E · Jouw spoor     de getekende lijn blijft even staan als vonken in jouw kleur en lost dan op
// Werkt op de streepgegevens van Trails (zelfde punten, zelfde afspeelvertraging).
const MAX = 8;

export class Gestures {
  constructor(trails) {
    this.trails = trails; this.state = new Map(); this.events = [];
    this.fing = new Float32Array(MAX * 4); this.evt = new Float32Array(MAX * 4); this.evtD = new Float32Array(MAX * 4);
    this.nF = 0; this.nE = 0;
    this.canvas = document.createElement('canvas'); this.ctx = this.canvas.getContext('2d'); this.spoorEmpty = true;
  }
  /** Eén keer per beeld: vingers en gebeurtenissen bijwerken. Coördinaten in beeld-UV (0–1, y omhoog). */
  update(now, fx) {
    const fingers = [];
    for (const [key, s] of this.trails.strokes) {
      let st = this.state.get(key);
      if (!st) { st = { pres: 0, charge: 0, hold: null, gustAt: -1e9, done: false, start: null, len: 0 }; this.state.set(key, st); }
      // Punten die al afgespeeld zijn.
      let n = 0; while (n < s.pts.length && s.pts[n].t <= now) n++;
      if (!n) continue;
      const last = s.pts[n - 1], first = s.pts[0];
      st.start ??= first.t;
      const down = !s.ended || now < s.pts.at(-1).t;           // vinger ligt nog op het scherm
      const x = last.x, y = 1 - last.y;
      // Snelheid over de laatste ~100 ms.
      let j = n - 1; while (j > 0 && last.t - s.pts[j - 1].t < 100) j--;
      const a = s.pts[j], dtS = Math.max(0.016, (last.t - a.t) / 1000);
      const vx = (last.x - a.x) / dtS, vy = -(last.y - a.y) / dtS, speed = Math.hypot(vx, vy);
      // Aanwezigheid: zacht aan, zacht uit.
      st.pres += ((down ? 1 : 0) - st.pres) * (down ? 0.25 : 0.06);
      // Stilhouden: weinig beweging gedurende 300 ms → lading groeit (vol na ~3 s).
      let k = n - 1; while (k > 0 && last.t - s.pts[k - 1].t < 300) k--;
      const moved = Math.hypot(last.x - s.pts[k].x, last.y - s.pts[k].y);
      if (down && moved < 0.025 && last.t - first.t > 250) { st.hold ??= now; st.charge = Math.min(1, Math.max(0, (now - st.hold - 400) / 2600)); }
      else if (down) { st.hold = null; st.charge *= 0.92; }
      // Windstoot: snelle veeg (max. 4 per seconde per streep).
      if (fx.gust && down && speed > 1.6 && now - st.gustAt > 250) { st.gustAt = now; this.push(now, x, y, 2, Math.min(1, speed / 4), vx / speed, vy / speed); }
      // Loslaten: tik of ontlading.
      if (!down && !st.done) {
        st.done = true;
        const dur = s.pts.at(-1).t - first.t, path = s.pts.reduce((L, p, i) => i ? L + Math.hypot(p.x - s.pts[i - 1].x, p.y - s.pts[i - 1].y) : 0, 0);
        if (fx.tap && dur < 350 && path < 0.05) this.push(now, x, y, 1, 1);
        if (fx.charge && st.charge > 0.25) this.push(now, x, y, 3, st.charge);
        st.charge = 0;
      }
      if (st.pres > 0.01 || st.charge > 0.01) fingers.push([x, y, fx.presence ? st.pres : 0, fx.charge ? st.charge : 0]);
    }
    for (const key of this.state.keys()) if (!this.trails.strokes.has(key)) this.state.delete(key);
    fingers.sort((p, q) => q[2] - p[2]);
    this.nF = Math.min(MAX, fingers.length); this.fing.fill(0); fingers.slice(0, MAX).forEach((f, i) => this.fing.set(f, i * 4));
    this.events = this.events.filter(e => now - e.t < 3500).slice(-MAX);
    this.nE = this.events.length; this.evt.fill(0); this.evtD.fill(0);
    this.events.forEach((e, i) => { this.evt.set([e.x, e.y, (now - e.t) / 1000, e.kind], i * 4); this.evtD.set([e.dx, e.dy, e.str, 0], i * 4); });
    return this.nF > 0 || this.nE > 0;
  }
  push(now, x, y, kind, str, dx = 0, dy = 0) { this.events.push({ t: now, x, y, kind, str, dx, dy }); }

  /** E · Jouw spoor: de lijn als een rij vonken in de kleur van de bezoeker; na ~2 s valt ze uiteen en dooft uit. */
  drawSpoor(now, aspect) {
    const strokes = this.trails.strokes;
    if (!strokes.size) { if (this.spoorEmpty) return false; this.spoorEmpty = true; } else this.spoorEmpty = false;
    const H = 180, W = Math.max(180, Math.round(H * aspect)), c = this.canvas, g = this.ctx;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (const s of strokes.values()) {
      const spr = this.trails.sprite(s.c); let lastX = -1e9, lastY = -1e9;
      for (let i = 0; i < s.pts.length; i++) {
        const p = s.pts[i]; if (p.t > now) break;
        const age = (now - p.t) / 1000; if (age > 5) continue;
        const px = p.x * W, py = p.y * H;
        if (Math.hypot(px - lastX, py - lastY) < 2.2) continue;     // vaste afstand tussen de vonken
        lastX = px; lastY = py;
        const h = ((i * 2654435761) >>> 0) / 4294967296;             // vaste willekeur per vonk
        const spread = Math.max(0, age - 1.8);                       // na ~2 s: uiteenvallen
        if (spread > 0 && i % 3) continue;                           // bij het uiteenvallen: enkele vonken
        const dx = Math.cos(h * 6.28) * spread * 6, dy = Math.sin(h * 6.28) * spread * 6 - spread * 5; // zacht omhoog wegzweven
        g.globalAlpha = Math.min(1, age * 6) * Math.max(0, 1 - age / 5) ** 1.5 * (0.7 + 0.3 * Math.sin(now / 90 + h * 20));
        const d = 5 + 3 * h; g.drawImage(spr, px + dx - d / 2, py + dy - d / 2, d, d);
      }
    }
    g.globalAlpha = 1;
    return true;
  }
}
