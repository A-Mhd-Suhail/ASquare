/**
 * Where the written lines are on a straightened page. Used when the reader gives the words
 * but not their places, so a wrong line can still be ringed on the paper itself.
 */

/**
 * Upright pen strokes. A dot is ink when it is much darker than the paper around it (so a shadow
 * is not ink), and it counts only as part of an upright run: the ruled lines of a notebook run
 * sideways and are only a few dots tall, while every letter and digit has something upright.
 */
function strokes(grey: Uint8Array, width: number, height: number): Uint8Array {
  const size = Math.max(8, Math.round(height / 16));
  const across = Math.ceil(width / size), down = Math.ceil(height / size);
  const bright = new Uint8Array(across * down);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const b = Math.floor(y / size) * across + Math.floor(x / size);
    if (grey[y * width + x] > bright[b]) bright[b] = grey[y * width + x];
  }
  const paper = bright.map((_, b) => {
    const bx = b % across, by = (b - bx) / across;
    let most = 0;
    for (let v = Math.max(0, by - 1); v <= Math.min(down - 1, by + 1); v++) for (let u = Math.max(0, bx - 1); u <= Math.min(across - 1, bx + 1); u++) most = Math.max(most, bright[v * across + u]);
    return most;
  });
  const dark = (x: number, y: number) => {
    const white = paper[Math.floor(y / size) * across + Math.floor(x / size)];
    return white > 80 && grey[y * width + x] < white * 0.68;
  };
  const out = new Uint8Array(grey.length);
  const shortest = Math.max(6, Math.round(height * 0.012)), longest = height * 0.2;
  for (let x = 0; x < width; x++) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      if (y < height && dark(x, y)) { if (start < 0) start = y; continue; }
      if (start >= 0 && y - start >= shortest && y - start <= longest) for (let j = start; j < y; j++) out[j * width + x] = 1;
      start = -1;
    }
  }
  return out;
}

/** Boxes as [x, y, w, h] in page coordinates, top to bottom. */
export function inkRows(grey: Uint8Array, width: number, height: number): [number, number, number, number][] {
  const ink = strokes(grey, width, height);
  // The very edge of a straightened page often shows a sliver of the desk.
  const mx = Math.ceil(width * 0.03), my = Math.ceil(height * 0.03);
  const bands: { top: number; bottom: number }[] = [];
  const gap = Math.max(1, Math.round(height * 0.02));
  for (let y = my; y < height - my; y++) {
    let n = 0;
    for (let x = mx; x < width - mx; x++) n += ink[y * width + x];
    if (n < 2) continue;
    const last = bands.at(-1);
    if (last && y - last.bottom <= gap) last.bottom = y;
    else bands.push({ top: y, bottom: y });
  }
  const heights = bands.map((b) => b.bottom - b.top + 1).sort((a, b) => a - b);
  const usual = heights[Math.floor(heights.length / 2)] ?? 0;
  // A speck or a smudge is much smaller than writing; something a third of the page tall is not one line.
  return bands.filter((b) => b.bottom - b.top + 1 >= usual * 0.35 && b.bottom - b.top + 1 <= height * 0.3).map(({ top, bottom }) => {
    let left = width, right = 0;
    for (let y = top; y <= bottom; y++) for (let x = mx; x < width - mx; x++) if (ink[y * width + x]) { if (x < left) left = x; if (x > right) right = x; }
    return [left / width, top / height, (right - left + 1) / width, (bottom - top + 1) / height];
  });
}

/**
 * One row for each line that was read, top to bottom. Writing is wider than a smudge or a shadowed
 * corner, so extra rows are dropped narrowest first. With too few rows, nothing is placed.
 */
export function pickRows(rows: [number, number, number, number][], count: number): [number, number, number, number][] {
  if (rows.length < count) return [];
  return [...rows].sort((a, b) => b[2] - a[2]).slice(0, count).sort((a, b) => a[1] - b[1]);
}
