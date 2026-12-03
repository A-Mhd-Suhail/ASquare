import { LANGUAGE_IDS } from '../languages';
import type { SttConfig, TtsConfig } from '../server/config';
import { joinWav } from './audio';
import { recognitionHint, withoutHintEcho } from './transcript';
import { endpoint, fileName, voiceRequest } from './request';
import { VoiceError, type HeardLanguage, type SpeechToText, type TextToSpeech } from './types';

/**
 * Whisper transcription, and the experimental English voice, on Groq.
 * https://console.groq.com/docs/speech-to-text
 * https://console.groq.com/docs/text-to-speech/orpheus
 */

/** Languages this app offers that Groq's language list does not include: the model is left to detect them. */
const UNLISTED: ReadonlySet<HeardLanguage> = new Set<HeardLanguage>(['or']);
/** Whisper's own signs that a stretch of "speech" is really silence. */
const SILENCE = { noSpeech: 0.6, logprob: -1 };

/** The model that will hear this language. The accurate one is used only where it was asked for. */
export function sttModel(config: SttConfig, language: HeardLanguage): string {
  const { accuracy } = config;
  if (!accuracy) return config.model;
  // With detection the language is unknown: the accurate model only if every language asked for it.
  const wanted = language === 'auto' ? LANGUAGE_IDS.every((id) => accuracy.languages.includes(id)) : accuracy.languages.includes(language);
  return wanted ? accuracy.model : config.model;
}

interface Segment { text?: string; no_speech_prob?: number; avg_logprob?: number }

const silent = (s: Segment) => (s.no_speech_prob ?? 0) > SILENCE.noSpeech && (s.avg_logprob ?? 0) < SILENCE.logprob;

/** What Whisper calls the languages a Tamil or Telugu learner may really be speaking. */
const SWITCHABLE = new Set(['tamil', 'telugu', 'english']);

/** One request to the transcription endpoint. `language` unset lets Whisper listen and name the language. */
async function hear(config: SttConfig, audio: Blob, language: HeardLanguage, forced: boolean, signal: AbortSignal): Promise<{ text: string; detected: string }> {
  const form = new FormData();
  form.append('file', audio, fileName(audio));
  form.append('model', sttModel(config, language));
  if (forced && language !== 'auto' && !UNLISTED.has(language)) form.append('language', language);
  // Carries each segment's likelihood of being silence. Word timings are not asked for: nothing here uses them.
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  // Keeps Tamil and Telugu in their own script and spelling; never a translation.
  const hint = recognitionHint(language);
  if (hint) form.append('prompt', hint);
  const response = await voiceRequest('transcription', endpoint(config.baseURL, '/audio/transcriptions'), { headers: { authorization: `Bearer ${config.apiKey}` }, body: form }, signal);
  const body = (await response.json().catch(() => null)) as { text?: unknown; language?: unknown; segments?: Segment[] } | null;
  if (typeof body?.text !== 'string') throw new VoiceError('unavailable', 'transcription returned no text');
  const segments = Array.isArray(body.segments) ? body.segments : [];
  const heard = segments.some(silent) ? segments.filter((s) => !silent(s)).map((s) => s.text ?? '').join('') : body.text;
  return { text: withoutHintEcho(heard.trim(), language), detected: typeof body.language === 'string' ? body.language.toLowerCase() : '' };
}

/**
 * Transcribes in the spoken language. Groq's translation endpoint is never used.
 * A Tamil or Telugu learner may switch between Tamil, Telugu and English from one question to the next, so
 * Whisper first listens and names the language; if it names anything else, the recording is heard once more
 * in the learner's saved language, as before.
 */
export const transcribe: SpeechToText<SttConfig, HeardLanguage> = async (config, audio, language, signal) => {
  if (language !== 'ta' && language !== 'te') return (await hear(config, audio, language, true, signal)).text;
  const first = await hear(config, audio, language, false, signal);
  if (!first.detected || SWITCHABLE.has(first.detected)) return first.text;
  return (await hear(config, audio, language, true, signal)).text;
};

/** The most characters Groq's voice takes at once. */
export const MAX_SPEECH_CHARS = 200;

/** Cuts text between words into pieces the service accepts. */
export function splitForSpeech(text: string, max = MAX_SPEECH_CHARS): string[] {
  const pieces: string[] = [];
  let current = '';
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (current && current.length + word.length + 1 > max) { pieces.push(current); current = ''; }
    while (word.length > max) { pieces.push(word.slice(0, max)); word = word.slice(max); }
    current = current ? `${current} ${word}` : word;
  }
  if (current) pieces.push(current);
  return pieces;
}

export const synthesise: TextToSpeech<TtsConfig> = async (config, text, _speed, _language, signal) => {
  // Square brackets direct the voice, so words from a child must not carry them.
  const pieces = splitForSpeech(text.replace(/[[\]<>]/g, ' '));
  if (!pieces.length) throw new VoiceError('bad_request', 'there was nothing to speak');
  const clips: Uint8Array[] = [];
  // One after another: the account's request limit is small.
  for (const input of pieces) {
    const response = await voiceRequest('speech', endpoint(config.baseURL, '/audio/speech'), {
      headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: config.model, voice: config.voice, input, response_format: 'wav' }),
    }, signal);
    clips.push(new Uint8Array(await response.arrayBuffer()));
  }
  const body = clips.length === 1 ? clips[0] : joinWav(clips);
  if (!body?.length) throw new VoiceError('unavailable', 'speech returned no usable audio');
  return { body, contentType: 'audio/wav' };
};
