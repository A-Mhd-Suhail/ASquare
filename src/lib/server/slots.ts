/**
 * Limits how many calls to one service run at once. Extra requests wait their
 * turn for a short while and are then turned away politely. One server process.
 */
export class Slots {
  private active = 0;
  private readonly waiting: (() => void)[] = [];

  constructor(private readonly max: number, private readonly waitMs: number) {}

  /** Resolves to a function that hands the turn back, or null if none came free in time. */
  acquire(signal?: AbortSignal): Promise<(() => void) | null> {
    if (signal?.aborted) return Promise.resolve(null);
    if (!this.max || this.active < this.max) {
      this.active++;
      return Promise.resolve(this.releaser());
    }
    return new Promise((resolve) => {
      const leave = () => {
        const place = this.waiting.indexOf(take);
        if (place < 0) return;
        this.waiting.splice(place, 1);
        finish();
        resolve(null);
      };
      const finish = () => { clearTimeout(timer); signal?.removeEventListener('abort', leave); };
      // The turn passes straight from the caller who finished, so the count does not change.
      const take = () => { finish(); resolve(this.releaser()); };
      const timer = setTimeout(leave, this.waitMs);
      signal?.addEventListener('abort', leave, { once: true });
      this.waiting.push(take);
    });
  }

  private releaser() {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      const next = this.waiting.shift();
      if (next) next(); else this.active--;
    };
  }
}
