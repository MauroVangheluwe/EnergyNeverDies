// Onderzoeksgegevens, per voorstelling (elke klik op 'Start voorstelling' begint een nieuwe).
// Alleen anonieme tellingen en tijden: geen beelden, geen namen, geen persoonsgegevens.
// De projectie schrijft gebundeld weg (elke 5 s), zodat het geen invloed heeft op de beelden per seconde.
const RUNS = 'env4-data-runs', RUN = 'env4-data-run', PHONES = 'env4-data-phones', TOUCHES = 'env4-data-touches';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

// ---------- Voorstellingen ----------
export function runs() { return read(RUNS, []); }
export function currentRun() { return localStorage.getItem(RUN) || 'los'; }
/** Nieuwe voorstelling (vanuit het dashboard). */
export function startRun(label = 'Voorstelling') {
  const id = 'r' + Date.now().toString(36), all = runs();
  all.push({ id, start: new Date().toISOString(), label }); write(RUNS, all); localStorage.setItem(RUN, id);
  return id;
}
export function renameRun(id, label) { write(RUNS, runs().map(r => r.id === id ? { ...r, label } : r)); }
/** Alle gegevens van één voorstelling wissen (bv. een test). */
export function deleteRun(id) {
  write(RUNS, runs().filter(r => r.id !== id));
  const ph = read(PHONES, {}); for (const k of Object.keys(ph)) if (ph[k].run === id) delete ph[k]; write(PHONES, ph);
  write(TOUCHES, read(TOUCHES, []).filter(t => t.run !== id));
  if (currentRun() === id) localStorage.removeItem(RUN);
}
export function phones() { return read(PHONES, {}); }
export function touches() { return read(TOUCHES, []); }

// ---------- Opnemen (in de projectie) ----------
const num = (v, max = 1e6) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : null; };
const str = (v, n = 60) => (v == null ? '' : String(v).slice(0, n));
export class Recorder {
  constructor() { this.phones = new Map(); this.touches = []; this.dirty = false; setInterval(() => this.flush(), 5000); addEventListener('pagehide', () => this.flush()); }
  /** Samenvatting van een telefoonbezoek (wordt telkens opnieuw gestuurd; de nieuwste versie telt). */
  phone(m, together) {
    if (!m || typeof m.sid !== 'string') return false;
    const sid = m.sid.slice(0, 16), answers = {};
    for (const [k, v] of Object.entries(m.answers || {}).slice(0, 12)) answers[str(k, 30)] = str(v, 60);
    this.phones.set(sid, {
      sid, v: num(m.v), run: currentRun(), opened: str(m.opened, 30), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : '',
      firstSec: num(m.firstSec), drawStarted: !!m.drawStarted, sent: num(m.sent), sessions: num(m.sessions), drawSec: num(m.drawSec), activeSec: num(m.activeSec),
      clears: num(m.clears), done: num(m.done), fbStarted: !!m.fbStarted, fbDone: !!m.fbDone, errors: num(m.errors),
      parts: str(m.parts, 120), together, answers, seen: new Date().toISOString()
    });
    this.dirty = true; return true;
  }
  /** Aanraking van de plasmabol (gedetecteerd of manueel), met duur in seconden. */
  touch(durationS, source) { this.touches.push({ t: new Date().toISOString(), run: currentRun(), dur: +durationS.toFixed(2), src: str(source, 12) }); this.dirty = true; }
  flush() {
    if (!this.dirty) return; this.dirty = false;
    if (this.phones.size) {
      const all = read(PHONES, {});
      for (const [sid, p] of this.phones) {
        const old = all[sid];
        if (old && old.v > p.v) continue;                        // nooit een oudere versie over een nieuwere zetten
        if (old && old.run !== p.run && old.run) p.run = old.run;  // bezoek hoort bij de voorstelling waarin het begon
        all[sid] = { ...p, together: Math.max(p.together || 0, old?.together || 0) };
      }
      write(PHONES, all); this.phones.clear();
    }
    if (this.touches.length) { const all = read(TOUCHES, []); all.push(...this.touches); write(TOUCHES, all.slice(-20000)); this.touches = []; }
  }
}
