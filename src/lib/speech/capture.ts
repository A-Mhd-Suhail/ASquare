/**
 * Keeps the last moment of microphone sound in memory, so a question that starts
 * before it is noticed is recorded from its first word. Nothing is stored or sent
 * until a recording is asked for; older sound is discarded as new sound arrives.
 */
export class PreRoll {
  private recent: Float32Array[] = [];
  private length = 0;
  private readonly open = new Set<Float32Array[]>();

  constructor(private readonly maxSamples: number) {}

  push(chunk: Float32Array): void {
    // The audio engine reuses its buffers, so each piece is copied.
    const copy = chunk.slice();
    for (const recording of this.open) recording.push(copy);
    this.recent.push(copy);
    this.length += copy.length;
    while (this.length > this.maxSamples) {
      const extra = this.length - this.maxSamples;
      const first = this.recent[0];
      if (first.length <= extra) this.recent.shift(); else this.recent[0] = first.subarray(extra);
      this.length -= Math.min(first.length, extra);
    }
  }

  /** A recording that begins with the sound kept so far. */
  record(): { finish: () => Float32Array } {
    const parts = [...this.recent];
    this.open.add(parts);
    let whole: Float32Array | null = null;
    return {
      finish: () => {
        if (whole) return whole;
        this.open.delete(parts);
        whole = new Float32Array(parts.reduce((sum, p) => sum + p.length, 0));
        let at = 0;
        for (const part of parts) { whole.set(part, at); at += part.length; }
        return whole;
      },
    };
  }

  clear(): void {
    this.recent = [];
    this.length = 0;
    this.open.clear();
  }
}
