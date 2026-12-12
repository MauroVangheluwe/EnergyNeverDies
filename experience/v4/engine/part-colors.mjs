// Kleuren per deel van Breath. Elk van de 8 gemeten delen krijgt een eigen set voor de drie gekleurde lagen;
// tussen twee delen mengen de kleuren traag (20 s, gecentreerd op de gemeten grens) in lineair licht,
// zodat er geen grauwe of te felle tussentinten ontstaan.

// Volgorde en starttijden komen uit analysis/breath-v4.json; de beschrijving van de klank is een korte samenvatting.
export const PARTS = [
  { name: 'Sluimer', start: 0, sound: 'stil, lage drone, bijna geen ritme' },
  { name: 'Eerste adem', start: 57, sound: 'eerste opbouw, ademende klanken' },
  { name: 'Inhouden', start: 136, sound: 'ingehouden spanning, terug stiller' },
  { name: 'Tweede golf', start: 185, sound: 'tweede opbouw, voller' },
  { name: 'Zweven', start: 253, sound: 'zwevende klanken, ritme komt op' },
  { name: 'Motor', start: 371, sound: 'regelmatige puls, stuwend' },
  { name: 'Volle energie', start: 507, sound: 'climax, alles tegelijk' },
  { name: 'Uitademen', start: 637, sound: 'afbouw naar stilte' }
];

// Mens (11 december): kleur van de witte vlek en de stralen uit de bol, per deel gekozen als contrast met de drie
// andere kleuren (warm tegenover koel, licht tegenover diep):
// 1 lichtaqua · 2 zacht amber · 3 lichtlime · 4 koraal · 5 goud · 6 zuurgeel · 7 ijscyaan · 8 mint.
// Voorstel (10 december). Deel 1 houdt de oorspronkelijke Demo2-kleuren; elk volgend deel krijgt een eigen,
// samenhangende set die past bij wat je hoort. Achtergrond = donkere basis, stroming = contrastlijn, vonken = accent.
export const PART_COLORS_VERSION = 2;
export const DEFAULT_PART_COLORS = [
  { blue: '#1345CF', orange: '#FF4A1C', yellow: '#FFD52B', human: '#B8FFF4' }, // 1 Sluimer: Demo2, de oorspronkelijke kleuren
  { blue: '#0E57C2', orange: '#9FF0FF', yellow: '#F2FBFF', human: '#FFB36B' }, // 2 Eerste adem: lucht en wind, ijsblauw en wit
  { blue: '#2B22A8', orange: '#B05CFF', yellow: '#FFB8E8', human: '#E6FF8A' }, // 3 Inhouden: ingehouden adem, indigo en violet
  { blue: '#0A6E8F', orange: '#19E0B5', yellow: '#FFE2A0', human: '#FF7A8A' }, // 4 Tweede golf: golf en water, diep teal en turkoois
  { blue: '#23409E', orange: '#FF7DB8', yellow: '#A8ECFF', human: '#FFD45E' }, // 5 Zweven: schemering, nachtblauw met roze en aqua
  { blue: '#4A16B8', orange: '#FF2E88', yellow: '#2EE6FF', human: '#F4FF7A' }, // 6 Motor: elektrisch, violet, magenta en cyaan
  { blue: '#8A1240', orange: '#FF5A1F', yellow: '#FFD84A', human: '#9FF4FF' }, // 7 Volle energie: vuur, wijnrood, oranje en goud
  { blue: '#1838A0', orange: '#8E9BFF', yellow: '#FFD9A8', human: '#A6FFD9' }  // 8 Uitademen: rust, zacht lavendel, warm licht
];

const TRANSITION = 20; // seconden
const KEYS = ['blue', 'orange', 'yellow', 'human'];
const toLin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hexLin = h => h.slice(1).match(/../g).map(v => toLin(parseInt(v, 16) / 255));
const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** Kleuren op tijdstip t als { blue: [r,g,b], ... } (0–1, sRGB), of null als kleuren per deel uit staan. */
export function partColorsAt(settings, t) {
  if (!settings.partColorsOn) return null;
  const sets = settings.partColors?.length === PARTS.length ? settings.partColors : DEFAULT_PART_COLORS;
  let i = 0; while (i + 1 < PARTS.length && t >= PARTS[i + 1].start) i++;
  let j = i, w = 0;
  const next = PARTS[i + 1], cur = PARTS[i];
  if (next && t > next.start - TRANSITION / 2) { j = i + 1; w = smooth((t - (next.start - TRANSITION / 2)) / TRANSITION); }
  else if (i > 0 && t < cur.start + TRANSITION / 2) { j = i - 1; w = 1 - smooth((t - (cur.start - TRANSITION / 2)) / TRANSITION); }
  // Einde → begin (loop): het beeld is daar uitgedoofd, dus geen overgang nodig.
  const out = {};
  for (const k of KEYS) {
    const a = hexLin(sets[i][k] || DEFAULT_PART_COLORS[i][k]), b = hexLin(sets[j][k] || DEFAULT_PART_COLORS[j][k]);
    out[k] = a.map((v, n) => toSrgb(v + (b[n] - v) * w));
  }
  return out;
}
