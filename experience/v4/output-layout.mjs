// Gedeelde projectie-instellingen voor de testpagina en de V4-output.
export const MODES = ['identical', 'mirrored', 'continuous'];
const KEY = 'env4-output-layout';
export const DEFAULT_LAYOUT = Object.freeze({
  mode: 'mirrored',
  outputs: [{ flipH: false, flipV: false, rot180: false }, { flipH: false, flipV: false, rot180: false }]
});
export function loadLayout() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && MODES.includes(v.mode) && v.outputs?.length === 2) return v; } catch {}
  return structuredClone(DEFAULT_LAYOUT);
}
export function saveLayout(layout) { try { localStorage.setItem(KEY, JSON.stringify(layout)); } catch {} }

/** Hoeveel outputs het venster bevat: twee naast elkaar als het venster minstens ~2 schermen breed is. */
export function outputCount(width, height) { return width / height > 2.6 ? 2 : 1; }

/**
 * Geeft per output het doelvlak en de bronuitsnede (genormaliseerd 0..1) terug.
 * Mirrored: output B toont het gespiegelde beeld van A. Continuous: elke output de helft van een brede scène.
 * Spiegel/rotatie per output komen bovenop de modus (voor/achterprojectie, ophanging).
 */
export function outputPlan(layout, width, height) {
  const n = outputCount(width, height), w = width / n;
  return Array.from({ length: n }, (_, i) => {
    const o = layout.outputs[i];
    let src = { x: 0, w: 1 }, flipH = o.flipH, flipV = o.flipV;
    if (layout.mode === 'continuous' && n === 2) src = { x: i * 0.5, w: 0.5 };
    if (layout.mode === 'mirrored' && i === 1) flipH = !flipH;
    if (o.rot180) { flipH = !flipH; flipV = !flipV; }
    return { index: i, dest: { x: i * w, y: 0, w, h: height }, src, flipH, flipV };
  });
}
