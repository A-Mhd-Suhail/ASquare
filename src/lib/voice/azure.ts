import { LANGUAGES, languageTag } from '../languages';
import type { SttConfig, TtsConfig } from '../server/config';
import { endpoint, voiceRequest } from './request';
import { VoiceError, type SpeechToText, type TextToSpeech } from './types';

/**
 * Azure AI Speech REST APIs.
 * https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-speech-to-text-short
 * https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-text-to-speech
 */
export const transcribe: SpeechToText<SttConfig> = async (config, audio, language, signal) => {
  // The short audio API takes only 16 kHz WAV or Ogg Opus. The browser sends WAV.
  const contentType = audio.type.includes('wav') ? 'audio/wav; codecs=audio/pcm; samplerate=16000' : audio.type.includes('ogg') ? 'audio/ogg; codecs=opus' : null;
  if (!contentType) throw new VoiceError('bad_request', 'this recording format is not accepted by Azure speech recognition');
  const url = endpoint(config.baseURL, `/stt/speech/recognition/conversation/cognitiveservices/v1?language=${languageTag(language)}&format=simple&profanity=masked`);
  const response = await voiceRequest('transcription', url, {
    headers: { 'ocp-apim-subscription-key': config.apiKey, 'content-type': contentType, accept: 'application/json' },
    body: await audio.arrayBuffer(),
  }, signal);
  const body = (await response.json().catch(() => null)) as { RecognitionStatus?: string; DisplayText?: string } | null;
  if (body?.RecognitionStatus === 'Success') return body.DisplayText ?? '';
  if (['NoMatch', 'InitialSilenceTimeout', 'BabbleTimeout'].includes(body?.RecognitionStatus ?? '')) return '';
  throw new VoiceError('unavailable', 'transcription returned no text');
};

const XML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const escapeXml = (text: string) => text.replace(/[&<>"']/g, (c) => XML[c]);

export const synthesise: TextToSpeech<TtsConfig> = async (config, text, speed, language, signal) => {
  const rate = Math.round((speed - 1) * 100);
  const ssml = `<speak version='1.0' xml:lang='${languageTag(language)}'><voice name='${LANGUAGES[language].azureVoice}'><prosody rate='${rate >= 0 ? '+' : ''}${rate}%'>${escapeXml(text)}</prosody></voice></speak>`;
  const response = await voiceRequest('speech', config.baseURL, {
    headers: {
      'ocp-apim-subscription-key': config.apiKey, 'content-type': 'application/ssml+xml',
      'x-microsoft-outputformat': 'audio-24khz-48kbitrate-mono-mp3', 'user-agent': 'ai-visual-teacher',
    },
    body: ssml,
  }, signal);
  if (!response.body) throw new VoiceError('unavailable', 'speech returned no audio');
  return { body: response.body, contentType: 'audio/mpeg' };
};
