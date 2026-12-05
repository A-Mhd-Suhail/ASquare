/**
 * Runs one analysis at a time. If the writing changes again while one is running, only the
 * newest request waits its turn, and a result for anything older is dropped rather than shown.
 */
export class AnalysisJobs<T> {
  private latest = 0;
  private running = 0;
  private waiting: { version: number; run: (version: number) => Promise<T> } | null = null;
  private generation = 0;
  constructor(private readonly handlers: { onResult(version: number, result: T): void; onError?(version: number, error: unknown): void; onStale?(version: number): void; onBusy?(busy: boolean): void }) {}

  get busy() { return this.running > 0; }
  get newest() { return this.latest; }

  /** Asks for an analysis. Returns its version. */
  request(run: (version: number) => Promise<T>): number {
    const version = ++this.latest;
    if (this.running) { this.waiting = { version, run }; return version; }
    void this.start(version, run);
    return version;
  }

  /** Drops everything: nothing running or waiting will be delivered. */
  cancel() { this.generation++; this.waiting = null; this.running = 0; this.handlers.onBusy?.(false); }

  private async start(version: number, run: (version: number) => Promise<T>) {
    const mine = this.generation;
    this.running = version;
    this.handlers.onBusy?.(true);
    let result: T | undefined, failure: unknown, failed = false;
    try { result = await run(version); } catch (error) { failed = true; failure = error; }
    if (mine !== this.generation) return;
    this.running = 0;
    const current = version === this.latest;
    if (!current) this.handlers.onStale?.(version);
    else if (failed) this.handlers.onError?.(version, failure);
    else this.handlers.onResult(version, result as T);
    const next = this.waiting;
    this.waiting = null;
    if (next) void this.start(next.version, next.run);
    else this.handlers.onBusy?.(false);
  }
}
