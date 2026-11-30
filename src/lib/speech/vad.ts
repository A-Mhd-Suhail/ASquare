import { PreRoll } from './capture';
import type { Capture } from './recognizer';
import { encodeWav } from './wav';

/**
 * Voice activity detection: decides when someone starts and stops speaking from
 * the loudness of the microphone, relative to the background noise. It runs
 * entirely in the browser; no audio leaves the device.
 */
export interface VadOptions {
  /** Loudness must stay high this long to count as speech. */
  startMs?: number;
  /** Quiet must last this long to count as the end. */
  endMs?: number;
  /** Minimum RMS loudness (0 to 1) ever treated as speech. */
  floor?: number;
  /** How many times louder than the background speech must be. */
  ratio?: number;
}

export class VadState {
  noise = 0.01;
  speaking = false;
  private loudSince: number | null = null;
  private quietSince: number | null = null;
  constructor(private readonly options: Required<VadOptions> = { startMs: 160, endMs: 500, floor: 0.025, ratio: 3 }) {}

  /** Feed one loudness reading. `strict` raises the bar, e.g. while the teacher is talking. */
  push(level: number, now: number, strict = false): 'start' | 'end' | null {
    const threshold = Math.max(this.options.floor, this.noise * this.options.ratio) * (strict ? 1.8 : 1);
    const loud = level > threshold;
    if (!this.speaking) {
      // Learn the background noise only while nobody is speaking.
      if (!loud) this.noise = this.noise * 0.95 + level * 0.05;
      if (!loud) { this.loudSince = null; return null; }
      this.loudSince ??= now;
      if (now - this.loudSince < this.options.startMs) return null;
      this.speaking = true;
      this.quietSince = null;
      return 'start';
    }
    if (level > threshold * 0.6) { this.quietSince = null; return null; }
    this.quietSince ??= now;
    if (now - this.quietSince < this.options.endMs) return null;
    this.speaking = false;
    this.loudSince = null;
    return 'end';
  }
}

/** Sound kept from before speech was noticed. Longer than the time noticing takes. */
const PRE_ROLL_SECONDS = 0.8;

export class VoiceActivity {
  private context: AudioContext | null = null;
  private timer: ReturnType<typeof setInterval> | undefined;
  private state = new VadState();
  private preRoll: PreRoll | null = null;
  private readonly listeners = new Set<{ start?: () => void; end?: () => void }>();
  /** Set while the teacher is speaking, to avoid reacting to its own voice. */
  strict = false;
  level = 0;

  constructor(private readonly events: { onSpeechStart: (detectedAt: number) => void; onSpeechEnd?: () => void }) {}

  async start(stream: MediaStream): Promise<void> {
    this.context = new AudioContext();
    await this.context.resume();
    const analyser = this.context.createAnalyser();
    analyser.fftSize = 1024;
    this.context.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    this.timer = setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += sample * sample;
      this.level = Math.sqrt(sum / samples.length);
      const now = performance.now();
      const change = this.state.push(this.level, now, this.strict);
      if (change === 'start') { this.events.onSpeechStart(now); this.listeners.forEach((l) => l.start?.()); }
      if (change === 'end') { this.events.onSpeechEnd?.(); this.listeners.forEach((l) => l.end?.()); }
    }, 30);
  }

  /**
   * Starts keeping raw sound, so a question can be recorded from its first word.
   * Returns false where the browser cannot, and recording then starts afresh.
   */
  async keepRecentSound(stream: MediaStream): Promise<boolean> {
    const context = this.context;
    if (!context?.audioWorklet) return false;
    try {
      await context.audioWorklet.addModule('/pcm-tap.js');
      if (this.context !== context) return false;
      const buffer = new PreRoll(Math.round(context.sampleRate * PRE_ROLL_SECONDS));
      const tap = new AudioWorkletNode(context, 'pcm-tap', { numberOfOutputs: 0 });
      tap.port.onmessage = (event: MessageEvent<Float32Array>) => buffer.push(event.data);
      context.createMediaStreamSource(stream).connect(tap);
      this.preRoll = buffer;
      return true;
    } catch {
      return false;
    }
  }

  /** A recording that includes the moment before now, or null when no sound is being kept. */
  capture(): Capture | null {
    const context = this.context;
    if (!context || !this.preRoll) return null;
    const recording = this.preRoll.record();
    return {
      isSpeaking: () => this.state.speaking,
      listen: (handlers) => { this.listeners.add(handlers); return () => { this.listeners.delete(handlers); }; },
      finish: () => new Blob([encodeWav(recording.finish(), context.sampleRate)], { type: 'audio/wav' }),
    };
  }

  stop(): void {
    clearInterval(this.timer);
    void this.context?.close().catch(() => undefined);
    this.context = null;
    this.preRoll?.clear();
    this.preRoll = null;
    this.listeners.clear();
  }
}
