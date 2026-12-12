// Veldonderzoek en status op de telefoon van de maker.
// Observaties en notities staan op deze telefoon (localStorage) én worden naar de Mac gestuurd, die ze bewaart
// en bevestigt. Wat nog niet bevestigd is, wordt elke 3 s opnieuw verstuurd. Geen namen, geen beelden.
// De status is alleen-lezen: de pagina luistert naar het levensteken van de installatie en stuurt zelf niets.
import mqtt from '../phone/vendor/mqtt.esm.js';
import { brokers, TOPIC } from '../phone/link.mjs';

const $ = id => document.getElementById(id);
const KEY_OBS = 'env4-veld-obs', KEY_NOTES = 'env4-veld-notes', KEY_DEL = 'env4-veld-del';
const newId = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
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
  if (b.dataset.tab === 'data') { renderData(); askSummary(); }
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
  const wait = pending().length;
  $('savedCount').textContent = `${obs.length} opgeslagen` + (obs.length ? (wait ? ` · ${wait} wacht op de Mac…` : ' · alles op de Mac ✓') : '');
}

$('save').onclick = () => {
  const o = { id: newId(), n: nextNumber(), t: new Date().toISOString(), groep: picked('groep')[0] || '', eerste: picked('eerste')[0] || '',
    gedrag: picked('gedrag'), duur: picked('duur')[0] || '', extra: $('extra').value.trim() };
  if (!o.groep && !o.eerste && !o.gedrag.length && !o.duur && !o.extra) { toast('Nog niets aangeduid'); return; }
  const obs = load(KEY_OBS); obs.push(o); save(KEY_OBS, obs);
  document.querySelectorAll('.chip.on').forEach(c => c.classList.remove('on')); $('extra').value = '';
  toast(`Bezoeker ${pad(o.n)} opgeslagen`); renderVisitor(); scrollTo(0, 0); flush();
};

// ---------- Notities ----------
$('noteSave').onclick = () => {
  const text = $('noteText').value.trim(); if (!text) return;
  const notes = load(KEY_NOTES); notes.push({ id: newId(), t: new Date().toISOString(), text }); save(KEY_NOTES, notes);
  $('noteText').value = ''; toast('Notitie bewaard'); renderNotes(); flush();
};
function renderNotes() {
  const notes = load(KEY_NOTES);
  $('noteList').innerHTML = notes.length ? notes.map((x, i) => ({ x, i })).reverse().map(({ x, i }) =>
    `<div class="item"><div><small>${clock(x.t)}${x.ok ? ' · op de Mac ✓' : ' · wacht op de Mac…'}</small>${esc(x.text)}</div><button data-del-note="${i}" aria-label="Verwijder">×</button></div>`).join('')
    : '<div class="item"><div><small>Nog geen notities.</small></div></div>';
}
$('noteList').onclick = e => { const i = e.target.dataset.delNote; if (i == null || !confirm('Deze notitie verwijderen?')) return;
  const notes = load(KEY_NOTES); markDeleted(notes[+i]); notes.splice(+i, 1); save(KEY_NOTES, notes); renderNotes(); };

// ---------- Data ----------
function count(list, values) { const m = new Map(values.map(v => [v, 0])); list.forEach(v => m.set(v, (m.get(v) || 0) + 1)); return m; }
const optionsOf = q => [...document.querySelectorAll(`[data-q="${q}"] .chip`)].map(c => c.textContent.trim());
function rows(map, total) {
  return [...map].map(([k, v]) => `<div class="row"><span>${esc(k || '—')}</span><span>${v}${total ? ` · ${Math.round(v / total * 100)}%` : ''}</span></div>`).join('');
}
const tiles = list => list.map(([k, v]) => `<div><small>${esc(k)}</small><strong>${esc(v)}</strong></div>`).join('');
const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '—';
function renderInstall(m) {
  if (!m) return;
  $('instInfo').textContent = `${m.label} · bijgewerkt ${clock(m.at)}`;
  $('instGrid').innerHTML = tiles([['Telefoonbezoeken', m.n], ['Tekenden', `${m.drew} · ${pct(m.drew, m.n)}`], ['Tekening verstuurd', `${m.sent} · ${pct(m.sent, m.n)}`],
    ['Klaar met tekenen', `${m.done} · ${pct(m.done, m.n)}`], ['Vragen afgerond', `${m.fbDone} · ${pct(m.fbDone, m.n)}`], ['Samen getekend', `${m.together} · ${pct(m.together, m.n)}`],
    ['Eerste aanraking', m.first == null ? '—' : `${m.first} s`], ['Actieve tekentijd', m.active == null ? '—' : `${m.active} s`],
    ['Aanrakingen bol', m.touches], ['Vastgehouden', m.touchMed == null ? '—' : `${m.touchMed} s`], ['Fouten', m.errors]]);
  $('instQ').innerHTML = Object.entries(m.q || {}).map(([q, opts]) => { const tot = Object.values(opts).reduce((a, b) => a + b, 0);
    return `<h3>${esc(q)}</h3><div class="rows">${Object.entries(opts).map(([o, c]) => `<div class="row"><span>${esc(o)}</span><span>${c} · ${pct(c, tot)}</span></div>`).join('')}</div>`; }).join('');
}
let lastSum = 0;
function askSummary() { if ($('data').hidden) return; clients.forEach(c => c.connected && c.publish(`${TOPIC}/veld`, '{"kind":"sum"}'));
  if (lastSum && Date.now() - lastSum > 25000) $('instInfo').textContent = 'Geen antwoord van de Mac. Staat de projectie aan?'; else if (!lastSum) $('instInfo').textContent = 'Ophalen bij de Mac…'; }
function renderData() {
  const obs = load(KEY_OBS), n = obs.length;
  const groep = count(obs.map(o => o.groep).filter(Boolean), optionsOf('groep'));
  const beide = obs.filter(o => o.gedrag.includes('Probeert beide interacties')).length;
  $('stats').innerHTML = tiles([['Bezoekers', n], ['In groep', groep.get('Groep') || 0], ['Hulp nodig', obs.filter(o => o.gedrag.includes('Heeft hulp nodig')).length], ['Beide interacties', beide]]);
  $('sumEerste').innerHTML = rows(count(obs.map(o => o.eerste).filter(Boolean), optionsOf('eerste')), n);
  const g = new Map(optionsOf('gedrag').map(v => [v, 0])); obs.forEach(o => o.gedrag.forEach(v => g.set(v, (g.get(v) || 0) + 1)));
  $('sumGedrag').innerHTML = rows(g, n);
  $('sumDuur').innerHTML = rows(count(obs.map(o => o.duur).filter(Boolean), optionsOf('duur')), n);
  $('obsList').innerHTML = n ? obs.map((o, i) => ({ o, i })).reverse().slice(0, 15).map(({ o, i }) =>
    `<div class="item"><div><small>Bezoeker ${pad(o.n)} · ${clock(o.t)}${o.ok ? ' · op de Mac ✓' : ' · wacht op de Mac…'}</small>${esc([o.groep, o.eerste, o.duur].filter(Boolean).join(' · ') || '—')}${o.gedrag.length ? `<small>${esc(o.gedrag.join(', '))}</small>` : ''}${o.extra ? `<small>“${esc(o.extra)}”</small>` : ''}</div><button data-del-obs="${i}" aria-label="Verwijder">×</button></div>`).join('')
    : '<div class="item"><div><small>Nog geen bezoekers opgeslagen.</small></div></div>';
}
$('obsList').onclick = e => { const i = e.target.dataset.delObs; if (i == null || !confirm('Deze bezoeker verwijderen?')) return;
  const obs = load(KEY_OBS); markDeleted(obs[+i]); obs.splice(+i, 1); save(KEY_OBS, obs); renderData(); renderVisitor(); };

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
  if (pending().length && !confirm('Nog niet alles staat op de Mac. Toch wissen?')) return;
  if (!confirm('Alle bezoekers en notities op deze telefoon wissen? Op de Mac blijven ze bewaard.')) return;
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
  c.on('connect', () => { c.subscribe([`${TOPIC}/alive`, `${TOPIC}/ack/#`]); flush(); });
  c.on('message', (topic, buf) => { try {
    const sub = topic.slice(TOPIC.length + 1), m = JSON.parse(buf.toString());
    if (sub === 'alive') { lastMsg = m; lastAlive = Date.now(); }
    else if (sub === 'ack/veld-sum') { lastSum = Date.now(); renderInstall(m); }
    else if (sub === 'ack/veld-cal') calAnswer(m);
    else if (sub.startsWith('ack/veld-')) confirmed(sub.slice(9));
  } catch {} });
  return c;
});
document.addEventListener('visibilitychange', () => { if (!document.hidden) clients.forEach(c => { if (!c.connected) c.reconnect(); }); });

function renderStatus() {
  const age = lastAlive ? (Date.now() - lastAlive) / 1000 : Infinity, online = clients.some(c => c.connected);
  const dot = $('aliveDot'); dot.className = 'dot ' + (age < 10 ? 'ok' : age < 30 ? 'warn' : 'bad');
  $('aliveText').textContent = !online ? 'Deze telefoon heeft geen verbinding' : age < 10 ? 'Mac verbonden' : lastAlive ? 'Mac geeft geen signaal' : 'Wachten op de Mac…';
  $('aliveSub').textContent = lastAlive ? `laatste signaal ${Math.round(age)} s geleden${age >= 10 ? ' · telefoons van bezoekers komen nu niet door' : ''}` : 'de Mac stuurt elke 4 s een signaal';
  const st = lastMsg?.st, r = [];
  if (lastMsg) r.push(['Deel', lastMsg.part || '—']);
  if (st) {
    r.push(['Soundscape', `${st.play ? 'speelt' : 'gepauzeerd'} · ${fmt(st.t)} / ${fmt(st.d)}`]);
    if (st.click) r.push(['Let op', 'projectie wacht op een klik']);
    r.push(['Beelden per seconde', st.fps], ['Projectie', st.scr], ['Camera', st.cam], ['Detectie', `${METHOD[st.m] || st.m} · ${st.det}`],
      ['Aanrakingen bol', st.n], ['Laatste tekening ontvangen', st.ld == null ? '—' : st.ld < 0 ? 'nog geen' : st.ld < 60 ? `${st.ld} s geleden` : `${Math.floor(st.ld / 60)} min geleden`], ['Bezoekers die nu tekenen', st.draw], ['Draait sinds', dur(st.up)]);
    if (st.err) r.push(['Laatste fout', st.err]);
  } else if (lastMsg) r.push(['Details', 'herstart de projectie om meer te zien']);
  $('statusRows').innerHTML = r.length ? r.map(([k, v]) => `<div class="row"><span>${esc(k)}</span><span>${esc(v)}</span></div>`).join('') : '<div class="row"><span>Nog geen gegevens</span><span></span></div>';
  $('brokerRows').innerHTML = clients.map(c => `<div class="row"><span>${esc(c.url.replace(/^wss?:\/\//, '').split(/[:/]/)[0])}</span><span>${c.connected ? 'verbonden' : online ? 'reserve · niet nodig' : 'geen verbinding'}</span></div>`).join('');
}
setInterval(renderStatus, 1000);
setInterval(askSummary, 8000);

// ---------- Kalibreren (de enige knop die iets aan de installatie verandert; de Mac laat het hooguit om de 30 s toe) ----------
let calT = null, calSent = 0;
$('calBtn').onclick = () => {
  if (!confirm('Camera nu kalibreren? Zorg dat niemand de bol aanraakt tijdens de volgende 15 seconden.')) return;
  if (!clients.some(c => c.connected)) { $('calMsg').textContent = 'Geen verbinding. Probeer opnieuw.'; return; }
  calSent = Date.now(); clients.forEach(c => c.connected && c.publish(`${TOPIC}/veld`, '{"kind":"cal"}', { qos: 1 }));
  $('calMsg').textContent = 'Versturen…';
  setTimeout(() => { if (calSent && Date.now() - calSent >= 5000) { calSent = 0; $('calMsg').textContent = 'Geen antwoord van de Mac. Staat de projectie aan?'; } }, 5000);
};
function calAnswer(m) {
  if (!calSent) return; calSent = 0;
  if (!m.ok) { $('calMsg').textContent = `Net nog gekalibreerd. Probeer opnieuw over ${m.wait} s.`; return; }
  let left = 15; $('calBtn').disabled = true; clearInterval(calT);
  const tick = () => { $('calMsg').innerHTML = left > 0 ? `Kalibreren: <b>raak de bol niet aan</b> (nog ${left} s)` : 'Klaar. De camera is opnieuw gekalibreerd.'; if (left-- <= 0) { clearInterval(calT); $('calBtn').disabled = false; } };
  tick(); calT = setInterval(tick, 1000);
}

// ---------- Naar de Mac sturen (tot bevestigd) ----------
function markDeleted(x) { if (!x?.id) return; const d = load(KEY_DEL); d.push({ id: x.id, ok: false }); save(KEY_DEL, d); flush(); }
function pending() {
  return [...load(KEY_OBS).filter(o => !o.ok).map(o => ({ kind: 'obs', ...o })), ...load(KEY_NOTES).filter(x => !x.ok).map(x => ({ kind: 'note', ...x })),
    ...load(KEY_DEL).filter(x => !x.ok).map(x => ({ kind: 'del', id: x.id }))].filter(x => x.id);
}
function confirmed(id) {
  for (const k of [KEY_OBS, KEY_NOTES, KEY_DEL]) { const list = load(k), x = list.find(y => y.id === id); if (x && !x.ok) { x.ok = true; save(k, list); } }
  renderVisitor(); if (!$('data').hidden) renderData(); if (!$('notities').hidden) renderNotes();
}
function flush() {
  const todo = pending().slice(0, 20); if (!todo.length) return;
  for (const x of todo) { const { ok, ...msg } = x; const txt = JSON.stringify(msg);
    clients.forEach(c => c.connected && c.publish(`${TOPIC}/veld`, txt, { qos: 1 })); }
}
// Oude invoer zonder id een id geven, zodat ook die naar de Mac gaat.
for (const k of [KEY_OBS, KEY_NOTES]) { const list = load(k); if (list.some(x => !x.id)) { list.forEach(x => { x.id ||= newId(); }); save(k, list); } }
setInterval(() => { flush(); renderVisitor(); }, 3000);

renderVisitor(); renderStatus();
