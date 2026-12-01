import type { SttConfig, TtsConfig } from '../server/config';
import * as azure from './azure';
import * as gemini from './gemini';
import * as groq from './groq';
import * as openai from './openai-compatible';
import * as sarvam from './sarvam';
import type { HeardLanguage, SpeechToText, TextToSpeech } from './types';

export { VoiceError } from './types';

/** Server voice. The vendor for listening and the one for speaking are chosen separately. */
const ADAPTERS = { groq, gemini, 'openai-compatible': openai, azure, sarvam };

export const transcribe: SpeechToText<SttConfig, HeardLanguage> = async (config, audio, language, signal, report) => {
  // Only some services can detect the language; the others are always given one.
  const hear = ADAPTERS[config.provider].transcribe as SpeechToText<SttConfig, HeardLanguage>;
  const spoken = language === 'auto' && !config.canDetect ? 'en' : language;
  return (await hear(config, audio, spoken, signal, report)).trim().slice(0, 500);
};

export const synthesise: TextToSpeech<TtsConfig> = (config, text, speed, language, signal, report) =>
  ADAPTERS[config.provider].synthesise(config, text, speed, language, signal, report);
