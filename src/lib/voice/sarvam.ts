import { languageTag, type LanguageId } from '../languages';
import type { SttConfig, TtsConfig } from '../server/config';
import { endpoint, fileName, voiceRequest } from './request';
import { VoiceError, type SpeechToText, type TextToSpeech } from './types';

/**
 * Sarvam AI speech APIs.
 * https://docs.sarvam.ai/api/api-guides-tutorials/speech-to-text/rest-api.md
 * https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/rest-api.md
 */
const code = (language: LanguageId) => (language === 'or' ? 'od-IN' : languageTag(language));
/** The languages the newer voice model's catalogue lists. */
const FLASH_LANGUAGES: LanguageId[] = ['en', 'hi', 'ta', 'te', 'kn', 'mr', 'bn', 'gu', 'pa'];

export const transcribe: SpeechToText<SttConfig> = async (config, audio, language, signal) => {
  const form = new FormData();
  form.append('file', audio, fileName(audio));
  form.append('model', config.model);
  form.append('mode', 'transcribe');
  form.append('language_code', code(language));
  const response = await voiceRequest('transcription', endpoint(config.baseURL, '/speech-to-text'), { headers: { 'api-subscription-key': config.apiKey }, body: form }, signal);
  const body = (await response.json().catch(() => null)) as { transcript?: unknown } | null;
  if (typeof body?.transcript !== 'string') throw new VoiceError('unavailable', 'transcription returned no text');
  return body.transcript;
};

export const synthesise: TextToSpeech<TtsConfig> = async (config, text, speed, language, signal) => {
  if (config.model.startsWith('bulbul:v4') && !FLASH_LANGUAGES.includes(language)) {
    throw new VoiceError('bad_request', `${config.model} does not list this language. Set SARVAM_TTS_MODEL=bulbul:v3.`);
  }
  const response = await voiceRequest('speech', endpoint(config.baseURL, '/text-to-speech'), {
    headers: { 'api-subscription-key': config.apiKey, 'content-type': 'application/json' },
    body: JSON.stringify({ text, language_code: code(language), model: config.model, ...(config.voice ? { speaker: config.voice } : {}), pace: speed, output_audio_codec: 'mp3' }),
  }, signal);
  const body = (await response.json().catch(() => null)) as { audios?: unknown[] } | null;
  const audio = body?.audios?.[0];
  if (typeof audio !== 'string' || !audio) throw new VoiceError('unavailable', 'speech returned no audio');
  return { body: new Uint8Array(Buffer.from(audio, 'base64')), contentType: 'audio/mpeg' };
};
