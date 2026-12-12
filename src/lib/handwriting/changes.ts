/**
 * Noticing that the writing on the paper has changed, and waiting until the writer has paused
 * before anyone looks at it. A line is never judged while a pen is still moving.
 */

/** Marks the dark cells of a grey picture of the page: "ink". Paper white is taken from the brightest tenth. */
export function inkMap(grey: Uint8Array): Uint8Array {
  const sorted = Uint8Array.from(grey).sort();
  const white = sorted[Math.floor(sorted.length * 0.9)] || 255;
  const limit = white * 0.62;
  const ink = new Uint8Array(grey.length);
  for (let i = 0; i < grey.length; i++) ink[i] = grey[i] < limit && white > 80 ? 1 : 0;
  return ink;
}

export function difference(a: Uint8Array, b: Uint8Array): { changed: number; total: number } {
  let changed = 0, total = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) { if (a[i] !== b[i]) changed++; if (a[i] || b[i]) total++; }
  return { changed, total };
}

/**
 * Cells that really differ. A mark that has only shifted to the next cell (a hand-held camera, a
 * ruled line on a wobbling page) is the same mark. With no width, cells are compared one by one.
 */
export function movedInk(a: Uint8Array, b: Uint8Array, width = 0): number {
  const n = Math.min(a.length, b.length);
  const height = width ? Math.floor(n / width) : 0;
  const near = (other: Uint8Array, i: number) => {
    const x = i % width, y = (i - x) / width;
    for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) if (other[v * width + u]) return true;
    return false;
  };
  let changed = 0;
  for (let i = 0; i < n; i++) if (a[i] !== b[i] && !(width && near(a[i] ? b : a, i))) changed++;
  return changed;
}

export type WritePhase = 'idle' | 'writing' | 'settled';

export interface WatcherOptions {
  /** Pause, in milliseconds, after the last movement before a change counts as finished. */
  settleMs: number;
  /** Fewest cells that must differ from the last analysed page to be worth analysing. */
  minChange: number;
  /** Cells that differ between two frames in a row, below which the page counts as still. */
  stillCells: number;
  /** Unread writing is looked at after this long even if the picture never becomes still. */
  maxWaitMs?: number;
}
export const WATCH_DEFAULTS: WatcherOptions = { settleMs: 1600, minChange: 6, stillCells: 3, maxWaitMs: 7000 };

export interface WatchResult { phase: WritePhase; /** True once, when a changed page is ready to be analysed. */ analyse: boolean }

export class WritingWatcher {
  private previous: Uint8Array | null = null;
  private analysed: Uint8Array | null = null;
  private lastMotion = 0;
  private unreadSince: number | null = null;
  private dirty = false;
  constructor(private readonly options: WatcherOptions = WATCH_DEFAULTS) {}

  /** "steady" is false while the paper itself is moving, which is not writing. */
  push(ink: Uint8Array, now: number, steady = true, width = 0): WatchResult {
    const prev = this.previous;
    this.previous = ink;
    if (!prev || prev.length !== ink.length) { this.lastMotion = now; this.analysed = null; this.unreadSince = null; return { phase: 'writing', analyse: false }; }
    const moving = !steady || movedInk(prev, ink, width) > this.options.stillCells;
    if (moving) { this.lastMotion = now; this.dirty = true; }
    const unread = this.analysed ? movedInk(this.analysed, ink, width) : ink.reduce((a, b) => a + b, 0);
    if (unread < this.options.minChange) this.unreadSince = null;
    else this.unreadSince ??= now;
    const quiet = !moving && now - this.lastMotion >= this.options.settleMs;
    const overdue = this.unreadSince !== null && now - this.unreadSince >= (this.options.maxWaitMs ?? Infinity);
    if (steady && this.unreadSince !== null && (quiet || overdue)) { this.analysed = ink; this.unreadSince = null; this.dirty = false; return { phase: 'settled', analyse: true }; }
    if (quiet) this.dirty = false;
    return { phase: moving || this.dirty ? 'writing' : 'idle', analyse: false };
  }

  /** Forget what was analysed, so the next settled page is analysed again ("Check This Step"). */
  forget() { this.analysed = null; this.dirty = true; }
  /** The page was analysed now, by hand. */
  markAnalysed() { this.analysed = this.previous; this.unreadSince = null; this.dirty = false; }
}
