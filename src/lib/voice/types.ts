import type { LanguageId } from '../languages';

/** Which service turns speech into text, or text into speech. */
export type SttProvider = 'gemini' | 'openai-compatible' | 'sarvam' | 'azure';
export type TtsProvider = SttProvider;

export type VoiceErrorKind = 'auth' | 'bad_request' | 'rate_limited' | 'quota' | 'unavailable';

export class VoiceError extends Error {
  readonly retryAfterMs?: number;
  constructor(readonly kind: VoiceErrorKind, message: string, retryAfterMs?: number) {
    super(message);
    this.name = 'VoiceError';
    this.retryAfterMs = retryAfterMs;
  }
}

export interface Speech { body: ReadableStream<Uint8Array> | Uint8Array; contentType: string }

/** Replaceable speech vendor adapters. Teaching knows nothing about them. */
export interface SpeechToText<Config> { (config: Config, audio: Blob, language: LanguageId, signal: AbortSignal, report?: ReportUsage): Promise<string> }
export interface TextToSpeech<Config> { (config: Config, text: string, speed: number, language: LanguageId, signal: AbortSignal, report?: ReportUsage): Promise<Speech> }

/** Told what a service counted, where it says. */
export type ReportUsage = (usage: { inputTokens: number; outputTokens: number }) => void;
