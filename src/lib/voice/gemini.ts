import { GoogleGenAI } from '@google/genai';
import { languageTag, type LanguageId } from '../languages';
import type { SttConfig, TtsConfig } from '../server/config';
import { VoiceError, type ReportUsage, type SpeechToText, type TextToSpeech } from './types';

/**
 * Google Gemini speech through the official SDK's Interactions API, for short
 * recordings and single sentences. Nothing is stored by Google (`store: false`)
 * and the SDK's own retries are off.
 * https://aistudio.google.com/docs/transcribe
 * https://aistudio.google.com/docs/speech-generation
 */
const TIMEOUT_MS = 30_000;
/**
 * Languages this app offers that were not in Google's published transcription
 * table on 1 December 2026. Naming one might be refused, so the service is left
 * to detect it. Whether it understands them well is untested.
 */
const UNLISTED_FOR_TRANSCRIPTION: ReadonlySet<LanguageId> = new Set<LanguageId>(['ta']);

type Interactions = GoogleGenAI['interactions'];
type Params = Parameters<Interactions['create']>[0];
type AudioType = 'audio/wav' | 'audio/webm' | 'audio/m4a' | 'audio/ogg' | 'audio/mpeg';

function client(config: SttConfig | TtsConfig) {
  return new GoogleGenAI({
    vertexai: false,
    apiVersion: 'v1beta',
    apiKey: config.apiKey,
    ...(config.baseURL ? { httpOptions: { baseUrl: config.baseURL } } : {}),
  });
}

interface Result {
  status?: string;
  output_text?: string;
  output_audio?: { data?: string; mime_type?: string };
  usage?: { total_input_tokens?: number; total_output_tokens?: number };
}

async function interact(what: 'transcription' | 'speech', config: SttConfig | TtsConfig, params: object, signal: AbortSignal, report?: ReportUsage): Promise<Result> {
  let result: Result;
  try {
    result = (await client(config).interactions.create(params as Params, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      retries: { strategy: 'none' },
    })) as unknown as Result;
  } catch (error) {
    if (signal.aborted) throw error;
    throw failure(what, error);
  }
  if (result.usage) report?.({ inputTokens: result.usage.total_input_tokens ?? 0, outputTokens: result.usage.total_output_tokens ?? 0 });
  if (result.status === 'budget_exceeded') throw new VoiceError('quota', `${what}: Google reports that the project's budget is used up`);
  if (result.status === 'failed' || result.status === 'cancelled') throw new VoiceError('unavailable', `${what} was not finished`);
  return result;
}

/** The message never copies the service's words: they may repeat what the child said. */
function failure(what: string, error: unknown): VoiceError {
  const thrown = error as { status?: number; error?: unknown; body?: unknown; headers?: Headers; message?: string };
  // The code is only used to tell a used-up quota from a short wait.
  const detail = [thrown?.body, thrown?.error, thrown?.message].map((d) => (typeof d === 'string' ? d : JSON.stringify(d ?? ''))).join(' ');
  const status = thrown?.status;
  const seconds = Number(thrown?.headers?.get?.('retry-after'));
  const kind = status === 402 || (status === 429 && /quota_exceeded|per ?day|daily/i.test(detail)) ? 'quota'
    : status === 429 ? 'rate_limited'
    : status === 401 || status === 403 ? 'auth'
    : status !== undefined && status < 500 ? 'bad_request' : 'unavailable';
  return new VoiceError(kind, `${what} failed with ${status ? `status ${status}` : 'no response'}`, seconds > 0 ? seconds * 1000 : undefined);
}

/** The names Google accepts for the formats browsers record. */
function audioType(type: string): AudioType {
  if (type.includes('webm')) return 'audio/webm';
  if (type.includes('mp4') || type.includes('m4a')) return 'audio/m4a';
  if (type.includes('ogg')) return 'audio/ogg';
  if (type.includes('mpeg') || type.includes('mp3')) return 'audio/mpeg';
  return 'audio/wav';
}

export const transcribe: SpeechToText<SttConfig> = async (config, audio, language, signal, report) => {
  const result = await interact('transcription', config, {
    model: config.model,
    input: [{ type: 'audio', mime_type: audioType(audio.type), data: Buffer.from(await audio.arrayBuffer()).toString('base64') }],
    generation_config: { transcription_config: { language_codes: UNLISTED_FOR_TRANSCRIPTION.has(language) ? [] : [languageTag(language)] } },
    store: false,
  }, signal, report);
  return result.output_text ?? '';
};

/** Pace is asked for in words that are not read aloud. */
function style(speed: number): string {
  const pace = speed < 0.95 ? 'speaking slowly, with short pauses' : speed > 1.15 ? 'speaking briskly' : 'speaking at an easy, clear pace';
  return `a warm, patient teacher talking to a young child, ${pace}`;
}

/** The model reads <…> as a sound effect, so signs are spelled out and brackets removed. */
const speakable = (text: string) => text
  .replace(/<\/?[a-z][^>]*>/gi, ' ')
  .replace(/\s<\s/g, ' is less than ')
  .replace(/\s>\s/g, ' is more than ')
  .replace(/[<>]/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

export const synthesise: TextToSpeech<TtsConfig> = async (config, text, speed, _language, signal, report) => {
  // The model works out the language from the words themselves.
  const result = await interact('speech', config, {
    model: config.model,
    input: [{ type: 'user_input', content: [{ type: 'text', text: speakable(text), annotations: [{ type: 'speech_metadata', style: style(speed) }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: config.voice }] },
    store: false,
  }, signal, report);
  const data = result.output_audio?.data;
  if (!data) throw new VoiceError('unavailable', 'speech returned no audio');
  return { body: new Uint8Array(Buffer.from(data, 'base64')), contentType: result.output_audio?.mime_type ?? 'audio/wav' };
};
