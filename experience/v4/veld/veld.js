// Veldonderzoek en status op de telefoon van de maker.
// Observaties en notities blijven alleen op deze telefoon (localStorage). Geen namen, geen beelden.
// De status is alleen-lezen: de pagina luistert naar het levensteken van de installatie en stuurt zelf niets.
import mqtt from '../phone/vendor/mqtt.esm.js';
import { brokers, TOPIC } from '../phone/link.mjs';

const $ = id => document.getElementById(id);
const KEY_OBS = 'env4-veld-obs', KEY_NOTES = 'env4-veld-notes';
const load = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { toast('Opslaan mislukt'); } };
const pad = n => String(n).padStart(2, '0');
const clock = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1600); }

// ---------- Tabs ----------
document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('main section').forEach(s => s.hidden = s.id !== b.dataset.tab);
  if (b.dataset.tab === 'data') renderData();
  if (b.dataset.tab === 'notities') renderNotes();
  scrollTo(0, 0);
});

// ---------- Bezoeker ----------
document.querySelectorAll('.chips').forEach(group => group.addEventListener('click', e => {
  const chip = e.target.closest('.chip'); if (!chip) return;
  if (group.hasAttribute('data-single')) group.querySelectorAll('.chip').forEach(c => c !== chip && c.classList.remove('on'));
  chip.classList.toggle('on');
}));
const picked = q => [...document.querySelectorAll(`[data-q="${q}"] .chip.on`)].map(c => c.textContent.trim());

function nextNumber() { const obs = load(KEY_OBS); return obs.reduce((m, o) => Math.max(m, o.n), 0) + 1; }
function renderVisitor() {
  const obs = load(KEY_OBS);
  $('visitorTitle').textContent = `Bezoeker ${pad(nextNumber())}`;
  $('savedCount').textContent = `${obs.length} opgeslagen`;
}

$('save').onclick = () => {
  const o = { n: nextNumber(), t: new Date().toISOString(), groep: picked('groep')[0] || '', eerste: picked('eerste')[0] || '',
    gedrag: picked('gedrag'), duur: picked('duur')[0] || '', extra: $('extra').value.trim() };
  if (!o.groep && !o.eerste && !o.gedrag.length && !o.duur && !o.extra) { toast('Nog niets aangeduid'); return; }
  const obs = load(KEY_OBS); obs.push(o); save(KEY_OBS, obs);
  document.querySelectorAll('.chip.on').forEach(c => c.classList.remove('on')); $('extra').value = '';
  toast(`Bezoeker ${pad(o.n)} opgeslagen`); renderVisitor(); scrollTo(0, 0);
};

// ---------- Notities ----------
$('noteSave').onclick = () => {
  const text = $('noteText').value.trim(); if (!text) return;
  const notes = load(KEY_NOTES); notes.push({ t: new Date().toISOString(), text }); save(KEY_NOTES, notes);
  $('noteText').value = ''; toast('Notitie bewaard'); renderNotes();
};
function renderNotes() {
  const notes = load(KEY_NOTES);
  $('noteList').innerHTML = notes.length ? notes.map((x, i) => ({ x, i })).reverse().map(({ x, i }) =>
    `<div class="item"><div><small>${clock(x.t)}</small>${esc(x.text)}</div><button data-del-note="${i}" aria-label="Verwijder">×</button></div>`).join('')
    : '<div class="item"><div><small>Nog geen notities.</small></div></div>';
}
$('noteList').onclick = e => { const i = e.target.dataset.delNote; if (i == null || !confirm('Deze notitie verwijderen?')) return;
  const notes = load(KEY_NOTES); notes.splice(+i, 1); save(KEY_NOTES, notes); renderNotes(); };

// ---------- Data ----------
function count(list, values) { const m = new Map(values.map(v => [v, 0])); list.forEach(v => m.set(v, (m.get(v) || 0) + 1)); return m; }
const optionsOf = q => [...document.querySelectorAll(`[data-q="${q}"] .chip`)].map(c => c.textContent.trim());
function rows(map, total) {
  return [...map].map(([k, v]) => `<div class="row"><span>${esc(k || '—')}</span><span>${v}${total ? ` · ${Math.round(v / total * 100)}%` : ''}</span></div>`).join('');
}
function renderData() {
  const obs = load(KEY_OBS), n = obs.length;
  const groep = count(obs.map(o => o.groep).filter(Boolean), optionsOf('groep'));
  const beide = obs.filter(o => o.gedrag.includes('Probeert beide interacties')).length;
  $('stats').innerHTML = `<div><b>${n}</b><small>bezoekers</small></div><div><b>${groep.get('Groep') || 0}</b><small>in groep</small></div>`
    + `<div><b>${obs.filter(o => o.gedrag.includes('Heeft hulp nodig')).length}</b><small>hulp nodig</small></div><div><b>${beide}</b><small>beide interacties</small></div>`;
  $('sumEerste').innerHTML = rows(count(obs.map(o => o.eerste).filter(Boolean), optionsOf('eerste')), n);
  const g = new Map(optionsOf('gedrag').map(v => [v, 0])); obs.forEach(o => o.gedrag.forEach(v => g.set(v, (g.get(v) || 0) + 1)));
  $('sumGedrag').innerHTML = rows(g, n);
  $('sumDuur').innerHTML = rows(count(obs.map(o => o.duur).filter(Boolean), optionsOf('duur')), n);
  $('obsList').innerHTML = n ? obs.map((o, i) => ({ o, i })).reverse().slice(0, 15).map(({ o, i }) =>
    `<div class="item"><div><small>Bezoeker ${pad(o.n)} · ${clock(o.t)}</small>${esc([o.groep, o.eerste, o.duur].filter(Boolean).join(' · ') || '—')}${o.gedrag.length ? `<small>${esc(o.gedrag.join(', '))}</small>` : ''}${o.extra ? `<small>“${esc(o.extra)}”</small>` : ''}</div><button data-del-obs="${i}" aria-label="Verwijder">×</button></div>`).join('')
    : '<div class="item"><div><small>Nog geen bezoekers opgeslagen.</small></div></div>';
}
$('obsList').onclick = e => { const i = e.target.dataset.delObs; if (i == null || !confirm('Deze bezoeker verwijderen?')) return;
  const obs = load(KEY_OBS); obs.splice(+i, 1); save(KEY_OBS, obs); renderData(); renderVisitor(); };

const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
async function exportCsv(name, header, lines) {
  const text = '﻿' + [header, ...lines].map(r => r.map(cell).join(';')).join('\r\n');
  const file = new File([text], name, { type: 'text/csv' });
  try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; } } catch (e) { if (e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const stamp = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`; };
$('csvObs').onclick = () => {
  const gedrag = optionsOf('gedrag');
  exportCsv(`veldonderzoek-bezoekers_${stamp()}.csv`, ['bezoeker', 'tijd', 'alleen_of_groep', 'eerste_actie', ...gedrag, 'verblijfsduur', 'extra'],
    load(KEY_OBS).map(o => [o.n, clock(o.t), o.groep, o.eerste, ...gedrag.map(g => o.gedrag.includes(g) ? 1 : 0), o.duur, o.extra]));
};
$('csvNotes').onclick = () => exportCsv(`veldonderzoek-notities_${stamp()}.csv`, ['tijd', 'notitie'], load(KEY_NOTES).map(x => [clock(x.t), x.text]));
$('wipe').onclick = () => {
  if (!confirm('Alle bezoekers en notities op deze telefoon wissen? Exporteer eerst. Dit kan niet ongedaan gemaakt worden.')) return;
  save(KEY_OBS, []); save(KEY_NOTES, []); renderData(); renderVisitor(); toast('Gewist');
};

// ---------- Status (alleen luisteren) ----------
const fmt = s => `${Math.floor(s / 60)}:${pad(Math.floor(s % 60))}`;
const dur = s => s >= 3600 ? `${Math.floor(s / 3600)} u ${pad(Math.floor(s % 3600 / 60))} min` : `${Math.floor(s / 60)} min`;
const METHOD = { M0: 'A', M1: 'B · Helderheid', M2: 'C · Licht aan de rand', M3: 'D · Straal staat stil', M4: 'E · Kleur', M5: 'F · Combinatie' };
let lastAlive = 0, lastMsg = null;
const clients = brokers().map(url => {
  const c = mqtt.connect(url, { clientId: 'veld-' + Math.random().toString(36).slice(2, 10), keepalive: 20, reconnectPeriod: 3000, connectTimeout: 8000, clean: true, protocolVersion: 4 });
  c.url = url;
  c.on('connect', () => c.subscribe(`${TOPIC}/alive`));
  c.on('message', (_t, buf) => { try { lastMsg = JSON.parse(buf.toString()); lastAlive = Date.now(); } catch {} });
  return c;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) clients.forEach(c => { if (!c.connected) c.reconnect(); }); });

function renderStatus() {
  const age = lastAlive ? (Date.now() - lastAlive) / 1000 : Infinity, online = clients.some(c => c.connected);
  const dot = $('aliveDot'); dot.className = 'dot ' + (age < 10 ? 'ok' : age < 30 ? 'warn' : 'bad');
  $('aliveText').textContent = !online ? 'Deze telefoon heeft geen verbinding' : age < 10 ? 'Installatie online' : lastAlive ? 'Installatie geeft geen signaal' : 'Wachten op de installatie…';
  $('aliveSub').textContent = lastAlive ? `laatste signaal ${Math.round(age)} s geleden${age >= 10 ? ' · telefoons van bezoekers komen nu niet door' : ''}` : 'de Mac stuurt elke 4 s een signaal';
  const st = lastMsg?.st, r = [];
  if (lastMsg) r.push(['Deel', lastMsg.part || '—']);
  if (st) {
    r.push(['Soundscape', `${st.play ? 'speelt' : 'gepauzeerd'} · ${fmt(st.t)} / ${fmt(st.d)}`]);
    if (st.click) r.push(['Let op', 'projectie wacht op een klik']);
    r.push(['Beelden per seconde', st.fps], ['Projectie', st.scr], ['Camera', st.cam], ['Detectie', `${METHOD[st.m] || st.m} · ${st.det}`],
      ['Aanrakingen bol', st.n], ['Bezoekers die nu tekenen', st.draw], ['Draait sinds', dur(st.up)]);
    if (st.err) r.push(['Laatste fout', st.err]);
  } else if (lastMsg) r.push(['Details', 'herstart de projectie om meer te zien']);
  $('statusRows').innerHTML = r.length ? r.map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('') : '<div class="row"><span>Nog geen gegevens</span><span></span></div>';
  $('brokerRows').innerHTML = clients.map(c => `<div class="row"><span>${esc(c.url.replace(/^wss?:\/\//, '').split(/[:/]/)[0])}</span><span>${c.connected ? 'verbonden' : 'geen verbinding'}</span></div>`).join('');
}
setInterval(renderStatus, 1000);

renderVisitor(); renderStatus();
