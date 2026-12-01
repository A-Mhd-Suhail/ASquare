import type { LanguageId } from '../languages';

/** Which service turns speech into text, or text into speech. */
export type SttProvider = 'groq' | 'gemini' | 'openai-compatible' | 'sarvam' | 'azure';
export type TtsProvider = SttProvider;

export type VoiceErrorKind = 'auth' | 'bad_request' | 'rate_limited' | 'quota' | 'unavailable';

/** A learner's language, or `auto` where the service can work out what was spoken. */
export type HeardLanguage = LanguageId | 'auto';

export class VoiceError extends Error {
  readonly retryAfterMs?: number;
  /** The service was given the recording or the words and then not waited for, so it may charge. */
  readonly mayBeBilled: boolean;
  constructor(readonly kind: VoiceErrorKind, message: string, retryAfterMs?: number, mayBeBilled = false) {
    super(message);
    this.name = 'VoiceError';
    this.retryAfterMs = retryAfterMs;
    this.mayBeBilled = mayBeBilled;
  }
}

export interface Speech { body: ReadableStream<Uint8Array> | Uint8Array; contentType: string }

/** Replaceable speech vendor adapters. Teaching knows nothing about them. */
export interface SpeechToText<Config, Language = LanguageId> { (config: Config, audio: Blob, language: Language, signal: AbortSignal, report?: ReportUsage): Promise<string> }
export interface TextToSpeech<Config> { (config: Config, text: string, speed: number, language: LanguageId, signal: AbortSignal, report?: ReportUsage): Promise<Speech> }

/** Told what a service counted, where it says. */
export type ReportUsage = (usage: { inputTokens: number; outputTokens: number }) => void;
