/**
 * Pulls complete top-level JSON objects out of a text stream as soon as each
 * one closes, so the first step can be shown while later ones are still being
 * written. Text between objects (code fences, commas, prose) is ignored.
 */
export class JsonObjectStream {
  private buffer = '';
  private depth = 0;
  private inString = false;
  private escaped = false;
  /** Objects that closed but were not valid JSON. */
  malformed = 0;

  constructor(private readonly maxObjectLength = 12_000) {}

  push(chunk: string): unknown[] {
    const found: unknown[] = [];
    for (const char of chunk) {
      if (this.depth === 0) {
        if (char === '{') { this.depth = 1; this.buffer = char; this.inString = false; this.escaped = false; }
        continue;
      }
      this.buffer += char;
      if (this.inString) {
        if (this.escaped) this.escaped = false;
        else if (char === '\\') this.escaped = true;
        else if (char === '"') this.inString = false;
        // A raw newline cannot occur inside a JSON string: resynchronise.
        else if (char === '\n') { this.malformed++; this.reset(); }
        continue;
      }
      if (char === '"') this.inString = true;
      else if (char === '{') this.depth++;
      else if (char === '}') {
        this.depth--;
        if (this.depth === 0) {
          try { found.push(JSON.parse(this.buffer)); } catch { this.malformed++; }
          this.reset();
        }
      }
      if (this.buffer.length > this.maxObjectLength) { this.malformed++; this.reset(); }
    }
    return found;
  }

  private reset() { this.buffer = ''; this.depth = 0; this.inString = false; this.escaped = false; }
}
