// Energy Never Dies V4 — dashboard. Bestuurt het projectievenster; rendert zelf geen beeld.
import { loadSettings, saveSettings, resetSettings, normalizeSettings, listPresets, savePreset, deletePreset, BUILTIN_PRESETS, builtinPreset, CHANNEL } from './engine/settings.mjs';
import { loadLayout, saveLayout } from './output-layout.mjs';
import { readLog, clearLog, logToCsv, log } from './engine/log.mjs';
import { PARTS, DEFAULT_PART_COLORS } from './engine/part-colors.mjs';
import { startRun, currentRun, phones as dataPhones, runs as dataRuns } from './engine/data.mjs';
import qrcode from './vendor/qrcode.mjs';
import { QUESTIONS } from './phone/questions.js';

const $ = id => document.getElementById(id);
const channel = new BroadcastChannel(CHANNEL);
let settings = loadSettings(), layout = loadLayout(), outputWin = null, wantOutput = false, lastStatus = null, lastStatusAt = 0;
const msg = t => { $('message').textContent = t; };
const send = (type, extra = {}) => channel.postMessage({ type, ...extra });
const cmd = (c, value) => send('cmd', { cmd: c, value });
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ---------- Instellingen ↔ bediening ----------
const SLIDERS = {
  volume: ['volume'], brightness: ['brightness'], intensity: ['intensity'], speed: ['speed'], minLight: ['minLight'], 'd-exposure': ['detection', 'exposure'], music: ['music'], 'ph-strength': ['phones', 'strength'],
  'l-ambient': ['layers', 'ambient'], 'l-flow': ['layers', 'flow'], 'l-electric': ['layers', 'electric'], 'l-sparks': ['layers', 'sparks'],
  'h-strength': ['human', 'strength'], 'h-deform': ['human', 'deform'], 'h-decay': ['human', 'decay'],
  'h-rays': ['human', 'rays'], 'h-raysIdle': ['human', 'raysIdle'], 'h-raysSize': ['human', 'raysSize']
};
const COLORS = { 'c-blue': 'blue', 'c-orange': 'orange', 'c-yellow': 'yellow', 'c-human': 'human', 'h-color': 'human' };
const get = path => path.reduce((o, k) => o[k], settings);
const set = (path, value) => { const last = path.at(-1); path.slice(0, -1).reduce((o, k) => o[k], settings)[last] = value; };
function commit() { saveSettings(settings); send('settings', { settings }); }

function render() {
  for (const [id, path] of Object.entries(SLIDERS)) {
    const el = $(id); el.value = get(path);
    const out = el.nextElementSibling; if (out?.tagName === 'OUTPUT') out.textContent = Number(el.value).toFixed(id === 'h-decay' ? 1 : 2);
  }
  for (const [id, key] of Object.entries(COLORS)) $(id).value = settings.colors[key].toLowerCase();
  $('h-enabled').checked = settings.human.enabled; $('h-mirror').checked = settings.human.mirror;
  $('d-enabled').checked = settings.detection.enabled; $('d-method').value = settings.detection.method; $('d-lock').checked = settings.detection.lockExposure !== false;
  renderParts();
  $('ph-enabled').checked = settings.phones.enabled;
  document.querySelectorAll('[data-fx]').forEach(b => { b.checked = !!settings.phones.fx?.[b.dataset.fx]; });
  document.querySelectorAll('[data-phstyle]').forEach(b => b.classList.toggle('chosen', b.dataset.phstyle === (settings.phones.style || 'stroming')));
  document.querySelectorAll('[data-quality]').forEach(b => b.classList.toggle('chosen', Math.abs(+b.dataset.quality - settings.quality) < 0.01));
  document.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('chosen', b.dataset.mode === layout.mode));
  document.querySelectorAll('[data-flip]').forEach(b => b.classList.toggle('chosen', !!layout.outputs[+b.dataset.out][b.dataset.flip]));
}
for (const [id, path] of Object.entries(SLIDERS)) $(id).addEventListener('input', e => { set(path, +e.target.value); render(); commit(); });
for (const [id, key] of Object.entries(COLORS)) $(id).addEventListener('input', e => { settings.colors[key] = e.target.value.toUpperCase(); render(); commit(); });
$('h-enabled').onchange = e => { settings.human.enabled = e.target.checked; commit(); };
$('h-mirror').onchange = e => { settings.human.mirror = e.target.checked; commit(); };
$('d-enabled').onchange = e => { settings.detection.enabled = e.target.checked; commit(); };
$('d-method').onchange = e => { settings.detection.method = e.target.value; commit(); };
$('d-lock').onchange = e => { settings.detection.lockExposure = e.target.checked; commit(); };
document.querySelectorAll('[data-quality]').forEach(b => b.onclick = () => { settings.quality = +b.dataset.quality; render(); commit(); });
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { layout.mode = b.dataset.mode; saveLayout(layout); send('layout'); render(); });
document.querySelectorAll('[data-flip]').forEach(b => b.onclick = () => { const o = layout.outputs[+b.dataset.out]; o[b.dataset.flip] = !o[b.dataset.flip]; saveLayout(layout); send('layout'); render(); });

// ---------- Kleuren per deel ----------
const LAYERS = [['blue', 'Achtergrond'], ['orange', 'Stroming'], ['yellow', 'Vonken'], ['human', 'Mens']];
function buildParts() {
  const box = $('parts'); box.textContent = '';
  PARTS.forEach((p, i) => {
    const row = document.createElement('div'); row.className = 'part'; row.dataset.part = p.name;
    row.innerHTML = `<div class="part-name"><strong>${i + 1} · ${p.name}</strong><span class="mono small muted">${fmt(p.start)} · ${p.sound}</span></div>` +
      LAYERS.map(([k, label]) => `<label class="small">${label} <input type="color" data-pc="${i}" data-layer="${k}"></label>`).join('') +
      `<button class="subtle" data-goto="${p.start}">▶ Ga naar</button>`;
    box.append(row);
  });
  box.querySelectorAll('[data-pc]').forEach(el => el.addEventListener('input', e => {
    settings.partColors = settings.partColors.map(c => ({ ...c }));
    settings.partColors[+el.dataset.pc][el.dataset.layer] = e.target.value.toUpperCase(); commit();
  }));
  box.querySelectorAll('[data-goto]').forEach(b => b.onclick = () => cmd('seek', +b.dataset.goto + 1));
}
function renderParts() {
  $('pc-on').checked = settings.partColorsOn;
  document.querySelectorAll('[data-pc]').forEach(el => { el.value = (settings.partColors[+el.dataset.pc][el.dataset.layer] || DEFAULT_PART_COLORS[+el.dataset.pc][el.dataset.layer]).toLowerCase(); });
  $('parts').classList.toggle('off', !settings.partColorsOn);
}
$('pc-on').onchange = e => { settings.partColorsOn = e.target.checked; render(); commit(); };
$('pc-reset').onclick = () => { if (!confirm('Kleuren per deel terugzetten naar het voorstel?')) return; settings.partColors = DEFAULT_PART_COLORS.map(c => ({ ...c })); render(); commit(); };
buildParts();

// ---------- Telefoons ----------
const PHONE_URL = 'https://maurovangheluwe.github.io/EnergyNeverDies-Installation/experience/v4/phone/';
const phoneUrl = () => localStorage.getItem('env4-phone-url') || PHONE_URL;
function qrSvg(text, size = 220) {
  const q = qrcode(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 2, cell = size / (n + m * 2);
  let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${((x + m) * cell).toFixed(2)} ${((y + m) * cell).toFixed(2)}h${cell.toFixed(2)}v${cell.toFixed(2)}h-${cell.toFixed(2)}z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
function renderPhone() {
  $('phUrl').value = phoneUrl(); $('qr').innerHTML = qrSvg(phoneUrl());
  $('phTest').href = new URL('./phone/', location.href).href;
}
$('phUrl').addEventListener('change', e => { localStorage.setItem('env4-phone-url', e.target.value.trim() || PHONE_URL); renderPhone(); });
document.querySelectorAll('[data-phstyle]').forEach(b => b.onclick = () => { settings.phones.style = b.dataset.phstyle; render(); commit(); });
document.querySelectorAll('[data-fx]').forEach(b => b.onchange = () => { settings.phones.fx = { ...(settings.phones.fx || {}), [b.dataset.fx]: b.checked }; commit(); });
$('ph-enabled').onchange = e => { settings.phones.enabled = e.target.checked; commit(); };
const readAnswers = () => { try { return JSON.parse(localStorage.getItem('env4-answers')) || []; } catch { return []; } };
const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
$('phCsv').onclick = () => {
  const rows = readAnswers(), keys = [...new Set([...QUESTIONS.map(q => q.id), ...rows.flatMap(r => Object.keys(r.a))])];
  const csv = [['tijd', 'kleur', ...keys].map(csvCell).join(','), ...rows.map(r => [r.t, r.c, ...keys.map(k => r.a[k])].map(csvCell).join(','))].join('\n');
  download(`energy-never-dies-antwoorden-${stamp()}.csv`, '\ufeff' + csv, 'text/csv');
};
if ($('phClear')) $('phClear').onclick = () => { if (confirm('Alle antwoorden wissen?')) { localStorage.removeItem('env4-answers'); updatePhones(); } };
$('phPrint').onclick = () => {
  const w = window.open('', 'env4-qr'); if (!w) return msg('Chrome blokkeerde het venster.');
  w.document.write(`<!doctype html><meta charset="utf-8"><title>Energy Never Dies · QR</title><style>body{font-family:-apple-system,Helvetica,Arial,sans-serif;text-align:center;padding:60px 30px;color:#04060f}p{letter-spacing:.2em;text-transform:uppercase;font-size:13px;color:#667}h1{font-weight:300;font-size:40px;margin:10px 0 30px}small{display:block;margin-top:26px;color:#667;font-size:14px}</style><p>Energy Never Dies</p><h1>Teken mee met je telefoon</h1>${qrSvg(phoneUrl(), 380)}<small>Scan de code · teken met je vinger · je lichtspoor verschijnt op de muur<br>Anoniem, werkt met je mobiele data</small><script>setTimeout(()=>print(),300)<\/script>`);
  w.document.close();
};
function updatePhones(p) {
  const run = currentRun(), mine = Object.values(dataPhones()).filter(x => x.run === run);
  $('phAnswers').textContent = `${mine.length} bezoekers · ${mine.filter(x => x.fbDone).length} antwoorden`;
  if (!p) return;
  $('phLink').textContent = !p.on ? 'Uit' : p.link ? 'Verbonden' : 'Geen internet';
  $('phLink').classList.toggle('bad', p.on && !p.link);
  $('phDrawing').textContent = p.on ? p.drawing : '—';
}
renderPhone(); updatePhones();
addEventListener('storage', e => { if (e.key === 'env4-answers' || e.key === 'env4-data-phones') updatePhones(lastStatus?.phones); });

// ---------- Camerabeeld (voorbeeld uit de projectie) ----------
let pvTimer = null;
$('d-preview').onchange = e => {
  $('pvBox').hidden = !e.target.checked; clearInterval(pvTimer);
  if (e.target.checked) { cmd('preview'); pvTimer = setInterval(() => cmd('preview'), 3000); }
};
function drawPreview(m) {
  if ($('pvBox').hidden) return;
  const put = (id, data) => { const c = $(id), g = c.getContext('2d'); const img = new ImageData(new Uint8ClampedArray(data), 160, 160); g.putImageData(img, 0, 0); };
  if (m.img) put('pvCam', m.img); if (m.mask && m.N === 160) put('pvMask', m.mask);
  const sc = Number.isFinite(m.score) ? m.score : 0, on = m.on || 3, max = Math.max(on * 3, 10);
  $('pvScore').textContent = Number.isFinite(m.score) ? m.score.toFixed(1) : '—';
  $('pvBar').style.width = `${Math.min(100, sc / max * 100)}%`; $('pvBar').classList.toggle('hot', sc >= on);
  $('pvOn').style.left = `${on / max * 100}%`;
  const names = { idle: 'Rust', touch: 'Aangeraakt', calibrating: 'Kalibreren…', uncertain: 'Twijfel' };
  $('pvState').textContent = `${names[m.state] || m.state || ''} · aangeraakt vanaf ${on}`;
}

// ---------- Start voorstelling: één knop, daarna enkel nog één klik op projector A en één op B ----------
const FINAL = 'FINAL';
$('saveFinal').onclick = async () => {
  savePreset(FINAL, settings); fillPresets();
  let file = '';
  try { const r = await fetch('/__final', { method: 'POST', body: JSON.stringify({ kind: 'energy-v4-presets', current: settings, layout, presets: { [FINAL]: settings } }) }); file = r.ok ? ' en als bestand (presets/final.json)' : ''; } catch {}
  msg(`Vastgezet als finaal: in deze browser${file}. 'Start voorstelling' gebruikt voortaan deze instellingen.`);
};
async function finalSettings() {
  const mine = listPresets();
  if (mine[FINAL]) return normalizeSettings(mine[FINAL]);
  if (mine['FINAL V1']) return normalizeSettings(mine['FINAL V1']);
  try { const d = await (await fetch('./presets/final.json', { cache: 'no-store' })).json(); if (d.current) return normalizeSettings(d.current); } catch {}
  return null;
}
let show = null;
function steps(list) {
  const el = $('showSteps'); el.hidden = false;
  el.innerHTML = list.map(([state, text]) => `<li class="${state}">${text}</li>`).join('');
}
$('showStart').onclick = async () => {
  startRun(`Voorstelling ${new Date().toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`); // nieuwe sessie voor de gegevens
  // 1 · Oude projectie sluiten en meteen de nieuwe openen (dit moet direct na de klik gebeuren).
  cmd('close'); outputWin?.close(); outputWin = null;
  const fin = await finalSettings();
  if (fin) { settings = fin; settings.detection.enabled = true; render(); commit(); }
  await new Promise(r => setTimeout(r, 400));
  await openOutput(true);
  if (!outputWin) return;
  show = { started: Date.now(), phase: 'clicks', calAt: null };
  msg(''); tick();
};
function tick() {
  if (!show) return;
  const s = lastStatus && Date.now() - lastStatusAt < 3000 ? lastStatus : null;
  const pair = s?.pair, aFull = !!s?.full, bFull = !!s?.bFull, playing = !!s?.playing;
  const clicksDone = aFull && (!pair || bFull);
  if (show.phase === 'clicks' && (clicksDone || Date.now() - show.started > 90000)) {
    show.phase = 'calibrate'; cmd('restart');                       // Breath van het begin
    setTimeout(() => { cmd('calibrate'); show.calAt = Date.now(); }, 2000);
  }
  const left = show.calAt ? Math.max(0, 15 - Math.floor((Date.now() - show.calAt) / 1000)) : 15;
  if (show.phase === 'calibrate' && show.calAt && left === 0) show.phase = 'done';
  const st = (ok, now) => ok ? 'done' : now ? 'now' : 'todo';
  steps([
    [st(true), 'Finale instellingen geladen'],
    [st(!!s, !s), 'Projectie geopend'],
    [st(aFull, !aFull), pair ? '<b>Klik één keer op projector A</b>' : '<b>Klik één keer op de projectie</b>'],
    ...(pair ? [[st(bFull, aFull && !bFull), '<b>Klik één keer op projector B</b>']] : []),
    [st(playing && show.phase !== 'clicks', show.phase !== 'clicks' && !playing), 'Geluid start (Breath van het begin)'],
    [st(show.phase === 'done', show.phase === 'calibrate'), show.phase === 'calibrate' && show.calAt ? `Camera kalibreert: <b>raak de bol niet aan</b> (nog ${left} s)` : 'Camera kalibreren'],
    [st(show.phase === 'done'), show.phase === 'done' ? '<b>Klaar: de installatie draait.</b>' : 'Klaar']
  ]);
  if (show.phase === 'done') { log('show-start', { seconds: Math.round((Date.now() - show.started) / 1000) }); show = null; return; }
  setTimeout(tick, 500);
}

// ---------- Geluid ----------
$('play').onclick = () => cmd('play'); $('pause').onclick = () => cmd('pause'); $('restart').onclick = () => cmd('restart');
let seeking = false;
$('seek').addEventListener('input', () => { seeking = true; $('time').textContent = `${fmt(+$('seek').value)} / ${fmt(lastStatus?.duration || 672)}`; });
$('seek').addEventListener('change', () => { cmd('seek', +$('seek').value); seeking = false; });

// ---------- Human Energy-test en kalibratie ----------
const hold = on => { send('touch', { on }); $('testTouch').classList.toggle('held', on); };
$('testTouch').addEventListener('pointerdown', () => hold(true));
for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('testTouch').addEventListener(ev, () => hold(false));
$('calibrate').onclick = () => { cmd('calibrate'); log('calibrate', { source: 'dashboard' }); msg('Kalibreren: raak de bol 15 seconden niet aan.'); };

// ---------- Projectievenster ----------
async function projectorBounds() {
  if (!('getScreenDetails' in window)) return null;
  try {
    const d = await window.getScreenDetails(), ext = d.screens.filter(s => !s.isInternal);
    if (!ext.length) return null;
    const left = Math.min(...ext.map(s => s.left)), top = Math.min(...ext.map(s => s.top));
    return { left, top, width: Math.max(...ext.map(s => s.left + s.width)) - left, height: Math.max(...ext.map(s => s.top + s.height)) - top, count: ext.length };
  } catch { return null; }
}
async function openOutput(onProjectors = true) {
  wantOutput = true;
  if (outputWin && !outputWin.closed) { outputWin.focus(); return; }
  let screens = [];
  if (onProjectors && 'getScreenDetails' in window) {
    try { screens = (await window.getScreenDetails()).screens.filter(s => !s.isInternal).sort((a, b) => a.left - b.left); } catch {}
  }
  // Twee projectoren: venster A op projector 1; vanuit dat venster gaat B naar projector 2 (pair.mjs).
  const pairMode = screens.length >= 2, a = screens[0];
  const url = new URL(`./output.html${pairMode ? '?pair=1' : ''}`, location.href).href;
  const features = a ? `popup,left=${a.left},top=${a.top},width=${a.width},height=${a.height}` : 'popup,width=1280,height=400';
  if (onProjectors && !a) msg('Geen projector gevonden of geen toestemming. De projectie opent nu op dit scherm.');
  outputWin = window.open(url, 'env4-output', features);
  if (!outputWin) { msg('Chrome blokkeerde het venster. Klik in de adresbalk op het pop-up-icoon en kies Altijd toestaan.'); wantOutput = false; return; }
  if (pairMode) msg('Klik nu met de muis één keer op het beeld van projector A, daarna één keer op projector B. Beide gaan dan op volledig scherm.');
  else if (a) msg('Projectie geopend op de projector. Klik er één keer op en druk F voor volledig scherm.');
  log('output-open', { projectors: screens.length });
}
$('openOutput').onclick = () => openOutput(true);
$('openHere').onclick = () => openOutput(false);
// Ook na het herladen van het dashboard: de projectie krijgt het bericht en sluit zichzelf (en projector B).
$('closeOutput').onclick = () => { wantOutput = false; cmd('close'); outputWin?.close(); outputWin = null; msg('Projectie gesloten.'); };

// Waakhond: projectie onverwacht dicht → opnieuw openen; geen teken van leven → herladen.
setInterval(() => {
  if (!wantOutput) return;
  if (outputWin && outputWin.closed) { msg('Projectie was gesloten en wordt opnieuw geopend.'); log('output-reopen'); outputWin = null; openOutput(true); }
  else if (outputWin && lastStatusAt && Date.now() - lastStatusAt > 8000) { msg('Projectie reageerde niet en wordt herladen.'); log('output-reload'); cmd('reload'); lastStatusAt = Date.now(); }
}, 3000);

// ---------- Status ----------
const startDash = Date.now();
channel.onmessage = ({ data: s }) => {
  if (s.type === 'preview') return drawPreview(s);
  if (s.type !== 'status') return;
  lastStatus = s; lastStatusAt = Date.now();
  $('sFps').textContent = s.fps.toFixed(0); $('sFps').classList.toggle('bad', s.fps < 30);
  $('sAudio').textContent = s.needsClick ? 'Klik op projectie' : s.playing ? 'Speelt' : 'Gepauzeerd'; $('sAudio').classList.toggle('bad', !s.playing);
  $('sCamera').textContent = s.camera; if (s.cameraCaps) $('dCaps').textContent = `Instelbaar via Chrome: ${s.cameraCaps}`; $('sCamera').classList.toggle('bad', (!/aan/i.test(s.camera) || /niet gelukt|geen Dell/.test(s.camera)) && settings.detection.enabled);
  const names = { idle: 'Rust', touch: 'Aangeraakt', uncertain: 'Twijfel', calibrating: 'Kalibreren', none: 'Geen beeld' };
  $('sDetect').textContent = s.contact ? 'Aangeraakt' : (names[s.detection] || s.detection);
  $('sTouches').textContent = s.touches; $('sUptime').textContent = `${Math.floor(s.uptimeS / 3600)}u ${String(Math.floor(s.uptimeS / 60) % 60).padStart(2, '0')}m`;
  if (!seeking) { $('seek').max = Math.round(s.duration); $('seek').value = Math.round(s.time); $('time').textContent = `${fmt(s.time)} / ${fmt(s.duration)}`; }
  $('passage').textContent = s.passage ? `· ${s.passage}` : '';
  updatePhones(s.phones);
  document.querySelectorAll('.part').forEach(r => r.classList.toggle('now', r.dataset.part === s.passage));
  $('outputState').textContent = `Projectie open · ${s.screen}`;
  $('summary').textContent = `${s.playing ? 'Breath speelt' : 'Breath staat stil'} · ${s.passage || ''} · ${s.fps.toFixed(0)} beelden per seconde.`;
  if (s.errors?.length) msg(`Melding van de projectie: ${s.errors.at(-1)}`);
};
setInterval(() => { if (Date.now() - lastStatusAt > 3000) { $('outputState').textContent = 'Projectie dicht'; $('summary').textContent = 'Open de projectie om te beginnen.'; } }, 1000);

// ---------- Presets ----------
function fillPresets() {
  const list = $('presetList'), mine = listPresets(); list.textContent = '';
  for (const n of Object.keys(BUILTIN_PRESETS)) list.add(new Option(`${n} (vast)`, `b:${n}`));
  for (const n of Object.keys(mine)) list.add(new Option(n, `u:${n}`));
}
$('presetLoad').onclick = () => {
  const v = $('presetList').value; if (!v) return;
  const [kind, name] = [v.slice(0, 1), v.slice(2)];
  settings = kind === 'b' ? builtinPreset(name, settings) : normalizeSettings(listPresets()[name]);
  render(); commit(); msg(`Preset '${name}' geladen.`);
};
$('presetSave').onclick = () => { const n = prompt('Naam voor deze preset:', 'Transfo'); if (!n) return; savePreset(n.trim(), settings); fillPresets(); $('presetList').value = `u:${n.trim()}`; msg(`Bewaard als '${n.trim()}'.`); };
$('presetDelete').onclick = () => { const v = $('presetList').value; if (!v?.startsWith('u:')) return msg('Vaste presets kunnen niet verwijderd worden.'); deletePreset(v.slice(2)); fillPresets(); };
$('resetAll').onclick = () => { if (!confirm('Alle instellingen terugzetten naar de standaard?')) return; settings = resetSettings(); render(); commit(); };
const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
$('presetExport').onclick = () => download(`energy-never-dies-v4-${stamp()}.json`, JSON.stringify({ kind: 'energy-v4-presets', current: settings, layout, presets: listPresets() }, null, 2), 'application/json');
$('presetImport').onclick = () => $('importFile').click();
$('importFile').onchange = async e => {
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (data.kind !== 'energy-v4-presets') throw Error('Dit is geen V4-presetbestand.');
    for (const [n, s] of Object.entries(data.presets || {})) savePreset(n, normalizeSettings(s));
    if (data.current) { settings = normalizeSettings(data.current); commit(); }
    if (data.layout) { layout = data.layout; saveLayout(layout); send('layout'); }
    fillPresets(); render(); msg('Presets geïmporteerd.');
  } catch (err) { msg(`Importeren mislukt: ${err.message}`); }
  e.target.value = '';
};

// ---------- Logboek ----------
const updateLogCount = () => { $('logCount').textContent = `${readLog().length} regels`; };
$('logCsv').onclick = () => download(`energy-never-dies-log-${stamp()}.csv`, logToCsv(readLog()), 'text/csv');
$('logJson').onclick = () => download(`energy-never-dies-log-${stamp()}.json`, JSON.stringify(readLog(), null, 1), 'application/json');
$('logClear').onclick = () => { if (confirm('Logboek wissen? Exporteer het eerst als je het nodig hebt.')) { clearLog(); updateLogCount(); } };
setInterval(updateLogCount, 5000);

addEventListener('storage', e => { if (e.key === 'env4-output-layout') { layout = loadLayout(); render(); } });
fillPresets(); render(); updateLogCount();
