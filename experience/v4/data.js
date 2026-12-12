// Datapagina: leest de bewaarde onderzoeksgegevens en toont ze per voorstelling. Schrijft niets weg
// (behalve een naam of het wissen van een voorstelling, op jouw vraag).
import { runs, currentRun, phones, touches, renameRun, deleteRun } from './engine/data.mjs';
import { QUESTIONS } from './phone/questions.js';

const $ = id => document.getElementById(id);
const pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '—';
const median = xs => { const v = xs.filter(Number.isFinite).sort((a, b) => a - b); if (!v.length) return null; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const mean = xs => { const v = xs.filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const f1 = x => x == null ? '—' : (Math.round(x * 10) / 10).toLocaleString('nl-BE');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bar = (n, max) => `<span class="bar"><i style="width:${max ? Math.round(n / max * 100) : 0}%"></i></span>`;
const fmtTime = iso => iso ? new Date(iso).toLocaleString('nl-BE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';

let selected = null;
function fillRuns() {
  const all = runs().slice().reverse(), cur = currentRun(), sel = $('run');
  const keep = selected ?? (all.find(r => r.id === cur)?.id || all[0]?.id || 'alle');
  sel.textContent = '';
  for (const r of all) sel.add(new Option(`${r.label || 'Voorstelling'}${r.id === cur ? ' (bezig)' : ''} · ${fmtTime(r.start)}`, r.id));
  sel.add(new Option('Zonder voorstelling (tests, losse momenten)', 'los'));
  sel.add(new Option('Alles samen', 'alle'));
  sel.value = keep; selected = sel.value;
}
$('run').onchange = e => { selected = e.target.value; render(); };
$('rename').onclick = () => { if (selected && !['los', 'alle'].includes(selected)) { renameRun(selected, $('label').value.trim() || 'Voorstelling'); fillRuns(); render(); } };
$('del').onclick = () => {
  if (!selected || selected === 'alle') return alert('Kies eerst één voorstelling.');
  if (confirm('Alle gegevens van deze voorstelling definitief wissen? Exporteer ze eerst als je ze nodig hebt.')) { deleteRun(selected); selected = null; fillRuns(); render(); }
};

function data() {
  const ph = Object.values(phones()), to = touches();
  const inRun = x => selected === 'alle' || (x.run || 'los') === selected;
  return { ph: ph.filter(inRun), to: to.filter(inRun) };
}

function render() {
  const { ph, to } = data(), n = ph.length, r = runs().find(x => x.id === selected);
  $('label').value = r?.label || ''; $('label').disabled = $('rename').disabled = !r;
  $('runInfo').textContent = r ? `Gestart ${fmtTime(r.start)} · ${n} telefoonbezoeken · ${to.length} aanrakingen van de bol` : `${n} telefoonbezoeken · ${to.length} aanrakingen van de bol`;
  const started = ph.filter(p => p.drawStarted), sentAny = ph.filter(p => p.sent > 0), done = ph.filter(p => p.done > 0);
  const fbS = ph.filter(p => p.fbStarted), fbD = ph.filter(p => p.fbDone), errs = ph.reduce((a, p) => a + (p.errors || 0), 0);
  const det = to.filter(t => t.src && t.src !== 'manueel'), man = to.filter(t => t.src === 'manueel');
  const rows = [
    ['Unieke telefoonbezoeken', `<b>${n}</b>`, 'Bereik van de mobiele experience'],
    ['Tekening gestart', `<b>${started.length}</b> · ${pct(started.length, n)}`, 'Bereidheid om te interageren'],
    ['Eerste aanraking van het scherm na', `mediaan <b>${f1(median(started.map(p => p.firstSec)))} s</b> · gemiddeld ${f1(mean(started.map(p => p.firstSec)))} s`, 'Gebruiksgemak: hoe snel begrijpen ze wat te doen'],
    ['Tekening verstuurd (minstens één)', `<b>${sentAny.length}</b> · ${pct(sentAny.length, n)}`, 'Succesvolle interactie'],
    ['Verstuurde tekeningen per bezoek', `gemiddeld <b>${f1(mean(started.map(p => p.sent)))}</b> · mediaan ${f1(median(started.map(p => p.sent)))} · ${pct(ph.filter(p => p.sessions > 1).length, n)} tekende opnieuw`, 'Herhaalde betrokkenheid'],
    ['Actieve tekentijd (vinger op het scherm)', `mediaan <b>${f1(median(started.map(p => p.activeSec)))} s</b> · gemiddeld ${f1(mean(started.map(p => p.activeSec)))} s · op de tekenpagina: mediaan ${f1(median(started.map(p => p.drawSec)))} s`, 'Engagement'],
    ["Op 'Klaar met tekenen' geklikt", `<b>${done.length}</b> · ${pct(done.length, n)}`, 'Afsluiten van de experience'],
    ['Vragen gestart', `<b>${fbS.length}</b> · ${pct(fbS.length, n)}`, 'Bereidheid tot feedback'],
    ['Vragen afgerond', `<b>${fbD.length}</b> · ${pct(fbD.length, n)} van alle bezoeken · ${pct(fbD.length, fbS.length)} van wie begon`, 'Response rate'],
    ['Tegelijk tekenende bezoekers', `max. <b>${Math.max(0, ...ph.map(p => p.together || 0))}</b> · ${pct(ph.filter(p => (p.together || 0) > 1).length, n)} tekende samen met anderen`, 'Collectieve interactie'],
    ['Technische fouten bij versturen', `<b>${errs}</b> · ${pct(ph.filter(p => p.errors > 0).length, n)} van de bezoeken`, 'Betrouwbaarheid'],
    ['Aanrakingen plasmabol (camera)', `<b>${det.length}</b> · mediaan ${f1(median(det.map(t => t.dur)))} s vastgehouden${man.length ? ` · plus ${man.length} test-aanrakingen` : ''}`, 'Gebruik van de fysieke interactie']
  ];
  $('kpi').innerHTML = rows.map(([a, b, c]) => `<tr><td>${a}</td><td>${b}</td><td class="muted small">${c}</td></tr>`).join('');

  // Vragen: verdeling per optie (en wat er buiten de opties zou staan).
  $('questions').innerHTML = QUESTIONS.map(q => {
    const got = ph.filter(p => p.answers?.[q.id]), max = Math.max(1, ...q.options.map(o => got.filter(p => p.answers[q.id] === o).length));
    return `<div class="q-card"><h3>${esc(q.q)}</h3><p class="small muted">${got.length} antwoorden</p><table class="data-table">` +
      q.options.map(o => { const c = got.filter(p => p.answers[q.id] === o).length; return `<tr><td>${esc(o)}</td><td>${c}</td><td>${pct(c, got.length)}</td><td style="width:40%">${bar(c, max)}</td></tr>`; }).join('') + '</table></div>';
  }).join('');

  // Per kwartier.
  const slot = iso => { const d = new Date(iso); d.setMinutes(Math.floor(d.getMinutes() / 15) * 15, 0, 0); return d.getTime(); };
  const bins = new Map();
  for (const p of ph) if (p.opened) { const k = slot(p.opened); bins.set(k, { p: (bins.get(k)?.p || 0) + 1, t: bins.get(k)?.t || 0 }); }
  for (const t of det) { const k = slot(t.t); bins.set(k, { p: bins.get(k)?.p || 0, t: (bins.get(k)?.t || 0) + 1 }); }
  const keys = [...bins.keys()].sort((a, b) => a - b), mp = Math.max(1, ...[...bins.values()].map(b => b.p)), mt = Math.max(1, ...[...bins.values()].map(b => b.t));
  $('hours').innerHTML = keys.length ? keys.map(k => { const b = bins.get(k); return `<tr><td>${new Date(k).toLocaleTimeString('nl-BE', { hour: '2-digit', minute: '2-digit' })}</td><td>${b.p}</td><td>${bar(b.p, mp)}</td><td>${b.t}</td><td>${bar(b.t, mt)}</td></tr>`; }).join('') : '<tr><td colspan="5" class="muted">Nog geen gegevens.</td></tr>';

  // Delen van Breath.
  const pc = new Map(); for (const p of ph) for (const part of (p.parts || '').split(' / ').filter(Boolean)) pc.set(part, (pc.get(part) || 0) + 1);
  const pm = Math.max(1, ...pc.values());
  $('parts').innerHTML = pc.size ? [...pc].sort((a, b) => b[1] - a[1]).map(([k, c]) => `<tr><td>${esc(k)}</td><td>${c}</td><td style="width:50%">${bar(c, pm)}</td></tr>`).join('') : '<tr><td colspan="3" class="muted">Nog geen gegevens.</td></tr>';

  // Ruwe tabel.
  const cols = ['opened', 'drawStarted', 'firstSec', 'sent', 'sessions', 'activeSec', 'drawSec', 'done', 'fbStarted', 'fbDone', 'together', 'errors', 'parts', 'color'];
  $('raw').innerHTML = `<thead><tr>${[...cols, ...QUESTIONS.map(q => q.id)].map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>` +
    ph.slice().sort((a, b) => (a.opened < b.opened ? -1 : 1)).map(p => `<tr>${cols.map(c => `<td>${esc(c === 'opened' ? fmtTime(p[c]) : p[c])}</td>`).join('')}${QUESTIONS.map(q => `<td>${esc(p.answers?.[q.id])}</td>`).join('')}</tr>`).join('') + '</tbody>';
}

// ---------- CSV ----------
const cell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const download = (name, text) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
const runName = () => (runs().find(r => r.id === selected)?.label || selected || 'alle').replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'gegevens';
$('csvSessions').onclick = () => {
  const { ph } = data(), cols = ['run', 'opened', 'drawStarted', 'firstSec', 'sent', 'sessions', 'activeSec', 'drawSec', 'done', 'fbStarted', 'fbDone', 'together', 'errors', 'parts', 'color'];
  download(`telefoonbezoeken ${runName()}.csv`, [[...cols, ...QUESTIONS.map(q => q.id)].map(cell).join(','),
    ...ph.map(p => [...cols.map(c => p[c]), ...QUESTIONS.map(q => p.answers?.[q.id])].map(cell).join(','))].join('\n'));
};
$('csvTouches').onclick = () => { const { to } = data(); download(`plasmabol ${runName()}.csv`, ['tijd,voorstelling,duur_s,bron', ...to.map(t => [t.t, t.run, t.dur, t.src].map(cell).join(','))].join('\n')); };

fillRuns(); render();
setInterval(() => { fillRuns(); render(); }, 10000);
addEventListener('storage', e => { if (/^env4-data/.test(e.key || '')) { fillRuns(); render(); } });
