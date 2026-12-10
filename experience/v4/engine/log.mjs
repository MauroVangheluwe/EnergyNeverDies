// Licht logboek voor onderzoek: enkel tijdstippen en getallen, nooit beelden of persoonsgegevens.
// Eén gedetecteerde aanraking is niet hetzelfde als één unieke bezoeker.
// Dashboard en projectie schrijven allebei; daarom worden nieuwe regels telkens aan de bestaande toegevoegd.
const KEY = 'env4-log', MAX = 20000;
let pending = [];
export function log(type, data = {}) { pending.push({ at: new Date().toISOString(), type, ...data }); }
function flush() {
  if (!pending.length) return;
  try {
    const all = readLog().concat(pending); pending = [];
    localStorage.setItem(KEY, JSON.stringify(all.length > MAX ? all.slice(-MAX) : all));
  } catch {}
}
// Wegschrijven hoogstens om de 5 s, zodat loggen de beelden niet vertraagt.
setInterval(flush, 5000);
addEventListener('pagehide', flush);
export function readLog() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
export function clearLog() { pending = []; localStorage.removeItem(KEY); }
export function logToCsv(rows) {
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  return '# Energy Never Dies V4 · logboek · een aanraking is niet hetzelfde als een unieke bezoeker\n' + keys.join(',') + '\n' +
    rows.map(r => keys.map(k => r[k] === undefined ? '' : String(r[k]).replace(/,/g, ';')).join(',')).join('\n');
}
