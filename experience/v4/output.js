// Energy Never Dies V4 — projectie-output.
// Eén venster, één audiobron, één renderer en één detectie. Het dashboard bestuurt dit venster
// via BroadcastChannel; zonder dashboard draait de output zelfstandig met de bewaarde instellingen.
import { Renderer } from './engine/renderer.mjs';
import { Breath } from './engine/breath.mjs';
import { HumanEnergy } from './engine/human.mjs';
import { DetectionClient } from './engine/detection-client.mjs';
import { loadSettings, normalizeSettings, CHANNEL } from './engine/settings.mjs';
import { loadLayout } from './output-layout.mjs';
import { partColorsAt } from './engine/part-colors.mjs';
import { Trails } from './engine/trails.mjs';
import { Gestures } from './engine/gestures.mjs';
import { Recorder, currentRun, runs, phones as storedPhones, touches as storedTouches } from './engine/data.mjs';
import { QUESTIONS } from './phone/questions.js';
import { InstallationLink } from './phone/link.mjs';
import { log } from './engine/log.mjs';
import { Pair, isPair } from './pair.mjs';

const $ = id => document.getElementById(id);
const audio = $('audio'), canvas = $('canvas');
const channel = new BroadcastChannel(CHANNEL);
let settings = loadSettings(), layout = loadLayout(), breath = null, renderer = null;
const human = new HumanEnergy();
let manual = false, detected = false, wantPlay = true, errors = [], startedAt = Date.now();
let lastDetection = null, touchSource = null, raysAt = 0;

function error(msg) { if (!msg) return; errors.push(msg); errors = errors.slice(-5); log('error', { msg }); }

try { renderer = new Renderer(canvas, error); } catch (e) { error(e.message); }
// Twee projectoren: elk een eigen venster op volledig scherm; projector B krijgt een kopie (zie pair.mjs).
const pair = isPair() ? new Pair(canvas) : null;
if (pair) {
  $('pairGo').style.display = 'grid';
  $('pairGo').onclick = async () => {
    const r = await pair.start(); play();
    $('pairGo').style.display = 'none';
    if (!r.b) error('Tweede projector niet gevonden: alleen projector A wordt gebruikt.');
  };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) $('pairGo').style.display = 'grid'; });
  addEventListener('pagehide', () => pair.close());
}
else if (window.opener) {
  // Eén projector (of proef op dit scherm), geopend vanuit het dashboard: één klik = volledig scherm + geluid.
  const go = $('pairGo'); go.querySelector('div').firstChild.textContent = 'Klik hier';
  go.querySelector('small').textContent = 'Zet het beeld op volledig scherm en start het geluid.';
  go.style.display = 'grid';
  go.onclick = () => { document.documentElement.requestFullscreen().catch(() => {}); play(); go.style.display = 'none'; };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) go.style.display = 'grid'; });
}
window.__env4 = { get renderer() { return renderer; }, get settings() { return settings; }, get pair() { return pair; }, get trails() { return trails; }, get recorder() { return recorder; }, get phones() { return phones; } }; // voor diagnose in de console

// ---------- Audio ----------
audio.volume = settings.volume;
async function play() {
  wantPlay = true;
  try { await audio.play(); $('start').style.display = 'none'; }
  catch { $('start').style.display = 'grid'; }
}
$('start').onclick = () => { play(); if (!pair && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); }; // één projector: meteen ook volledig scherm
audio.addEventListener('error', () => { error('Audio kon niet laden'); setTimeout(() => { audio.load(); if (wantPlay) play(); }, 2000); });
// Waakhond: speelt de audio onverwacht niet meer terwijl dat wel zou moeten, probeer opnieuw.
setInterval(() => { if (wantPlay && audio.paused && $('start').style.display !== 'grid') { log('audio-restart'); play(); } }, 2000);

// ---------- Detectie ----------
const detection = new DetectionClient(data => {
  lastDetection = data;
  if (data.rays && renderer) { renderer.setRays(data.rays, data.raysN); raysAt = performance.now(); }
  if (data.mask && detection.previewImg) {
    const r = data.results?.[settings.detection.method];
    channel.postMessage({ type: 'preview', img: detection.previewImg, mask: data.mask, N: data.N || 160,
      score: r?.score ?? null, on: r?.on ?? null, state: r?.state ?? '' });
  }
});
detection.lockWanted = settings.detection.lockExposure !== false;
detection.exposureFactor = settings.detection.exposure ?? 0.5;
if (settings.detection.enabled) detection.start();

// ---------- Telefoons ----------
// Bezoekers tekenen op hun telefoon (4G); de sporen komen via een openbare berichtendienst binnen.
// Geen internet = geen telefoonsporen; de rest van de installatie werkt gewoon offline verder.
const trails = new Trails();
const recorder = new Recorder();      // onderzoeksgegevens per voorstelling (gebundeld weggeschreven)
const gestures = new Gestures(trails); // extra effecten A–E (standaard uit)
let phones = null;
let liveStatus = null, lastDrawAt = 0, remoteCalAt = 0; // korte status voor de beheerpagina op de telefoon (geen beelden, geen persoonsgegevens)
const ANSWERS = 'env4-answers';
// Hoeveel bezoekers tekenden tegelijk met deze bezoeker (maximum), voor het antwoord in de CSV.
const together = new Map();
setInterval(() => {
  const ids = new Set(); const t = performance.now();
  for (const s of trails.strokes.values()) { const p = s.pts.at(-1); if (p && t - p.t < 3000) ids.add(s.id.slice(0, 16)); }
  for (const id of ids) together.set(id, Math.max(together.get(id) || 0, ids.size));
  if (together.size > 2000) together.clear();
}, 500);
function storeAnswer(m) {
  if (!m || typeof m.id !== 'string' || typeof m.a !== 'object') return false;
  let all; try { all = JSON.parse(localStorage.getItem(ANSWERS)) || []; } catch { all = []; }
  const same = all.findIndex(x => x.id === m.id.slice(0, 16) && x.n === m.n); // opnieuw verstuurd of aangepast antwoord
  const a = {}; for (const [k, v] of Object.entries(m.a).slice(0, 30)) a[String(k).slice(0, 40)] = String(v).slice(0, 400);
  a.tegelijk = String(together.get(m.id.slice(0, 16)) || 0);
  const row = { id: m.id.slice(0, 16), n: m.n, t: new Date().toISOString(), c: /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : '', a };
  if (same >= 0) { row.t = all[same].t; all[same] = row; } else all.push(row);
  try { localStorage.setItem(ANSWERS, JSON.stringify(all)); } catch {}
  if (same < 0) log('phone-answer'); return true;
}
// Veldonderzoek van de maker (observaties en notities vanaf de Veld-pagina): bewaard op de Mac,
// in de browser én als reservebestand in het project (experience/v4/veld-data/veld.jsonl).
const VELD = 'env4-veld';
const clip = (x, n) => String(x ?? '').slice(0, n);
function storeVeld(m) {
  if (!m || typeof m.id !== 'string' || !/^[a-z0-9-]{4,40}$/i.test(m.id) || !['obs', 'note', 'del'].includes(m.kind)) return false;
  let all = {}; try { all = JSON.parse(localStorage.getItem(VELD) || '{}'); } catch {}
  if (m.kind === 'del') { if (all[m.id]) all[m.id].deleted = true; }
  else {
    if (!all[m.id] && Object.keys(all).length > 5000) return false;
    all[m.id] = m.kind === 'obs'
      ? { kind: 'obs', id: m.id, n: +m.n || 0, t: clip(m.t, 30), run: all[m.id]?.run || currentRun(), groep: clip(m.groep, 30), eerste: clip(m.eerste, 40),
          gedrag: (Array.isArray(m.gedrag) ? m.gedrag : []).slice(0, 12).map(g => clip(g, 40)), duur: clip(m.duur, 30), extra: clip(m.extra, 600) }
      : { kind: 'note', id: m.id, t: clip(m.t, 30), run: all[m.id]?.run || currentRun(), text: clip(m.text, 1000) };
  }
  try { localStorage.setItem(VELD, JSON.stringify(all)); } catch {}
  try { fetch('/__veld', { method: 'POST', body: JSON.stringify({ ...m, ontvangen: new Date().toISOString(), run: all[m.id]?.run || currentRun() }) }).catch(() => {}); } catch {}
  return true;
}
// Korte samenvatting van de automatische gegevens van de lopende voorstelling, voor de Veld-pagina (alleen aantallen).
function installSummary() {
  recorder.flush();
  const run = currentRun(), label = run === 'los' ? 'Zonder voorstelling' : (runs().find(r => r.id === run)?.label || 'Voorstelling');
  const ph = Object.values(storedPhones()).filter(p => (p.run || 'los') === run), to = storedTouches().filter(t => (t.run || 'los') === run);
  const med = a => { const b = a.filter(x => x > 0).sort((x, y) => x - y); return b.length ? +b[Math.floor(b.length / 2)].toFixed(1) : null; };
  const q = {}; for (const x of QUESTIONS) { q[x.q] = {}; for (const o of x.options) q[x.q][o] = ph.filter(p => p.answers?.[x.id] === o).length; }
  return { label, n: ph.length, drew: ph.filter(p => p.drawStarted).length, sent: ph.filter(p => p.sent > 0).length, done: ph.filter(p => p.done > 0).length,
    fbStarted: ph.filter(p => p.fbStarted).length, fbDone: ph.filter(p => p.fbDone).length, together: ph.filter(p => p.together > 1).length,
    first: med(ph.map(p => p.firstSec)), active: med(ph.map(p => p.activeSec)), errors: ph.filter(p => p.errors > 0).length,
    touches: to.length, touchMed: med(to.map(t => t.dur)), q, at: new Date().toISOString() };
}
// Huidige kleuren (per deel, al gemengd) als '#RRGGBB' voor de achtergrond op de telefoons.
const toHex = rgb => '#' + rgb.map(x => Math.round(Math.max(0, Math.min(1, x)) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
function currentHex() {
  const pc = partColorsAt(settings, audio.currentTime || 0);
  return pc ? { blue: toHex(pc.blue), orange: toHex(pc.orange), yellow: toHex(pc.yellow) } : { blue: settings.colors.blue, orange: settings.colors.orange, yellow: settings.colors.yellow };
}
function phonesOn(on) {
  if (on && !phones) {
    try {
      phones = new InstallationLink((sub, data, reply) => {
        if (sub === 'draw') { trails.add(data); lastDrawAt = Date.now(); }
        else if (sub === 'veld' && data?.kind === 'sum') { try { reply('ack/veld-sum', installSummary()); } catch {} }
        else if (sub === 'veld' && data?.kind === 'cal') { // kalibreren vanaf de Veld-pagina: hooguit één keer per 30 s
          const wait = Math.ceil((30000 - (Date.now() - (remoteCalAt || 0))) / 1000);
          if (wait > 0) reply('ack/veld-cal', { ok: 0, wait });
          else { remoteCalAt = Date.now(); try { detection.recalibrate(); log('calibrate', { source: 'veld' }); } catch {} reply('ack/veld-cal', { ok: 1 }); }
        }
        else if (sub === 'veld' && storeVeld(data)) reply(`ack/veld-${data.id}`, { ok: 1 });
        else if (sub === 'answer' && storeAnswer(data)) reply(`ack/${data.id}`, { n: data.n });
        else if (sub === 'session' && recorder.phone(data, together.get(String(data.sid).slice(0, 16)) || 0)) reply(`ack/${String(data.sid).slice(0, 16)}`, { sv: data.v });
      }, () => ({ part: v.passage, c: currentHex(), st: liveStatus }));
    } catch (e) { error('Telefoonverbinding: ' + e.message); }
  } else if (!on && phones) { phones.close(); phones = null; }
}
phonesOn(settings.phones?.enabled);

// ---------- Bediening ----------
channel.onmessage = ({ data: m }) => {
  if (m.type === 'settings') applySettings(m.settings);
  else if (m.type === 'layout') layout = loadLayout();
  else if (m.type === 'cmd') {
    if (m.cmd === 'play') play();
    else if (m.cmd === 'pause') { wantPlay = false; audio.pause(); }
    else if (m.cmd === 'restart') { audio.currentTime = 0; play(); }
    else if (m.cmd === 'seek') audio.currentTime = Math.max(0, Math.min(audio.duration || 672, m.value));
    else if (m.cmd === 'calibrate') { detection.recalibrate(); log('calibrate'); }
    else if (m.cmd === 'camera') m.value ? detection.start() : detection.stop();
    else if (m.cmd === 'reload') location.reload();
    else if (m.cmd === 'close') { pair?.close(); detection.stop(); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); window.close(); }
    else if (m.cmd === 'preview') detection.wantPreview(settings.detection.method);
  } else if (m.type === 'touch') manual = !!m.on;
};
addEventListener('storage', e => {
  if (e.key === 'env4-lab-roi') detection.roiChanged();
  if (e.key === 'env4-settings') applySettings(loadSettings());
  if (e.key === 'env4-output-layout') layout = loadLayout();
});
function applySettings(s) {
  settings = normalizeSettings(s); audio.volume = settings.volume;
  if ((settings.detection.exposure ?? 0.5) !== detection.exposureFactor) { // wachten tot de schuifregelaar stilstaat
    detection.exposureFactor = settings.detection.exposure ?? 0.5; clearTimeout(applySettings.t); applySettings.t = setTimeout(() => detection.recalibrate(), 800);
  }
  if (detection.lockWanted !== (settings.detection.lockExposure !== false)) { detection.lockWanted = settings.detection.lockExposure !== false; detection.recalibrate(); }
  if (settings.detection.enabled && !detection.wanted) detection.start();
  if (!settings.detection.enabled && detection.wanted) detection.stop();
  phonesOn(settings.phones?.enabled);
}
addEventListener('keydown', e => {
  if (e.code === 'Space') { manual = true; e.preventDefault(); }
  if (e.key === 'd' || e.key === 'D') $('hud').style.display = $('hud').style.display === 'block' ? 'none' : 'block';
  if (e.key === 'f' || e.key === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
});
addEventListener('keyup', e => { if (e.code === 'Space') manual = false; });
addEventListener('pointerdown', e => { if ($('start').style.display !== 'grid' && !e.target.closest?.('#pairGo')) manual = true; });
addEventListener('pointerup', () => { manual = false; });

// ---------- Beveiliging: de witte vlek verdwijnt altijd als de bol niet meer aangeraakt wordt ----------
// De detectie zet haar 'normaal' stil tijdens een aanraking. Blijft ze per ongeluk op 'aangeraakt' hangen
// (bv. door een lichtverandering), dan zou ze daar nooit vanzelf uitkomen. Daarom twee extra regels:
//  1. Het signaal zakt ver onder de piek van deze aanraking (de stralen bundelen niet meer) → loslaten.
//  2. Een 'aanraking' die verdacht lang duurt → loslaten.
// In beide gevallen wordt de camera daarna opnieuw gekalibreerd (5 s), zodat 'normaal' weer klopt.
const MAX_HOLD_MS = 40000, DROP = 0.2, DROP_MS = 800; // getoetst op de metingen van 8 en 11 december: geen echte aanraking afgebroken
const guard = { start: null, peak: 0, lowSince: null, released: false };
function guarded(det, r, now) {
  if (!det) { guard.start = null; guard.peak = 0; guard.lowSince = null; guard.released = false; return false; }
  if (guard.released) return false;
  guard.start ??= now;
  const sc = Number.isFinite(r?.score) ? r.score : 0;
  guard.peak = Math.max(guard.peak, sc);
  if (guard.peak > 0 && sc < guard.peak * DROP && sc < 3) {
    guard.lowSince ??= now;
    if (now - guard.lowSince > DROP_MS) return guardRelease('signaal gezakt');
  } else guard.lowSince = null;
  if (now - guard.start > MAX_HOLD_MS) return guardRelease('te lang');
  return true;
}
function guardRelease(why) {
  guard.released = true; detection.calibrate(); log('touch-guard', { why });
  return false;
}

// ---------- Frame ----------
const v = { time: 0, sub: 0, bass: 0, mid: 0, flux: 0, rms: 0, dens: 0, onset: 0, flash: 0, seed: 0, brightness: 1, bassAvg: 0.5, kick: 0, zoomHit: 0, zoom: 0 };
let last = performance.now(), flashTimes = [], frames = [], touchStart = null;
const follow = (key, target, dt, tau) => { v[key] += (target - v[key]) * (1 - Math.exp(-dt / tau)); return v[key]; };

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  frames.push(now); while (frames.length && now - frames[0] > 2000) frames.shift();
  if (!breath || !renderer) return;
  try {
    const t = audio.currentTime || 0, f = breath.sample(t), s = breath.state(t);
    // Audio → visuele waarden (zie hoofdstuk 6 van het analysedocument).
    follow('sub', f.sub, dt, 0.6); follow('bass', f.bass, dt, 0.08); follow('mid', f.mid, dt, 0.5);
    follow('flux', f.flux, dt, 0.12); follow('rms', f.rms, dt, 0.4); follow('dens', f.dens, dt, 0.8);
    // Beat = de bass komt even boven zijn eigen gemiddelde van de laatste ~0,6 s. De bass staat in Breath
    // bijna altijd hoog; door op de verandering te reageren in plaats van op het niveau wordt het ritme zichtbaar.
    const M = settings.music ?? 1;
    v.bassAvg += (f.bass - v.bassAvg) * (1 - Math.exp(-dt / 0.6));
    const kick = Math.max(0, Math.min(1, (f.bass - v.bassAvg) * 2.5));
    // In rustige stukken (weinig onsets) telt een trage bassgolf minder als beat.
    const rhythm = 0.35 + 0.65 * Math.min(1, v.dens * 2.5);
    v.kick = kick * rhythm > v.kick ? kick * rhythm : v.kick * Math.exp(-dt / 0.18); // snel op, kort uitdoven
    const fresh = audio.paused ? [] : breath.newOnsets(t);
    if (fresh.length) {
      const strength = Math.max(...fresh);
      v.onset = Math.max(v.onset, strength);
      v.zoomHit = Math.max(v.zoomHit, strength); // inzoomen alleen op een aanslag (piano, bas), niet op galm
      // Lichtveiligheid: hoogstens 3 opflakkeringen per seconde.
      flashTimes = flashTimes.filter(x => now - x < 1000);
      if (flashTimes.length < 3) { v.flash = Math.max(v.flash, strength * (s.sparks + (Math.max(s.sparks, 0.7) - s.sparks) * Math.min(1, M))); flashTimes.push(now); v.seed = (v.seed + 1) % 97; }
    }
    v.onset *= Math.exp(-dt / 0.35); v.flash *= Math.exp(-dt / 0.22);
    v.zoomHit *= Math.exp(-dt / 0.35);
    follow('zoom', v.zoomHit, dt, 0.05); // zacht in (50 ms) en in ~1 s terug
    v.time += dt * (0.35 + 0.85 * s.speed) * settings.speed;

    // Human Energy: handmatig of via detectie.
    let det = false;
    if (settings.detection.enabled && lastDetection && detection.fresh) {
      const r = lastDetection.results?.[settings.detection.method];
      det = guarded(!!(r?.touched && r?.calibrated), r, now); // pas na een kalibratie telt de detectie mee; zie beveiliging
      // Plek alleen bijwerken zolang de straal er echt staat (sterk signaal); bij het loslaten verdwijnt de straal
      // eerst en wijst de richting naar een toevallige plek.
      if (det && Number.isFinite(r?.score) && r.score >= (r.on ?? 3)) human.setDirection(lastDetection.features?.theta, settings.human.mirror, (settings.human.raysSize || 0.9) * 0.92);
    }
    if (det !== detected) { detected = det; }
    const contact = manual || detected;
    if (human.setContact(contact, now)) {
      if (contact) { touchStart = now; touchSource = manual ? 'manueel' : settings.detection.method; }
      else if (touchStart !== null) { const d = (now - touchStart) / 1000; log('touch', { durationS: +d.toFixed(2), source: touchSource }); recorder.touch(d, touchSource); touchStart = null; }
    }
    const hl = human.update(now, dt, settings);

    // Globale helderheid met begrensde verandering per seconde (geen harde sprongen).
    const target = settings.brightness * (0.85 + 0.3 * v.rms);
    const maxStep = 0.8 * dt; v.brightness += Math.max(-maxStep, Math.min(maxStep, target - v.brightness));
    // Korte puls op de beat bovenop de trage helderheid (max. +7% bij 'Reactie op muziek' 1; beats ≤ 3 per seconde).
    const pulse = 1 + 0.07 * M * Math.max(v.kick, Math.min(1, v.flash));

    const L = settings.layers;
    if (pair) canvas.style.width = layout.mode === 'continuous' ? '200vw' : '100vw'; // continuous: rechterhelft gaat naar B
    // Telefoonsporen tekenen en doorgeven (alleen zolang er iets zichtbaar is).
    // Twee manieren: 'stroming' (lijnen volgen de vinger, via een richtingskaart) of 'roeren' (stromingsveld op de GPU).
    const stir = settings.phones?.enabled && settings.phones.style === 'roeren';
    const seg = stir ? trails.segments(now) : null;
    const fieldActive = stir && now - (trails.lastStir ?? -1e9) < 12000; // na de tekening nog ~12 s laten doorwervelen
    const trailsShown = settings.phones?.enabled && !stir && trails.draw(now, (renderer.size ? +renderer.size.split('x')[0] / +renderer.size.split('x')[1] : 16 / 9), v.time, dt);
    if (trailsShown) renderer.setTrails(trails.canvas, trails.dir);
    // Extra effecten A–E: alleen rekenen als er minstens één aan staat.
    const fx = settings.phones?.enabled ? (settings.phones.fx || {}) : {};
    const fxOn = fx.presence || fx.tap || fx.gust || fx.charge;
    const gestOn = fxOn && gestures.update(now, fx);
    const spoorShown = !!fx.trace && settings.phones?.enabled && gestures.drawSpoor(now, (renderer.size ? +renderer.size.split('x')[0] / +renderer.size.split('x')[1] : 16 / 9));
    if (spoorShown) renderer.setSpoor(gestures.canvas);
    renderer.render({
      time: v.time, fade: s.fade, brightness: v.brightness * pulse,
      colors: partColorsAt(settings, t),
      ambient: s.ambient * L.ambient * (0.8 + 0.4 * v.rms) * (1 + 0.35 * M * v.kick),
      flow: s.flow * L.flow * (0.75 + 0.5 * v.mid) * (1 + 0.6 * M * v.onset),
      electric: s.electric * L.electric * (0.5 + 0.8 * v.dens) * (1 + 1.5 * M * Math.max(v.onset, v.kick)),
      sparks: (0.6 + 0.6 * s.sparks) * L.sparks,
      sparksDensity: Math.min(1, 0.12 + 0.88 * Math.max(s.sparks * 0.6, v.dens)) * Math.min(1, L.sparks * 1.5),
      // Lichtsporen vervagen in ~0,2 s, onafhankelijk van de beeldsnelheid.
      sparksDecay: Math.exp(-dt / 0.2), flash: Math.min(1, v.flash), flux: v.flux, speedState: s.speed,
      temp: s.temp, turbulence: s.turbulence * (0.7 + 0.6 * v.dens),
      // Zoom: enkel korte pulsen op aanslagen. Geen zoom meer op het niveau van sub/bass: dat liet het beeld
      // ook uitzetten tijdens de galm van een groot geluid.
      sub: 0, bass: v.zoom * (0.6 + 1.2 * M), mid: v.mid, onset: v.onset, seed: v.seed,
      human: hl, humanX: human.x, humanY: human.y,
      // Stralen: vloeiend mengen tussen de camerabeelden (15 per seconde); zonder camera niets.
      rays: (settings.detection.enabled && detection.fresh ? 1 : 0) * settings.human.rays * (settings.human.raysIdle + (1 - settings.human.raysIdle) * Math.min(1, hl)),
      raysMix: Math.min(1, (now - raysAt) / 70),
      trails: trailsShown ? (settings.phones.strength ?? 1) : 0,
      gestures: gestOn ? gestures : null, spoor: spoorShown ? (settings.phones.strength ?? 1) : 0,
      field: fieldActive ? (settings.phones.strength ?? 1) : 0, fieldActive, segs: seg?.segs, segN: seg?.n || 0,
      fieldDecay: Math.exp(-dt / 2.2), fieldAdvect: 0.9 * dt
    }, layout, settings);
    pair?.copy(layout); // meteen kopiëren, in hetzelfde frame
    v.passage = s.name; v.human = hl;
  } catch (e) { error(e.message); }
}

// ---------- Status naar het dashboard (2× per seconde) ----------
setInterval(() => {
  const fps = frames.length > 1 ? (frames.length - 1) / ((frames.at(-1) - frames[0]) / 1000) : 0;
  const r = lastDetection?.results?.[settings.detection.method];
  const status = {
    type: 'status', fps, time: audio.currentTime || 0, duration: audio.duration || 672, playing: !audio.paused,
    needsClick: $('start').style.display === 'grid', passage: v.passage, human: v.human || 0, contact: human.contact, touches: human.count,
    camera: detection.status + (detection.stream && detection.exposure ? ` · belichting ${detection.exposure}` : ''), cameraCaps: detection.caps, detection: settings.detection.enabled ? (detection.fresh ? (r?.calibrated ? (r?.state ?? '—') : 'niet gekalibreerd') : 'geen beeld') : 'uit',
    method: settings.detection.method, resolution: renderer?.size, screen: pair ? `${pair.open_ ? 'projector A + B' : 'alleen projector A'}` : `${canvas.width}×${canvas.height}`,
    phones: { on: !!phones, link: phones?.connected || 0, of: phones?.clients.length || 0, drawing: trails.activeCount() },
    full: !!document.fullscreenElement, pair: !!pair, bFull: !!(pair?.open_ && pair.win.document?.fullscreenElement),
    uptimeS: Math.round((Date.now() - startedAt) / 1000), errors
  };
  channel.postMessage(status);
  try { liveStatus = { fps: Math.round(fps), t: Math.round(status.time), d: Math.round(status.duration), play: status.playing, click: status.needsClick,
    cam: String(status.camera).slice(0, 40), det: status.detection, m: status.method, n: status.touches, scr: status.screen,
    draw: status.phones.drawing, ld: lastDrawAt ? Math.round((Date.now() - lastDrawAt) / 1000) : -1, up: status.uptimeS, err: errors.length ? String(errors.at(-1)).slice(0, 80) : '' }; } catch {}
  $('hud').textContent = `${fps.toFixed(0)} beelden/s · ${status.screen} · scène ${status.resolution}\n${fmt(status.time)} ${status.passage} · ${status.playing ? 'speelt' : 'gepauzeerd'}\nCamera: ${status.camera} · detectie ${status.method}: ${status.detection}\nHuman Energy ${(status.human * 100).toFixed(0)}% · aanrakingen ${status.touches}${errors.length ? '\nFout: ' + errors.at(-1) : ''}\nD = info · F = fullscreen · spatie = test-aanraking`;
}, 500);
// FPS en camerastatus één keer per minuut in het logboek.
setInterval(() => {
  const fps = frames.length > 1 ? (frames.length - 1) / ((frames.at(-1) - frames[0]) / 1000) : 0;
  log('minute', { fps: +fps.toFixed(1), camera: detection.status, playing: !audio.paused });
}, 60000);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- Start ----------
log('start');
Breath.load(new URL('./analysis/breath-v4.json', import.meta.url)).then(b => { breath = b; play(); }).catch(e => error(e.message));
requestAnimationFrame(frame);
addEventListener('pagehide', () => { detection.stop(); log('stop'); });
