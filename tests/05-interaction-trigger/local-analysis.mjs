import { concentrationScore } from '../03-concentration/analysis.mjs';
const TAU = Math.PI * 2, SECTOR = Math.PI / 4;
// Dezelfde twee sectorverdelingen en score; alleen het uitsluitingsmasker is verstelbaar.
export function analyseConcentrations(data, width, height, roi, threshold, centerRatio, exclusion = { x: roi.x, y: roi.y, r: roi.r * centerRatio }) {
  const counts = [Array(8).fill(0), Array(8).fill(0)];
  const bright = [Array(8).fill(0), Array(8).fill(0)];
  const rotations = [0, Math.PI / 8];
  for (let y = Math.max(0, Math.floor(roi.y - roi.r)); y < Math.min(height, Math.ceil(roi.y + roi.r)); y++) {
    for (let x = Math.max(0, Math.floor(roi.x - roi.r)); x < Math.min(width, Math.ceil(roi.x + roi.r)); x++) {
      const dx = x + 0.5 - roi.x, dy = y + 0.5 - roi.y, distance = dx * dx + dy * dy;
      if (distance > roi.r ** 2 || (x + 0.5 - exclusion.x) ** 2 + (y + 0.5 - exclusion.y) ** 2 < exclusion.r ** 2) continue;
      const angle = (Math.atan2(dy, dx) + Math.PI / 2 + TAU) % TAU;
      const i = (y * width + x) * 4;
      const isBright = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] > threshold;
      for (let grid = 0; grid < 2; grid++) {
        const shiftedAngle = grid === 0 ? angle : (angle - rotations[grid] + TAU) % TAU;
        const sector = Math.min(7, Math.floor(shiftedAngle / SECTOR));
        counts[grid][sector]++;
        if (isBright) bright[grid][sector]++;
      }
    }
  }
  const grids = rotations.map((rotation, grid) => {
    const percentages = counts[grid].map((count,i) => count ? bright[grid][i] / count * 100 : 0);
    const total = percentages.reduce((sum,value) => sum + value,0);
    const shares = percentages.map(value => total ? value / total : 0);
    const max = Math.max(...shares);
    const winners = shares.map((value,i) => Math.abs(value-max)<1e-10 ? i : -1).filter(i => i>=0);
    return { score: concentrationScore(shares), dominant: total && winners.length===1 ? winners[0] : null, rotation, counts: counts[grid], bright: bright[grid], percentages, shares };
  });
  const selected = (grids[1].score ?? -1) > (grids[0].score ?? -1) ? grids[1] : grids[0];
  return { ...selected, originalScore: grids[0].score, rotatedScore: grids[1].score, grids };
}
