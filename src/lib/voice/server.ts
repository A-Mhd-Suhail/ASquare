import type { SttConfig, TtsConfig } from '../server/config';
import * as azure from './azure';
import * as gemini from './gemini';
import * as openai from './openai-compatible';
import * as sarvam from './sarvam';
import type { SpeechToText, TextToSpeech } from './types';

export { VoiceError } from './types';

/** Server voice. The vendor for listening and the one for speaking are chosen separately. */
const ADAPTERS = { gemini, 'openai-compatible': openai, azure, sarvam };

export const transcribe: SpeechToText<SttConfig> = async (config, audio, language, signal, report) =>
  (await ADAPTERS[config.provider].transcribe(config, audio, language, signal, report)).trim().slice(0, 500);

export const synthesise: TextToSpeech<TtsConfig> = (config, text, speed, language, signal, report) =>
  ADAPTERS[config.provider].synthesise(config, text, speed, language, signal, report);
