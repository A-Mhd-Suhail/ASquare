import type { TeachEvent } from './protocol';

/** How a request ended, for anyone waiting on the same question. Null: abandoned. */
export type Settled = { events: TeachEvent[] } | { failed: TeachEvent } | null;

/**
 * Stops the same question being paid for twice. Identical requests in flight
 * share one call, and a finished answer is reused for a few minutes. Held in
 * memory only, and the key always includes the child, so answers are never
 * shared between children.
 */
export class ReplyCache {
  private readonly done = new Map<string, { events: TeachEvent[]; expires: number }>();
  private readonly inFlight = new Map<string, Promise<Settled>>();

  constructor(private readonly now: () => number = Date.now, private readonly ttlMs = 10 * 60_000, private readonly max = 100) {}

  get(key: string): TeachEvent[] | undefined {
    const entry = this.done.get(key);
    if (!entry) return undefined;
    if (entry.expires <= this.now()) { this.done.delete(key); return undefined; }
    return entry.events;
  }

  pending(key: string): Promise<Settled> | undefined { return this.inFlight.get(key); }

  /** Marks the question as being answered. The returned function must be called once. */
  claim(key: string): (result: Settled) => void {
    let resolve!: (result: Settled) => void;
    this.inFlight.set(key, new Promise<Settled>((r) => { resolve = r; }));
    return (result) => {
      this.inFlight.delete(key);
      if (result && 'events' in result) {
        this.done.delete(key);
        this.done.set(key, { events: result.events, expires: this.now() + this.ttlMs });
        // A Map keeps insertion order, so the first key is the oldest.
        while (this.done.size > this.max) this.done.delete(this.done.keys().next().value!);
      }
      resolve(result);
    };
  }
}
