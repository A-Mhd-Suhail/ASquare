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

export type WritePhase = 'idle' | 'writing' | 'settled';

export interface WatcherOptions {
  /** Pause, in milliseconds, after the last movement before a change counts as finished. */
  settleMs: number;
  /** Fewest cells that must differ from the last analysed page to be worth analysing. */
  minChange: number;
  /** Cells that differ between two frames in a row, below which the page counts as still. */
  stillCells: number;
}
export const WATCH_DEFAULTS: WatcherOptions = { settleMs: 1600, minChange: 6, stillCells: 3 };

export interface WatchResult { phase: WritePhase; /** True once, when a changed page has settled and is ready to be analysed. */ analyse: boolean }

export class WritingWatcher {
  private previous: Uint8Array | null = null;
  private analysed: Uint8Array | null = null;
  private lastMotion = 0;
  private dirty = false;
  constructor(private readonly options: WatcherOptions = WATCH_DEFAULTS) {}

  /** "steady" is false while the paper itself is moving, which is not writing. */
  push(ink: Uint8Array, now: number, steady = true): WatchResult {
    const prev = this.previous;
    this.previous = ink;
    if (!prev || prev.length !== ink.length) { this.lastMotion = now; this.analysed = null; return { phase: 'writing', analyse: false }; }
    const frame = difference(prev, ink).changed;
    if (!steady || frame > this.options.stillCells) { this.lastMotion = now; this.dirty = true; return { phase: 'writing', analyse: false }; }
    if (now - this.lastMotion < this.options.settleMs) return { phase: this.dirty ? 'writing' : 'idle', analyse: false };
    const base = this.analysed;
    const inkCells = ink.reduce((a, b) => a + b, 0);
    const delta = base ? difference(base, ink).changed : inkCells;
    if (delta >= this.options.minChange) { this.analysed = ink; this.dirty = false; return { phase: 'settled', analyse: true }; }
    this.dirty = false;
    return { phase: 'idle', analyse: false };
  }

  /** Forget what was analysed, so the next settled page is analysed again ("Check This Step"). */
  forget() { this.analysed = null; this.dirty = true; }
  /** The page was analysed now, by hand. */
  markAnalysed() { this.analysed = this.previous; this.dirty = false; }
}
