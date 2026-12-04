// Analyseer uitsluitend pixelcentra binnen de cirkel. Buiten de ROI blijft zwart.
export function analyseCircle(data, width, height, roi, threshold) {
  const mask = new Uint8ClampedArray(data.length);
  const histogram = new Uint32Array(256);
  let count = 0, sum = 0, above = 0;
  for (let y = Math.max(0, Math.floor(roi.y - roi.r)); y < Math.min(height, Math.ceil(roi.y + roi.r)); y++) {
    for (let x = Math.max(0, Math.floor(roi.x - roi.r)); x < Math.min(width, Math.ceil(roi.x + roi.r)); x++) {
      if ((x + 0.5 - roi.x) ** 2 + (y + 0.5 - roi.y) ** 2 > roi.r ** 2) continue;
      const i = (y * width + x) * 4;
      const luminance = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
      sum += luminance;
      histogram[Math.round(luminance)]++;
      count++;
      if (luminance > threshold) { above++; mask[i] = mask[i + 1] = mask[i + 2] = 255; }
    }
  }
  for (let i = 3; i < mask.length; i += 4) mask[i] = 255;
  let cumulative = 0, p99 = 0;
  for (; p99 < 255; p99++) { cumulative += histogram[p99]; if (cumulative >= Math.ceil(count * 0.99)) break; }
  return { mean: count ? sum / count : 0, p99: count ? p99 : 0, percentage: count ? above / count * 100 : 0, count, mask };
}
