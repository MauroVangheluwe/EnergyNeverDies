// Energy Never Dies · telefoon: tekenen (het beeld op de muur reageert) → vragen → bedankt.
import { PhoneLink } from './link.mjs';
import { QUESTIONS } from './questions.js';

const $ = id => document.getElementById(id);
const COLORS = ['#5AA8FF', '#9FF0FF', '#B05CFF', '#19E0B5', '#FF7DB8', '#FFD84A'];
const id = sessionStorage.getItem('end-id') || Math.random().toString(36).slice(2, 12);
sessionStorage.setItem('end-id', id);
let color = COLORS[Math.floor(Math.random() * COLORS.length)];
let aliveAt = 0;

// ---------- Schermen ----------
function show(name) {
  document.querySelectorAll('.screen').forEach(s => { s.classList.remove('active', 'shown'); });
  const s = $(name); s.classList.add('active'); requestAnimationFrame(() => requestAnimationFrame(() => s.classList.add('shown')));
  if (name === 'draw') resize();
}
requestAnimationFrame(() => $('intro').classList.add('shown'));

// ---------- Kleur ----------
for (const c of COLORS) {
  const b = document.createElement('button');
  b.className = 'swatch'; b.style.setProperty('--c', c); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', c);
  b.setAttribute('aria-checked', c === color); b.onclick = () => { color = c; document.querySelectorAll('.swatch').forEach(x => x.setAttribute('aria-checked', x === b)); };
  $('swatches').append(b);
}

// ---------- Verbinding ----------
const link = new PhoneLink((sub, data) => {
  if (sub === 'alive') aliveAt = Date.now();
  if (sub === `ack/${id}`) { clearQueue(data.n); }
}, () => updateStatus());
function updateStatus() {
  const live = link.online && Date.now() - aliveAt < 10000;
  $('status').classList.toggle('live', live);
  $('status').textContent = live ? 'De installatie ziet je' : link.online ? 'Wachten op de installatie…' : link.wasOnline ? 'Verbinding even weg, teken gerust verder' : 'Verbinden…';
}
setInterval(updateStatus, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { link.wake(); trySend(); } });
addEventListener('online', () => link.wake());

// ---------- Tekenen ----------
const pad = $('pad'), ctx = pad.getContext('2d');
let W = 0, H = 0, dpr = 1, stroke = 0, buffer = [], last = null, drawing = false, strokeStart = 0;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); W = pad.clientWidth; H = pad.clientHeight;
  pad.width = W * dpr; pad.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#04060f'; ctx.fillRect(0, 0, W, H);
}
addEventListener('resize', () => { if ($('draw').classList.contains('active')) resize(); });

function line(a, b) {
  // Eén dunne lijn met zachte gloed (schaduw) in plaats van twee lagen: geen 'pareltjes' op de verbindingen.
  ctx.lineCap = 'round'; ctx.strokeStyle = color; ctx.shadowColor = color; ctx.shadowBlur = 26;
  ctx.globalAlpha = 0.55; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  ctx.shadowBlur = 0; ctx.globalAlpha = 1;
}
// Het spoor op de telefoon dooft langzaam uit, net als op de muur.
(function fade() {
  requestAnimationFrame(fade);
  if (!$('draw').classList.contains('active')) return;
  ctx.fillStyle = 'rgba(4, 6, 15, 0.045)'; ctx.fillRect(0, 0, W, H);
})();

const point = e => ({ x: e.clientX, y: e.clientY });
pad.addEventListener('pointerdown', e => {
  pad.setPointerCapture(e.pointerId); drawing = true; stroke++; last = point(e); strokeStart = e.timeStamp;
  buffer.push([+(last.x / W).toFixed(3), +(last.y / H).toFixed(3), 0]); $('hint').classList.add('gone');
});
pad.addEventListener('pointermove', e => {
  if (!drawing) return;
  for (const ev of e.getCoalescedEvents?.() || [e]) {
    const p = point(ev); if (Math.hypot(p.x - last.x, p.y - last.y) < 2) continue;
    line(last, p); last = p; buffer.push([+(p.x / W).toFixed(3), +(p.y / H).toFixed(3), Math.round(ev.timeStamp - strokeStart)]); // tijd per punt: vloeiend afspelen op de muur
  }
});
const end = () => { if (!drawing) return; drawing = false; flush(true); };
pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
// Punten 20 keer per seconde doorsturen (klein en snel genoeg om vloeiend te ogen op de muur).
function flush(isEnd = false) {
  if (!buffer.length && !isEnd) return;
  const p = buffer.splice(0, 60);
  link.send('draw', { id, c: color, s: stroke, p, e: isEnd ? 1 : 0 });
  if (buffer.length) flush(isEnd);
}
setInterval(() => drawing && flush(), 50);

// ---------- Vragen ----------
const answers = {};
function buildForm() {
  const form = $('form'); form.textContent = '';
  for (const q of QUESTIONS) {
    const box = document.createElement('fieldset'); box.className = 'q'; box.dataset.id = q.id;
    if (q.type === 'choice') {
      box.innerHTML = `<legend>${q.q}</legend><div class="chips"></div>`;
      for (const o of q.options) {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = o; b.setAttribute('aria-pressed', 'false');
        b.onclick = () => { const on = answers[q.id] !== o; answers[q.id] = on ? o : undefined;
          box.querySelectorAll('.chip').forEach(x => x.setAttribute('aria-pressed', on && x === b)); conditions(); };
        box.querySelector('.chips').append(b);
      }
    } else {
      const field = q.long ? document.createElement('textarea') : document.createElement('input');
      field.maxLength = q.max || 200; field.placeholder = q.placeholder || ''; field.id = 'q-' + q.id;
      field.addEventListener('input', () => { answers[q.id] = field.value.trim() || undefined; });
      box.innerHTML = `<label class="qt" for="q-${q.id}">${q.q}</label>`; box.append(field);
    }
    form.append(box);
  }
  conditions();
}
function conditions() {
  for (const q of QUESTIONS) {
    if (!q.showIf) continue;
    const ok = Object.entries(q.showIf).every(([k, v]) => answers[k] === v);
    document.querySelector(`.q[data-id="${q.id}"]`).classList.toggle('hidden', !ok);
    if (!ok) answers[q.id] = undefined;
  }
}
buildForm();

// ---------- Versturen: blijft proberen tot de installatie bevestigt ----------
const QKEY = 'end-answer-queue';
const queue = () => { try { return JSON.parse(localStorage.getItem(QKEY)) || []; } catch { return []; } };
const saveQueue = q => localStorage.setItem(QKEY, JSON.stringify(q));
function clearQueue(n) { saveQueue(queue().filter(x => x.n !== n)); if (!queue().length) $('sent').textContent = 'Je antwoorden zijn goed aangekomen.'; }
function trySend() { for (const item of queue()) link.send('answer', item, 1); }
setInterval(trySend, 4000);

$('send').onclick = () => {
  const clean = Object.fromEntries(Object.entries(answers).filter(([, v]) => v !== undefined));
  const item = { id, n: Date.now(), t: new Date().toISOString(), c: color, a: clean };
  saveQueue([...queue(), item]); trySend();
  $('sent').textContent = 'Je antwoorden worden verstuurd…';
  show('thanks');
};

// ---------- Navigatie ----------
$('begin').onclick = () => show('draw');
$('done').onclick = () => { flush(true); show('ask'); };
$('again').onclick = () => { $('hint').classList.remove('gone'); show('draw'); };
