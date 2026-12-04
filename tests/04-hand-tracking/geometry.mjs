export const FINGERTIPS = [4, 8, 12, 16, 20];
export function isTipInside(point, roi, width, height) {
  return Number.isFinite(point?.x) && Number.isFinite(point?.y) &&
    (point.x * width - roi.x) ** 2 + (point.y * height - roi.y) ** 2 <= roi.r ** 2;
}
export function handState(hands, roi, width, height) {
  const count = Math.min(2, hands.length);
  const near = hands.slice(0, 2).some(hand => FINGERTIPS.some(i => isTipInside(hand[i], roi, width, height)));
  return { count, near, label: near ? 'Vinger bij plasmabol' : count ? 'Hand gedetecteerd' : 'Geen hand' };
}
