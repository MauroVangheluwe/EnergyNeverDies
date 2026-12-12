// Gedeelde instellingen tussen dashboard en output (zelfde browser, zelfde adres).
import { DEFAULT_PART_COLORS, PART_COLORS_VERSION } from './part-colors.mjs';
export const CHANNEL = 'env4';
const KEY = 'env4-settings', PRESETS = 'env4-presets';

// Startwaarden: kleuren uit preset Demo2, sparks geel (beslist 7 december), Human Energy wit.
export const DEFAULT_SETTINGS = Object.freeze({
  brightness: 1.0,      // globale helderheid
  intensity: 1.0,       // globale energie
  speed: 1.0,           // globale bewegingssnelheid
  quality: 0.75,        // interne resolutie t.o.v. de projector (1 = volle Full HD)
  minLight: 0.06,       // minimumhelderheid van de achtergrond (zichtbaar op doek)
  music: 1.0,           // reactie op de muziek: 0 = zoals op 8 december, 1 = gevoeliger, 2 = sterk
  layers: { ambient: 1, flow: 1, electric: 1, sparks: 1 },
  colors: { blue: '#1345CF', orange: '#FF4A1C', yellow: '#FFD52B', human: '#FFFFFF' },
  partColorsOn: true,   // elk deel van Breath een eigen kleurenset (blauw, oranje, geel, mens); uit = 'colors'
  partColors: DEFAULT_PART_COLORS,
  partColorsVersion: PART_COLORS_VERSION, // oudere bewaarde kleuren per deel worden één keer vervangen door het nieuwe voorstel
  volume: 1.0,
  human: { enabled: true, strength: 1.0, decay: 2, deform: 1.0, mirror: false,
    rays: 1.0,      // stralen uit de plasmabol (camera) in de projectie: sterkte
    raysIdle: 0.3,  // zichtbaarheid van de stralen zonder aanraking (0 = alleen bij aanraking)
    raysSize: 0.9   // grootte van de bol in het beeld (1 = volledige hoogte)
  },
  detection: { enabled: true, method: 'M4', lockExposure: true, exposure: 0.5 }, // exposure: camera-helderheid t.o.v. automatisch (lager = donkerder) // lockExposure: belichting en witbalans vastzetten bij het kalibreren
  phones: { enabled: true, strength: 1.0, style: 'stroming',
    fx: { presence: false, tap: false, gust: false, charge: false, trace: false } }, // extra effecten A–E, standaard uit // style: stroming (lijnen volgen de vinger) · roeren (energie roeren) // lichtsporen van bezoekers die op hun telefoon tekenen
  showInfo: false
});

const clone = o => JSON.parse(JSON.stringify(o));
function merge(base, extra) {
  const out = clone(base);
  for (const [k, v] of Object.entries(extra || {})) {
    if (!(k in out)) continue;
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = { ...out[k], ...v };
    else out[k] = v;
  }
  return out;
}
function upgrade(raw) { if (raw && raw.partColorsVersion !== PART_COLORS_VERSION) { delete raw.partColors; raw.partColorsVersion = PART_COLORS_VERSION; } return raw; }
// Bewaarde kleuren per deel van vóór 11 december hebben nog geen 'mens'-kleur: aanvullen met het voorstel,
// zonder de andere (eventueel aangepaste) kleuren te wijzigen.
const fillHuman = s => { if (Array.isArray(s.partColors) && s.partColors.length === DEFAULT_PART_COLORS.length)
  s.partColors = s.partColors.map((c, i) => ({ ...c, human: c.human || DEFAULT_PART_COLORS[i].human })); return s; };
const fixPhones = s => { if (s.phones && !['stroming', 'roeren'].includes(s.phones.style)) s.phones.style = 'stroming'; return s; }
export function loadSettings() { try { return fillHuman(fixPhones(merge(DEFAULT_SETTINGS, upgrade(JSON.parse(localStorage.getItem(KEY)))))); } catch { return clone(DEFAULT_SETTINGS); } }
export function saveSettings(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }
export function resetSettings() { const s = clone(DEFAULT_SETTINGS); saveSettings(s); return s; }
export function normalizeSettings(s) { return fillHuman(fixPhones(merge(DEFAULT_SETTINGS, s))); }
/** Vaste preset bovenop de standaardwaarden; de gekozen detectiemethode blijft behouden. */
export function builtinPreset(name, current) { const s = merge(DEFAULT_SETTINGS, BUILTIN_PRESETS[name] || {}); s.detection.method = current.detection.method; return s; }

// Benoemde presets: { name: settings }. 'Production' wordt als standaard gebruikt als die bestaat.
export function listPresets() { try { return JSON.parse(localStorage.getItem(PRESETS)) || {}; } catch { return {}; } }
export function savePreset(name, s) { const all = listPresets(); all[name] = clone(s); localStorage.setItem(PRESETS, JSON.stringify(all)); }
export function deletePreset(name) { const all = listPresets(); delete all[name]; localStorage.setItem(PRESETS, JSON.stringify(all)); }

// Vaste presets die altijd beschikbaar zijn.
export const BUILTIN_PRESETS = {
  'Productie': {},
  'Licht': { quality: 0.5, layers: { electric: 0.6 } },
  'Zonder interactie': { human: { enabled: false }, detection: { enabled: false } }
};
