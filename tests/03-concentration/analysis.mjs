export function concentrationScore(shares) {
  // Genormaliseerde kwadratische concentratie: uniform = 0, één sector = 100.
  const total = shares.reduce((sum, value) => sum + value, 0);
  if (!total) return null;
  const sumSquares = shares.reduce((sum, value) => sum + (value / total) ** 2, 0);
  return Math.max(0, Math.min(100, (8 * sumSquares - 1) / 7 * 100));
}
export function analyseSectors(data, width, height, roi, threshold, centerRatio) {
  const counts = Array(8).fill(0), bright = Array(8).fill(0);
  const innerSquared = (roi.r * centerRatio) ** 2, outerSquared = roi.r ** 2;
  for (let y = Math.max(0, Math.floor(roi.y - roi.r)); y < Math.min(height, Math.ceil(roi.y + roi.r)); y++) {
    for (let x = Math.max(0, Math.floor(roi.x - roi.r)); x < Math.min(width, Math.ceil(roi.x + roi.r)); x++) {
      const dx = x + 0.5 - roi.x, dy = y + 0.5 - roi.y, distance = dx * dx + dy * dy;
      if (distance > outerSquared || distance < innerSquared) continue;
      // Sector 1 begint bovenaan; nummering loopt met de klok mee.
      const angle = (Math.atan2(dy, dx) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
      const sector = Math.min(7, Math.floor(angle / (Math.PI / 4)));
      counts[sector]++;
      const i = (y * width + x) * 4;
      if (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2] > threshold) bright[sector]++;
    }
  }
  const percentages = counts.map((count, i) => count ? bright[i] / count * 100 : 0);
  const total = percentages.reduce((sum, value) => sum + value, 0);
  const shares = percentages.map(value => total ? value / total : 0);
  const maximum = Math.max(...shares);
  const winners = shares.map((value, i) => Math.abs(value - maximum) < 1e-10 ? i : -1).filter(i => i >= 0);
  return { counts, bright, percentages, shares, score: concentrationScore(shares), dominant: total && winners.length === 1 ? winners[0] : null };
}
