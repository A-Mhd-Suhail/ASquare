import { createHash } from 'node:crypto';
import type { LanguageId } from '../languages';
import type { TtsConfig } from '../server/config';

export interface Clip { bytes: Uint8Array; contentType: string }

/**
 * Keeps recently spoken sentences, so a replayed step or a lesson another child
 * has already heard is not paid for twice. Memory only, bounded in size.
 */
export class AudioCache {
  private readonly clips = new Map<string, Clip>();
  private size = 0;

  constructor(private readonly maxBytes = 20 * 1024 * 1024) {}

  static key(config: TtsConfig, text: string, speed: number, language: LanguageId): string {
    return createHash('sha256').update(JSON.stringify([config.provider, config.baseURL, config.model, config.voice, language, speed, text])).digest('hex');
  }

  get(key: string): Clip | undefined {
    const clip = this.clips.get(key);
    // A Map keeps insertion order, so moving a used clip to the end protects it.
    if (clip) { this.clips.delete(key); this.clips.set(key, clip); }
    return clip;
  }

  set(key: string, clip: Clip): void {
    if (clip.bytes.length > this.maxBytes) return;
    this.size -= this.clips.get(key)?.bytes.length ?? 0;
    this.clips.delete(key);
    this.clips.set(key, clip);
    this.size += clip.bytes.length;
    for (const [oldest, old] of this.clips) {
      if (this.size <= this.maxBytes) break;
      this.clips.delete(oldest);
      this.size -= old.bytes.length;
    }
  }
}
