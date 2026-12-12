/**
 * Where the written lines are on a straightened page. Used when the reader gives the words
 * but not their places, so a wrong line can still be ringed on the paper itself.
 */
import { inkMap } from './changes';

/** Boxes as [x, y, w, h] in page coordinates, top to bottom. */
export function inkRows(grey: Uint8Array, width: number, height: number): [number, number, number, number][] {
  const ink = inkMap(grey);
  // The very edge of a straightened page often shows a sliver of the desk.
  const mx = Math.ceil(width * 0.03), my = Math.ceil(height * 0.03);
  const enough = Math.max(2, Math.round(width * 0.008));
  const bands: { top: number; bottom: number }[] = [];
  const gap = Math.max(1, Math.round(height * 0.006));
  for (let y = my; y < height - my; y++) {
    let n = 0;
    for (let x = mx; x < width - mx; x++) n += ink[y * width + x];
    if (n < enough) continue;
    const last = bands.at(-1);
    if (last && y - last.bottom <= gap) last.bottom = y;
    else bands.push({ top: y, bottom: y });
  }
  const heights = bands.map((b) => b.bottom - b.top + 1).filter((h) => h >= 4).sort((a, b) => a - b);
  const usual = heights[Math.floor(heights.length / 2)] ?? 0;
  // A ruled line under a sum, or a speck, is much thinner than writing.
  return bands.filter((b) => { const h = b.bottom - b.top + 1; return h >= 4 && h >= usual * 0.35; }).map(({ top, bottom }) => {
    let left = width, right = 0;
    for (let y = top; y <= bottom; y++) for (let x = mx; x < width - mx; x++) if (ink[y * width + x]) { if (x < left) left = x; if (x > right) right = x; }
    return [left / width, top / height, (right - left + 1) / width, (bottom - top + 1) / height];
  });
}
