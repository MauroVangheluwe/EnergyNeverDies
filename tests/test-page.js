import { combineResultNotes } from './result-notes.mjs';
import { tests, supplementalTests } from '../tests.js';
import { initEvidence } from './evidence.js';
export function download(blob, name) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
export function initTestPage() {
  const id = document.body.dataset.testId;
  const test = [...tests, ...supplementalTests].find(test => test.id === id);
  if (!test) return;
  const $ = id => document.getElementById(id), key = `end-test-${test.storageId || id}`;
  const status = $('status'), saved = $('saved');
  let stored = {};
  try { stored = JSON.parse(localStorage.getItem(key)) || {}; }
  catch { saved.textContent = 'Lokale notities konden niet worden geladen.'; }
  const revision = document.body.dataset.resultsRevision;
  const applySuppliedResults = Boolean(revision && stored.resultsRevision !== revision);
  for (const field of ['observations', 'conclusion']) {
    if (typeof stored[field] === 'string') {
      // Opgeslagen gebruikersinvoer gaat altijd voor de oorspronkelijke HTML-tekst,
      // ook wanneer de gebruiker het veld bewust heeft leeggemaakt.
      const supplied = $(field).defaultValue;
      $(field).value = applySuppliedResults && supplied && !stored[field].includes(supplied)
        ? test.resultsMode === 'combine' ? combineResultNotes(stored[field], supplied) : `${stored[field]}${stored[field] ? '\n\n' : ''}${supplied}` : stored[field];
    }
  }
  status.value = test.status || stored.status || 'Nog te testen';
  const badge = document.createElement('label'); badge.className = 'test-status'; badge.htmlFor = 'status'; badge.textContent = 'Teststatus';
  document.querySelector('.test-heading').append(badge);
  function showStatus() { status.classList.toggle('done', status.value === 'Getest'); }
  function grow(field) { field.style.height = 'auto'; field.style.height = `${field.scrollHeight + 2}px`; }
  function notes() { return { ...stored, observations: $('observations').value, conclusion: $('conclusion').value, status: status.value }; }
  function save() {
    showStatus();
    try { stored = notes(); localStorage.setItem(key, JSON.stringify(stored)); saved.textContent = 'Automatisch opgeslagen.'; }
    catch { saved.textContent = 'Opslaan mislukt. Download je notities.'; }
  }
  for (const name of ['observations', 'conclusion']) {
    const field = $(name); grow(field);
    field.addEventListener('input', () => { grow(field); save(); });
  }
  window.addEventListener('resize', () => { grow($('observations')); grow($('conclusion')); });
  document.fonts?.ready.then(() => { grow($('observations')); grow($('conclusion')); });
  status.addEventListener('change', save);
  if ($('save')) $('save').onclick = save;
  if ($('export')) $('export').onclick = () => {
    const n = notes();
    download(new Blob([`# Test ${id} — ${test.title}\n\nOnderzoeksvraag: ${document.querySelector('.intro').textContent}\n\nStatus: ${n.status}\n\n## Observaties\n${n.observations}\n\n## Conclusie\n${n.conclusion}\n`], { type: 'text/markdown;charset=utf-8' }), `test-${id}-notities.md`);
  };
  if (applySuppliedResults) { stored.resultsRevision = revision; save(); }
  showStatus();
  const nav = document.createElement('nav'); nav.className = 'test-navigation'; nav.setAttribute('aria-label', 'Testnavigatie');
  const index = tests.findIndex(item => item.id === (test.parentId || test.id));
  for (const [item, label] of [[tests[index - 1], '← Vorige test'], [{ href: '' }, 'Overzicht'], [tests[index + 1], 'Volgende test →']]) {
    if (!item) continue;
    const a = document.createElement('a'); a.href = new URL(item.href, new URL('../', import.meta.url)).href; a.textContent = label; nav.append(a);
  }
  document.querySelector('header').replaceChildren(nav, Object.assign(document.createElement('span'), { textContent: 'Energy Never Dies · Technical tests' }));
  return initEvidence(test.storageId || id);
}
