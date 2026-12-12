// Energy Never Dies · telefoon: kleur kiezen → tekenen (de muur reageert) → afsluiting → (vrijblijvend) 4 tikjes.
import { PhoneLink } from './link.mjs';
import { QUESTIONS } from './questions.js';
import { Field } from './field.mjs';

const $ = id => document.getElementById(id);
const COLORS = ['#5AA8FF', '#9FF0FF', '#B05CFF', '#19E0B5', '#FF7DB8', '#FFD84A'];
const id = sessionStorage.getItem('end-id') || Math.random().toString(36).slice(2, 12);
sessionStorage.setItem('end-id', id);
let color = sessionStorage.getItem('end-color') || COLORS[Math.floor(Math.random() * COLORS.length)];
let aliveAt = 0, current = 'intro';

// ---------- Meting: één anonieme samenvatting per bezoek, ook zonder antwoorden ----------
// Wordt na elke wijziging opnieuw verstuurd tot de installatie bevestigt (nieuwste versie telt).
const S = (() => { try { const o = JSON.parse(sessionStorage.getItem('end-summary')); if (o?.sid === id) return o; } catch {} return null; })() || {
  sid: id, v: 0, opened: new Date().toISOString(), color, firstSec: null, drawStarted: false, sent: 0, sessions: 0, drawSec: 0,
  clears: 0, done: 0, fbStarted: false, fbDone: false, errors: 0, parts: '', answers: {}, activeSec: 0
};
const openedPerf = performance.now();
let ackedV = -1, partsSeen = new Set(S.parts ? S.parts.split(' / ') : []);
function bump() { S.v++; try { sessionStorage.setItem('end-summary', JSON.stringify(S)); } catch {} sendSummary(); }
function sendSummary() { if (S.v > ackedV) link.send('session', S, 1); }

// ---------- Achtergrond: het veld in de kleuren van het deel dat nu speelt ----------
const field = new Field($('field'));

// ---------- Schermen ----------
let drawEnter = 0;
function show(name) {
  if (current === 'draw' && drawEnter) { S.drawSec = Math.round((S.drawSec + (performance.now() - drawEnter) / 1000) * 10) / 10; drawEnter = 0; bump(); }
  current = name;
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active', 'shown'));
  const s = $(name); s.classList.add('active'); requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('shown')));
  document.body.classList.toggle('drawing', name === 'draw'); document.body.classList.toggle('ending', name === 'end');
  if (name === 'draw') { resize(); drawEnter = performance.now(); S.sessions++; bump(); }
}
requestAnimationFrame(() => $('intro').classList.add('shown'));
document.querySelectorAll('[data-back]').forEach(b => b.onclick = () => show(b.dataset.back));

// ---------- Kleur ----------
function setColor(c) {
  color = c; S.color = c; sessionStorage.setItem('end-color', c);
  document.documentElement.style.setProperty('--me', c);
  document.querySelectorAll('.swatch').forEach(x => x.setAttribute('aria-checked', x.dataset.c === c));
}
for (const c of COLORS) {
  const b = document.createElement('button');
  b.className = 'swatch'; b.dataset.c = c; b.style.setProperty('--c', c); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', 'Kleur ' + c);
  b.onclick = () => setColor(c); $('swatches').append(b);
}
setColor(color);

// ---------- Verbinding ----------
const link = new PhoneLink((sub, data) => {
  if (sub === 'alive') {
    aliveAt = Date.now(); if (data?.c) field.setColors(data.c);
    if (current === 'draw' && data?.part && !partsSeen.has(data.part)) { partsSeen.add(String(data.part).slice(0, 30)); S.parts = [...partsSeen].join(' / '); bump(); }
  }
  if (sub === `ack/${id}` && Number.isFinite(data?.sv)) ackedV = Math.max(ackedV, data.sv);
}, () => updateStatus());
function updateStatus() {
  const live = link.online && Date.now() - aliveAt < 10000;
  $('status').classList.toggle('live', live);
  $('status').textContent = live ? 'De muur ziet je' : link.online ? 'Wachten op de installatie…' : link.wasOnline ? 'Even geen verbinding' : 'Verbinden…';
}
setInterval(updateStatus, 1000);
setInterval(sendSummary, 3000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { link.wake(); sendSummary(); } });
addEventListener('online', () => link.wake());

// ---------- Tekenen ----------
const pad = $('pad'), ctx = pad.getContext('2d');
let W = 0, H = 0, dpr = 1, stroke = 0, buffer = [], last = null, drawing = false, strokeStart = 0, strokeStartPerf = 0, strokeFailed = false;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); W = pad.clientWidth; H = pad.clientHeight;
  pad.width = W * dpr; pad.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
}
addEventListener('resize', () => { if (current === 'draw') resize(); });
function line(a, b) {
  ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 22;
  ctx.globalAlpha = 0.75; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
(function fade() {      // het spoor op de telefoon dooft langzaam uit; het veld eronder blijft zichtbaar
  requestAnimationFrame(fade);
  if (current !== 'draw') return;
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'source-over';
})();
const point = e => ({ x: e.clientX, y: e.clientY });
pad.addEventListener('pointerdown', e => {
  pad.setPointerCapture(e.pointerId); drawing = true; stroke++; strokeFailed = false; last = point(e); strokeStart = e.timeStamp; strokeStartPerf = e.timeStamp;
  buffer.push([+(last.x / W).toFixed(3), +(last.y / H).toFixed(3), 0]); $('hint').classList.add('gone');
  if (!S.drawStarted) { S.drawStarted = true; S.firstSec = Math.round((performance.now() - openedPerf) / 100) / 10; bump(); }
  if (stroke >= 2) $('done').classList.add('nudge');
});
pad.addEventListener('pointermove', e => {
  if (!drawing) return;
  for (const ev of e.getCoalescedEvents?.() || [e]) {
    const p = point(ev); if (Math.hypot(p.x - last.x, p.y - last.y) < 2) continue;
    line(last, p); last = p; buffer.push([+(p.x / W).toFixed(3), +(p.y / H).toFixed(3), Math.round(ev.timeStamp - strokeStart)]); // tijd per punt: vloeiend afspelen
  }
});
const end = () => { if (!drawing) return; drawing = false; S.activeSec = Math.round(((S.activeSec || 0) + (performance.now() - strokeStartPerf) / 1000) * 10) / 10; flush(true); }; // actief tekenen = vinger op het scherm
pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
function flush(isEnd = false) {
  if (!buffer.length && !isEnd) return;
  const p = buffer.splice(0, 60);
  const ok = link.send('draw', { id, c: color, s: stroke, p, e: isEnd ? 1 : 0 });
  if (!ok) strokeFailed = true;
  if (buffer.length) return flush(isEnd);
  if (isEnd) { if (strokeFailed) S.errors++; else S.sent++; bump(); }   // tekening verstuurd of mislukt
}
let lastSent = 0;
setInterval(() => {       // 20× per seconde doorsturen; ligt de vinger stil, blijf de laatste plek doorgeven
  if (!drawing) return;
  if (!buffer.length && last && performance.now() - lastSent > 120) buffer.push([+(last.x / W).toFixed(3), +(last.y / H).toFixed(3), Math.round(performance.now() - strokeStartPerf)]);
  if (buffer.length) { lastSent = performance.now(); flush(); }
}, 50);

// ---------- Vragen (vrijblijvend): één per pagina, één tik, dan automatisch verder ----------
let qi = 0;
function renderQuestion() {
  const q = QUESTIONS[qi];
  $('steps').innerHTML = QUESTIONS.map((_, i) => `<i class="${i <= qi ? 'on' : ''}"></i>`).join('');
  $('askBody').innerHTML = `<h2>${q.q}</h2><div class="options">${q.options.map(o => `<button class="option${S.answers[q.id] === o ? ' picked' : ''}">${o}</button>`).join('')}</div>
    <p class="ask-note">${qi + 1} van ${QUESTIONS.length}</p>`;
  $('askBody').querySelectorAll('.option').forEach((b, i) => b.onclick = () => {
    S.answers[q.id] = q.options[i]; b.classList.add('picked'); bump();
    setTimeout(() => { if (qi < QUESTIONS.length - 1) { qi++; fadeQuestion(); } else finish(); }, 280);
  });
}
function fadeQuestion() { const s = $('ask'); s.classList.remove('shown'); setTimeout(() => { renderQuestion(); s.classList.add('shown'); }, 220); }
$('askBack').onclick = () => { if (qi > 0) { qi--; fadeQuestion(); } else show('end'); };
function finish() {
  S.fbDone = true; bump();
  $('toAsk').hidden = true; $('thanksNote').hidden = false;
  show('end');
}

// ---------- Navigatie ----------
$('begin').onclick = () => show('draw');
$('done').onclick = () => { if (drawing) end(); S.done++; bump(); show('end'); };
$('again').onclick = () => { $('hint').classList.remove('gone'); show('draw'); };
$('toAsk').onclick = () => { if (!S.fbStarted) { S.fbStarted = true; bump(); } qi = 0; renderQuestion(); show('ask'); };
if (S.fbDone) { $('toAsk').hidden = true; $('thanksNote').hidden = false; }
bump();   // bezoek geopend
