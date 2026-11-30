import type { SttConfig, TtsConfig } from '../server/config';
import { endpoint, fileName, voiceRequest } from './request';
import { VoiceError, type SpeechToText, type TextToSpeech } from './types';

/** The widely implemented OpenAI audio API, including self-hosted speech models. */
export const transcribe: SpeechToText<SttConfig> = async (config, audio, language, signal) => {
  const form = new FormData();
  form.append('file', audio, fileName(audio));
  form.append('model', config.model);
  form.append('language', language);
  const response = await voiceRequest('transcription', endpoint(config.baseURL, '/audio/transcriptions'), { headers: { authorization: `Bearer ${config.apiKey}` }, body: form }, signal);
  const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
  if (typeof body?.text !== 'string') throw new VoiceError('unavailable', 'transcription returned no text');
  return body.text;
};

export const synthesise: TextToSpeech<TtsConfig> = async (config, text, speed, _language, signal) => {
  const response = await voiceRequest('speech', endpoint(config.baseURL, '/audio/speech'), {
    headers: { authorization: `Bearer ${config.apiKey}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: config.model, voice: config.voice, input: text, speed, response_format: 'wav' }),
  }, signal);
  if (!response.body) throw new VoiceError('unavailable', 'speech returned no audio');
  return { body: response.body, contentType: response.headers.get('content-type') ?? 'audio/wav' };
};
