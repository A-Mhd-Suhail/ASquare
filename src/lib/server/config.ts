import { createHash } from 'node:crypto';
import type { AIProvider, ProviderId } from '../ai/types';
import { AnthropicProvider, type Effort } from '../ai/anthropic';
import { GeminiProvider } from '../ai/gemini';
import { GroqProvider } from '../ai/groq';
import { OpenAICompatibleProvider } from '../ai/openai-compatible';
import { OpenRouterProvider, OPENROUTER_URL } from '../ai/openrouter';
import { MockProvider } from '../ai/mock';
import { blockers, FREE_TIER_MODELS, freeTierOnly, geminiChildUseApproved, groqChildUseApproved, groqHolderIsAdult, hostOf, isOpenRouterFree, isPrivateHost, zeroBillingOn, type Vendor } from '../providers/policy';
import { freeToUse, zeroBillingBlockers } from '../providers/zero-billing';
import { LANGUAGE_IDS, type LanguageId } from '../languages';
import type { SttProvider, TtsProvider } from '../voice/types';

export type Env = Record<string, string | undefined>;

/** The providers that can answer a child's question, in the order the app may try them. */
export type ChainId = 'groq' | 'gemini' | 'openrouter';
export const CHAIN_IDS: readonly ChainId[] = ['groq', 'gemini', 'openrouter'];

export interface Limits {
  dailyRequests: number;
  perStudentDaily: number;
  perSessionRequests: number;
  perMinute: number;
  dailyUsd: number;
  monthlyUsd: number;
  dailySttMinutes: number;
  dailyTtsChars: number;
}

export interface Pricing {
  inputPerMTok: number; outputPerMTok: number; sttPerMinute: number; ttsPerMChar: number; known: boolean;
  /** The listed price of each model (input, output), so an answer from a fallback provider is priced as that model, not as the main one. */
  models?: Record<string, [number, number]>;
  /** The operator set the token prices by hand: they then apply to every model. */
  overridden?: boolean;
  /** The shortest recording the speech service bills for, in seconds. */
  sttMinSeconds?: number;
}

/**
 * USD per million tokens (checked November and December 2026). Gemini uses the
 * rate announced from 1 January 2027, not the lower introductory one, so a
 * spending limit is never underestimated. A free tier project is not billed.
 */
const PRICES: Record<string, [number, number]> = {
  // Groq's list prices, checked 1 December 2026. Cached input is cheaper; that discount is not counted.
  'openai/gpt-oss-120b': [0.15, 0.6],
  'openai/gpt-oss-20b': [0.075, 0.3],
  'gemini-3.8-flash': [1.5, 7.5],
  // The standby model for Gemini outages. Counted at the same rate, so the spending limit is never understated.
  'gemini-3.5-flash': [1.5, 7.5],
  // Free-tier models. A free project is not billed; these rates only keep the spending limit from being understated. Not Google's prices: counted at the highest rate so the limit is never understated.
  'gemini-3.1-flash-lite': [1.5, 7.5],
  'gemini-3.5-flash-lite': [1.5, 7.5],
  // OpenRouter free models cost nothing (any id ending in ":free" does, see the ledger). Listed so they are not priced as unknown.
  'google/gemma-4-31b-it:free': [0, 0],
  'google/gemma-4-26b-a4b-it:free': [0, 0],
  'z-ai/glm-5.3:free': [0, 0],
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
  'claude-fable-5-2': [8, 40],
  'claude-opus-5': [5, 25],
  'claude-sonnet-5': [2, 10],
  'claude-haiku-4-5': [1, 5],
};
/** Deliberately high, so an unpriced model reaches its budget early rather than late. */
const UNKNOWN_PRICE: [number, number] = [10, 50];

export interface AppConfig {
  production: boolean;
  teachingMode: 'hybrid' | 'ai-first';
  /** Groq: whether use for children has been reviewed, and the model for each task. */
  groq: {
    childUseApproved: boolean; ttsEnabled: boolean;
    models: { chat: string; fallback: string; stt: string; sttAccuracy: string; tts: string };
    sttAccuracyLanguages: LanguageId[];
    /** Which steps towards using Groq are done. Yes or no only, never a setting's value. */
    setup: { key: boolean; freeTierOnly: boolean; adult: boolean; childUse: boolean; privacy: boolean; spending: boolean };
  };
  /** Google Gemini: whether use for children is recorded as permitted, and the model for each task. */
  gemini: { childUseApproved: boolean; models: { teaching: string; teachingFallback: string; stt: string; sttLive: string; tts: string } };
  /** OpenRouter: the models used, and which approval steps are done. Yes or no only, never a setting's value. */
  openrouter: { models: { chat: string; fallback: string }; setup: { key: boolean; privacy: boolean; spending: boolean } };
  /** The providers tried after the main one, in order (AI_FALLBACK_CHAIN). Each is used only when its own key, approvals and the parent's permission are all in place. */
  chain: ChainId[];
  /** Names in AI_FALLBACK_CHAIN that are not a provider, so a grown-up can see the typo. */
  chainIgnored: string[];
  /** Who plans the drawings for AI answers: the teaching model, or the local planner. */
  animationPlanner: 'model' | 'local';
  ai: {
    /** What AI_PRIMARY_PROVIDER asks for. "groq" unless set; it stays off until approved. */
    requested: string;
    /** Null while anything is missing or not yet approved. */
    provider: ProviderId | null;
    model: string;
    effort: Effort;
    apiKey?: string;
    baseURL?: string;
    timeoutMs: number;
    /** The most Groq may write in one answer. */
    maxOutputTokens: number;
    /** Human readable list of what is missing before the AI teacher can work. */
    missing: string[];
    /** Approvals still needed before the chosen service may be used. */
    blocked: string[];
    /** Changes with the provider, model or key. Contains no secret. */
    identity: string;
  };
  /**
   * Each teacher a parent may choose for a student, whatever AI_PRIMARY_PROVIDER says.
   * A teacher is usable only when its provider is not null, which needs its own key and approvals.
   */
  teachers: Record<ChainId, AppConfig['ai']>;
  /** The most that uploaded books may take up in all, in bytes. New uploads pause at this point. */
  materialsLimitBytes: number;
  /** True when nothing may be spent: only services listed as free in providers/zero-billing.ts can be used. */
  zeroBilling: boolean;
  /** A second provider for outages only. Off unless switched on. */
  backup: { enabled: boolean; provider: 'anthropic' | null; model: string; apiKey?: string; baseURL?: string; missing: string[] };
  /** Extra limits on calls to the AI service. Zero means no extra limit. */
  callCaps: { perDay: number; perMinute: number };
  /** Reading photos of written work with a Groq image model. Null unless the owner switched it on. */
  vision: { provider: 'groq'; model: string; apiKey: string; baseURL: string } | null;
  stt: SttConfig | null;
  tts: TtsConfig | null;
  /** Why speech services are or are not in use. */
  voice: { stt: VoiceSetup; tts: VoiceSetup };
  /** Whether the operator approved speech features that send a child's voice or text to a browser maker. */
  browserCloudSpeech: boolean;
  /** Calls to each service allowed to run at the same time, and how long a request waits for a turn. */
  concurrency: { ai: number; stt: number; tts: number; waitMs: number };
  accessCode?: string;
  adminPasscode?: string;
  secret?: string;
  allowAnonymousAI: boolean;
  supabase: { url: string; anonKey: string; serviceKey?: string } | null;
  dataDir: string;
  /** Where usage counts, parents' agreements and uploaded books are kept: files in dataDir, or the Supabase database (needed where there is no durable disk, as on Vercel). */
  stateStore: 'file' | 'supabase';
  /** Days the processing log is kept. Never less than a year. */
  retentionDays: number;
  trustProxy: boolean;
  limits: Limits;
  pricing: Pricing;
}

export interface SttConfig {
  provider: SttProvider; baseURL: string; apiKey: string; model: string;
  /** A more accurate, dearer model for the languages named. */
  accuracy?: { model: string; languages: LanguageId[]; perMinute: number };
  /** The service can work out which language was spoken. */
  canDetect?: boolean;
  /** Look at each recording first, so silence and damaged files are never sent or charged. */
  checkRecording?: boolean;
}
export interface TtsConfig {
  provider: TtsProvider; baseURL: string; apiKey: string; model: string; voice: string;
  /** The only languages the service can speak. All of this app's, when absent. */
  languages?: LanguageId[];
  /** False when the service cannot change pace, so the browser does. */
  appliesSpeed?: boolean;
}
export interface VoiceSetup { requested: string; missing: string[]; blocked: string[] }

const value = (env: Env, key: string) => env[key]?.trim() || undefined;

function numberValue(env: Env, key: string, fallback: number): number {
  const raw = value(env, key);
  const parsed = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

const enabled = (env: Env, key: string) => /^(1|true|yes)$/i.test(value(env, key) ?? '');

export const GROQ_URL = 'https://api.groq.com/openai/v1';
/** The only Groq models used in free-tier-only mode, all offered on the free plan. */
const FREE_MODELS = { chat: ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'], stt: ['whisper-large-v3-turbo', 'whisper-large-v3'], vision: ['qwen/qwen3.8-27b'] };
/** Groq's model that can read images, listed in its documentation on 1 December 2026. */
const GROQ_VISION_MODEL = 'qwen/qwen3.8-27b';

/**
 * Sending a photo of a child's work is a separate decision from sending words, so it
 * has its own switch. It also needs everything Groq itself needs.
 */
function groqVision(env: Env, provider: ProviderId | null, apiKey?: string, baseURL?: string): AppConfig['vision'] {
  const model = value(env, 'GROQ_VISION_MODEL') ?? GROQ_VISION_MODEL;
  if (!enabled(env, 'GROQ_VISION_ENABLED') || provider !== 'groq' || !apiKey || !baseURL) return null;
  if (freeTierOnly(env) && !FREE_MODELS.vision.includes(model)) return null;
  if (!freeToUse('groq', 'vision', model, env, baseURL)) return null;
  return { provider: 'groq', model, apiKey, baseURL };
}
/** The most the free plan allows: requests a day and a minute, and minutes of sound a day. */
const FREE_LIMITS = { dailyRequests: 3_750, dailySttMinutes: 1_800 };
const notFree = (model: string) => `Free-tier-only mode is on: the Groq model "${model}" is not on the allowed list.`;
/** The voices Groq lists for its English speech model. */
const GROQ_VOICES = ['autumn', 'diana', 'hannah', 'austin', 'daniel', 'troy'];

/** Groq's model IDs, as listed in its documentation on 1 December 2026. */
function groqModels(env: Env): AppConfig['groq']['models'] {
  return {
    chat: value(env, 'GROQ_CHAT_MODEL') ?? 'openai/gpt-oss-120b',
    // Stands in when the main model cannot answer. "none" switches it off.
    fallback: value(env, 'GROQ_FALLBACK_MODEL') ?? 'openai/gpt-oss-20b',
    stt: value(env, 'GROQ_STT_MODEL') ?? 'whisper-large-v3-turbo',
    sttAccuracy: value(env, 'GROQ_STT_ACCURACY_MODEL') ?? 'whisper-large-v3',
    // A preview model, used only when GROQ_TTS_ENABLED is on.
    tts: value(env, 'GROQ_TTS_MODEL') ?? 'canopylabs/orpheus-v1-english',
  };
}

const listedIn = (env: Env, key: string, name = 'groq') => (value(env, key) ?? '').toLowerCase().split(/[\s,]+/).includes(name);

function groqAccuracyLanguages(env: Env): LanguageId[] {
  // Unset: Tamil and Telugu use the larger model, because the fast one mishears them. Set it to "none" to turn that off.
  const named = (value(env, 'GROQ_STT_ACCURACY_LANGUAGES') ?? 'ta te').toLowerCase().split(/[\s,]+/);
  return named.includes('all') ? [...LANGUAGE_IDS] : LANGUAGE_IDS.filter((id) => named.includes(id));
}

/** Gemini's prebuilt speaking voices, as listed in Google's documentation on 2 December 2026. */
export const GEMINI_VOICES = [
  'Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir', 'Leda', 'Orus', 'Aoede', 'Callirrhoe', 'Autonoe', 'Enceladus', 'Iapetus', 'Umbriel', 'Algieba', 'Despina',
  'Erinome', 'Algenib', 'Rasalgethi', 'Laomedeia', 'Achernar', 'Alnilam', 'Schedar', 'Gacrux', 'Pulcherrima', 'Achird', 'Zubenelgenubi', 'Vindemiatrix',
  'Sadachbia', 'Sadaltager', 'Sulafat',
];

/** Google's model IDs, as listed in its documentation on 1 December 2026. */
function geminiModels(env: Env): AppConfig['gemini']['models'] {
  return {
    teaching: value(env, 'GEMINI_TEACHING_MODEL') ?? value(env, 'GEMINI_MODEL') ?? 'gemini-3.1-flash-lite',
    // Stands in when the main Gemini model is overloaded (seen live: "currently experiencing high demand"). "none" switches it off.
    teachingFallback: value(env, 'GEMINI_TEACHING_FALLBACK_MODEL') ?? 'gemini-3.5-flash-lite',
    stt: value(env, 'GEMINI_STT_MODEL') ?? 'gemini-3.5-transcribe',
    // Recorded for later: real-time transcription is not used by this app.
    sttLive: value(env, 'GEMINI_STT_LIVE_MODEL') ?? 'gemini-3.5-transcribe-live',
    tts: value(env, 'GEMINI_TTS_MODEL') ?? 'gemini-3.8-flash-lite-tts',
  };
}

/** OpenRouter's model ids, as listed on 17 December 2026. Free models carry ":free". */
function openrouterModels(env: Env): AppConfig['openrouter']['models'] {
  return {
    chat: value(env, 'OPENROUTER_MODEL') ?? 'google/gemma-4-31b-it:free',
    // Stands in when the main OpenRouter model has no provider right now. "none" switches it off.
    fallback: value(env, 'OPENROUTER_FALLBACK_MODEL') ?? 'google/gemma-4-26b-a4b-it:free',
  };
}

/** The order after the main provider: AI_FALLBACK_CHAIN, default "openrouter,gemini". */
function readChain(env: Env): { chain: ChainId[]; ignored: string[] } {
  const named = (value(env, 'AI_FALLBACK_CHAIN') ?? 'openrouter,gemini').toLowerCase().split(/[\s,]+/).filter(Boolean);
  const chain: ChainId[] = [];
  const ignored: string[] = [];
  for (const name of named) {
    if (name === 'none') continue;
    if (!(CHAIN_IDS as readonly string[]).includes(name)) ignored.push(name);
    else if (!chain.includes(name as ChainId)) chain.push(name as ChainId);
  }
  return { chain, ignored };
}

/** Why a teaching model may not be used while nothing may be spent. Gemini's standby model is checked too. */
function zeroChat(vendor: Vendor, model: string, env: Env, baseURL?: string): string[] {
  const reasons = zeroBillingBlockers(vendor, 'chat', model, env, baseURL);
  if (vendor === 'gemini') {
    const standby = geminiModels(env).teachingFallback;
    if (standby !== 'none') reasons.push(...zeroBillingBlockers('gemini', 'chat', standby, env, baseURL));
  }
  if (vendor === 'openrouter') {
    const standby = openrouterModels(env).fallback;
    if (standby !== 'none') reasons.push(...zeroBillingBlockers('openrouter', 'chat', standby, env, baseURL));
  }
  return [...new Set(reasons)];
}

/** Reads one speech role. The service is only returned once nothing is missing and it is approved. */
function readSpeech<T extends { provider: SttProvider; baseURL: string }>(env: Env, role: 'STT' | 'TTS'): { service: T | null; setup: VoiceSetup } {
  // Settings from before STT_PROVIDER existed meant an OpenAI compatible server.
  // Unset, listening goes to Groq, and speaking stays on the device unless Groq's English voice is switched on.
  const planned = role === 'STT' || enabled(env, 'GROQ_TTS_ENABLED') ? 'groq' : 'none';
  const requested = value(env, `${role}_PROVIDER`) ?? (value(env, `${role}_BASE_URL`) ? 'openai-compatible' : planned);
  const missing: string[] = [];
  const need = (key: string) => { const found = value(env, key); if (!found) missing.push(key); return found ?? ''; };
  let service: Record<string, unknown> | null = null;
  const off: string[] = [];
  if (requested === 'groq') {
    const models = groqModels(env);
    const base = { apiKey: need('GROQ_API_KEY'), baseURL: value(env, 'GROQ_BASE_URL') ?? GROQ_URL };
    if (role === 'STT') {
      const languages = groqAccuracyLanguages(env);
      if (freeTierOnly(env)) {
        const used = languages.length ? [models.stt, models.sttAccuracy] : [models.stt];
        off.push(...used.filter((m) => !FREE_MODELS.stt.includes(m)).map(notFree));
      }
      service = {
        ...base, model: models.stt, checkRecording: true,
        ...(languages.length ? { accuracy: { model: models.sttAccuracy, languages, perMinute: numberValue(env, 'PRICE_STT_PER_MINUTE', speechPrice(env, 'groq', base.baseURL, models.sttAccuracy).perMinute) } } : {}),
      };
    } else {
      const voice = value(env, 'GROQ_TTS_VOICE') ?? 'diana';
      if (freeTierOnly(env)) off.push('Free-tier-only mode is on: Groq’s preview voice stays off. Device voices speak.');
      if (!enabled(env, 'GROQ_TTS_ENABLED')) off.push('Groq speech is experimental and switched off. Set GROQ_TTS_ENABLED=true to try it.');
      if (!GROQ_VOICES.includes(voice)) missing.push(`GROQ_TTS_VOICE must be one of ${GROQ_VOICES.join(', ')}.`);
      if (!models.tts.includes('english')) missing.push('GROQ_TTS_MODEL must be an English speech model: this app does not offer another.');
      service = { ...base, model: models.tts, voice, languages: ['en'], appliesSpeed: false };
    }
  } else if (requested === 'gemini') {
    const models = geminiModels(env);
    const voice = value(env, 'GEMINI_TTS_VOICE') ?? 'Kore';
    // A custom voice made in Google's own tools is named voice_… .
    if (role === 'TTS' && !GEMINI_VOICES.includes(voice) && !/^voice_/.test(voice)) missing.push(`GEMINI_TTS_VOICE "${voice}" is not one of Google's voices (for example Sulafat, Achird, Leda or Kore).`);
    service = {
      apiKey: need('GEMINI_API_KEY'), baseURL: value(env, 'GEMINI_BASE_URL') ?? '',
      model: role === 'STT' ? models.stt : models.tts,
      ...(role === 'TTS' ? { voice } : {}),
    };
  } else if (requested === 'openai-compatible') {
    service = { baseURL: need(`${role}_BASE_URL`), apiKey: need(`${role}_API_KEY`), model: need(`${role}_MODEL`), ...(role === 'TTS' ? { voice: need('TTS_VOICE') } : {}) };
  } else if (requested === 'sarvam') {
    service = {
      apiKey: need('SARVAM_API_KEY'), baseURL: value(env, 'SARVAM_BASE_URL') ?? 'https://api.sarvam.ai',
      model: value(env, `SARVAM_${role}_MODEL`) ?? (role === 'STT' ? 'saaras:v4' : 'bulbul:v3'),
      ...(role === 'TTS' ? { voice: value(env, 'SARVAM_TTS_SPEAKER') ?? '' } : {}),
    };
  } else if (requested === 'azure') {
    const apiKey = need('AZURE_SPEECH_KEY');
    if (role === 'STT') {
      service = { apiKey, baseURL: need('AZURE_SPEECH_ENDPOINT'), model: 'azure-speech-to-text' };
    } else {
      const url = value(env, 'AZURE_SPEECH_TTS_URL');
      const region = url ? '' : need('AZURE_SPEECH_REGION');
      service = { apiKey, baseURL: url ?? `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, model: 'azure-neural-voice', voice: '' };
    }
  } else if (requested !== 'none') {
    missing.push(`${role}_PROVIDER "${requested}" is not supported. Use groq, gemini, azure, sarvam, openai-compatible or none.`);
  }
  const feature = role === 'STT' ? 'stt' : 'tts';
  const accuracy = (service as { accuracy?: { model: string } } | null)?.accuracy?.model;
  const spending = service
    ? [...new Set([String(service.model ?? ''), ...(accuracy ? [accuracy] : [])].flatMap((m) => zeroBillingBlockers(requested as Vendor, feature, m, env, (service!.baseURL as string) || undefined)))]
    : [];
  const blocked = service ? [...off, ...blockers(requested as Vendor, env, (service.baseURL as string) || undefined), ...spending] : [];
  const ready = service !== null && !missing.length && !blocked.length;
  return { service: ready ? ({ provider: requested, ...service } as unknown as T) : null, setup: { requested, missing, blocked } };
}

/**
 * Published prices in US dollars, checked on 1 December 2026: per minute listened and per million characters spoken.
 * Gemini charges speech by token. Its figures are Google's blended estimate for listening, and for speaking the
 * rate from 1 January 2027 at about 590 characters a minute.
 */
function speechPrice(env: Env, provider: SttProvider | undefined, baseURL: string | undefined, model?: string): { perMinute: number; perMChar: number } {
  const rupees = numberValue(env, 'USD_INR', 88) || 88;
  // Whisper is priced per hour of audio. An unknown model is priced as the dearer one.
  if (provider === 'groq') return { perMinute: (model === 'whisper-large-v3-turbo' ? 0.04 : 0.111) / 60, perMChar: model?.includes('arabic') ? 40 : 22 };
  if (provider === 'gemini') return { perMinute: 0.005, perMChar: model?.includes('lite') === false ? 47 : 31 };
  if (provider === 'azure') return { perMinute: 1 / 60, perMChar: 15 };
  if (provider === 'sarvam') return { perMinute: 0.49 / rupees, perMChar: 3000 / rupees };
  if (provider === 'openai-compatible' && isPrivateHost(hostOf(baseURL))) return { perMinute: 0, perMChar: 0 };
  return { perMinute: 0.006, perMChar: 15 };
}

/** One of the teachers a parent can choose, set up on its own approvals. The main one is reused as it is. */
function teacherOf(env: Env, main: AppConfig['ai'], vendor: ChainId): AppConfig['ai'] {
  if (main.requested === vendor) return main;
  const keyName = vendor === 'groq' ? 'GROQ_API_KEY' : vendor === 'gemini' ? 'GEMINI_API_KEY' : 'OPENROUTER_API_KEY';
  const apiKey = value(env, keyName);
  const baseURL = vendor === 'groq' ? value(env, 'GROQ_BASE_URL') ?? GROQ_URL : vendor === 'gemini' ? value(env, 'GEMINI_BASE_URL') : value(env, 'OPENROUTER_BASE_URL') ?? OPENROUTER_URL;
  const model = vendor === 'groq' ? groqModels(env).chat : vendor === 'gemini' ? geminiModels(env).teaching : openrouterModels(env).chat;
  const blocked = blockers(vendor, env, baseURL);
  if (vendor === 'groq' && freeTierOnly(env) && !FREE_MODELS.chat.includes(model)) blocked.push(notFree(model));
  // Free-tier-only mode: OpenRouter may use free models only, its standby model included.
  if (vendor === 'openrouter' && freeTierOnly(env)) {
    const used = [model, openrouterModels(env).fallback].filter((m) => m !== 'none' && !isOpenRouterFree(m));
    blocked.push(...used.map((m) => `Free-tier-only mode is on: the OpenRouter model "${m}" does not end in ":free", so it stays off.`));
  }
  blocked.push(...zeroChat(vendor, model, env, baseURL));
  const provider = apiKey && !blocked.length ? vendor : null;
  return {
    ...main, requested: vendor, provider, model, apiKey, baseURL, missing: apiKey ? [] : [keyName], blocked,
    timeoutMs: numberValue(env, 'AI_TIMEOUT_MS', vendor === 'groq' ? 20_000 : vendor === 'gemini' ? 45_000 : 40_000),
    identity: `${provider ?? 'none'}:${model}:${createHash('sha256').update(apiKey ?? '').digest('hex').slice(0, 10)}`,
  };
}

export function readConfig(env: Env = process.env): AppConfig {
  const production = env.NODE_ENV === 'production';
  // Groq is the planned teacher. Choosing it, or holding a key, sends nothing: approvals do that.
  const requested = value(env, 'AI_PRIMARY_PROVIDER') ?? value(env, 'AI_PROVIDER') ?? 'groq';
  const missing: string[] = [];
  let provider: AppConfig['ai']['provider'] = null;
  let apiKey: string | undefined;
  let baseURL: string | undefined;
  let model = '';

  if (requested === 'mock') {
    if (!production || env.AVT_ALLOW_MOCK === '1') { provider = 'mock'; model = 'mock-teacher'; }
    else missing.push('AI_PRIMARY_PROVIDER=mock is only allowed in tests. Choose a real provider.');
  } else if (requested === 'groq') {
    apiKey = value(env, 'GROQ_API_KEY');
    baseURL = value(env, 'GROQ_BASE_URL') ?? GROQ_URL;
    model = groqModels(env).chat;
    if (apiKey) provider = 'groq';
    else missing.push('GROQ_API_KEY');
  } else if (requested === 'gemini') {
    apiKey = value(env, 'GEMINI_API_KEY');
    baseURL = value(env, 'GEMINI_BASE_URL');
    model = geminiModels(env).teaching;
    if (apiKey) provider = 'gemini';
    else missing.push('GEMINI_API_KEY');
  } else if (requested === 'anthropic') {
    apiKey = value(env, 'ANTHROPIC_API_KEY');
    baseURL = value(env, 'ANTHROPIC_BASE_URL');
    model = value(env, 'ANTHROPIC_MODEL') ?? value(env, 'AI_MODEL') ?? 'claude-opus-5-5';
    if (apiKey) provider = 'anthropic';
    else missing.push('ANTHROPIC_API_KEY');
  } else if (requested === 'openai-compatible') {
    baseURL = value(env, 'AI_BASE_URL');
    apiKey = value(env, 'AI_API_KEY');
    model = value(env, 'AI_MODEL') ?? '';
    if (!baseURL) missing.push('AI_BASE_URL');
    if (!model) missing.push('AI_MODEL');
    if (baseURL && model) provider = 'openai-compatible';
  } else if (requested === 'none') {
    missing.push('AI_PRIMARY_PROVIDER');
  } else {
    missing.push(`AI_PRIMARY_PROVIDER "${requested}" is not supported. Use groq, gemini, anthropic, openai-compatible or none.`);
  }
  const vendor = requested === 'groq' || requested === 'gemini' || requested === 'anthropic' || requested === 'openai-compatible' ? requested : null;
  const free = freeTierOnly(env);
  const blocked = vendor ? blockers(vendor, env, baseURL) : [];
  if (free && requested === 'groq' && !FREE_MODELS.chat.includes(model)) blocked.push(notFree(model));
  if (vendor) blocked.push(...zeroChat(vendor, model, env, baseURL));
  if (blocked.length) provider = null;

  const backupEnabled = enabled(env, 'AI_BACKUP_ENABLED');
  const backupName = value(env, 'AI_BACKUP_PROVIDER') ?? 'anthropic';
  const backupKey = value(env, 'ANTHROPIC_API_KEY');
  const backupMissing: string[] = [];
  if (backupEnabled) {
    if (backupName !== 'anthropic') backupMissing.push(`AI_BACKUP_PROVIDER "${backupName}" is not supported. Use anthropic.`);
    else if (requested === 'anthropic') backupMissing.push('Anthropic is already the primary provider.');
    else {
      if (!backupKey) backupMissing.push('ANTHROPIC_API_KEY');
      backupMissing.push(...blockers('anthropic', env), ...zeroBillingBlockers('anthropic', 'chat', value(env, 'ANTHROPIC_MODEL') ?? 'claude-opus-5-5', env));
    }
  }
  const backup: AppConfig['backup'] = {
    enabled: backupEnabled,
    provider: backupEnabled && !backupMissing.length ? 'anthropic' : null,
    model: value(env, 'ANTHROPIC_MODEL') ?? 'claude-opus-5-5',
    apiKey: backupEnabled ? backupKey : undefined,
    baseURL: value(env, 'ANTHROPIC_BASE_URL'),
    missing: backupMissing,
  };

  const effortRaw = value(env, 'AI_EFFORT');
  const effort: Effort = effortRaw === 'medium' || effortRaw === 'high' ? effortRaw : 'low';

  const stt = readSpeech<SttConfig>(env, 'STT');
  const tts = readSpeech<TtsConfig>(env, 'TTS');

  const url = value(env, 'NEXT_PUBLIC_SUPABASE_URL');
  const anonKey = value(env, 'NEXT_PUBLIC_SUPABASE_ANON_KEY');

  const listed = PRICES[model] ?? (isOpenRouterFree(model) ? ([0, 0] as [number, number]) : undefined);
  const costsNothing = provider === 'mock' || (provider === 'openai-compatible' && isPrivateHost(hostOf(baseURL)));
  // In free-tier-only mode list prices are still counted, so the spending limit stays a brake.
  const [input, output] = costsNothing ? [0, 0] : listed ?? UNKNOWN_PRICE;
  const atMost = (limit: number, ceiling: number) => (free ? Math.min(limit, ceiling) : limit);
  const priceOverridden = value(env, 'PRICE_INPUT_PER_MTOK') !== undefined && value(env, 'PRICE_OUTPUT_PER_MTOK') !== undefined;

  const mainAi: AppConfig['ai'] = {
    requested, provider, model, effort, apiKey, baseURL, missing, blocked,
    // Groq answers in seconds: a silent one is given up early enough for the second model.
    timeoutMs: numberValue(env, 'AI_TIMEOUT_MS', requested === 'groq' ? 20_000 : 45_000),
    maxOutputTokens: numberValue(env, 'GROQ_MAX_COMPLETION_TOKENS', 4_096) || 4_096,
    identity: `${provider ?? 'none'}:${model}:${createHash('sha256').update(apiKey ?? '').digest('hex').slice(0, 10)}`,
  };

  const chainRead = readChain(env);
  return {
    production,
    teachingMode: value(env, 'TEACHING_MODE') === 'ai-first' ? 'ai-first' : 'hybrid',
    groq: {
      childUseApproved: groqChildUseApproved(env), ttsEnabled: !free && enabled(env, 'GROQ_TTS_ENABLED'), models: groqModels(env), sttAccuracyLanguages: groqAccuracyLanguages(env),
      setup: {
        key: Boolean(value(env, 'GROQ_API_KEY')), freeTierOnly: free, adult: groqHolderIsAdult(env), childUse: groqChildUseApproved(env),
        privacy: listedIn(env, 'PRIVACY_APPROVED_PROVIDERS'), spending: listedIn(env, 'PAID_APPROVED_PROVIDERS'),
      },
    },
    gemini: { childUseApproved: geminiChildUseApproved(env), models: geminiModels(env) },
    openrouter: { models: openrouterModels(env), setup: { key: Boolean(value(env, 'OPENROUTER_API_KEY')), privacy: listedIn(env, 'PRIVACY_APPROVED_PROVIDERS', 'openrouter'), spending: listedIn(env, 'PAID_APPROVED_PROVIDERS', 'openrouter') } },
    chain: chainRead.chain,
    chainIgnored: chainRead.ignored,
    animationPlanner: value(env, 'ANIMATION_PLANNER') === 'local' ? 'local' : 'model',
    zeroBilling: zeroBillingOn(env),
    materialsLimitBytes: Math.max(1, numberValue(env, 'MATERIALS_MAX_TOTAL_MB', 200)) * 1024 * 1024,
    ai: mainAi,
    teachers: { groq: teacherOf(env, mainAi, 'groq'), gemini: teacherOf(env, mainAi, 'gemini'), openrouter: teacherOf(env, mainAi, 'openrouter') },
    backup,
    callCaps: { perDay: numberValue(env, 'AI_DAILY_CALL_LIMIT', 0), perMinute: numberValue(env, 'AI_CALLS_PER_MINUTE', 0) },
    vision: groqVision(env, provider, apiKey, baseURL),
    stt: stt.service,
    tts: tts.service,
    voice: { stt: stt.setup, tts: tts.setup },
    browserCloudSpeech: enabled(env, 'BROWSER_CLOUD_SPEECH_APPROVED'),
    concurrency: {
      ai: numberValue(env, 'AI_MAX_CONCURRENT', 6), stt: numberValue(env, 'STT_MAX_CONCURRENT', 4),
      tts: numberValue(env, 'TTS_MAX_CONCURRENT', 6), waitMs: numberValue(env, 'QUEUE_WAIT_MS', 8_000),
    },
    accessCode: value(env, 'APP_ACCESS_CODE'),
    adminPasscode: value(env, 'ADMIN_PASSCODE'),
    secret: value(env, 'APP_SECRET'),
    allowAnonymousAI: env.ALLOW_ANONYMOUS_AI === '1' || env.ALLOW_ANONYMOUS_AI === 'true',
    supabase: url && anonKey ? { url, anonKey, serviceKey: value(env, 'SUPABASE_SERVICE_ROLE_KEY') } : null,
    dataDir: value(env, 'AVT_DATA_DIR') ?? '.data',
    stateStore: value(env, 'AVT_STATE_STORE') === 'supabase' || (value(env, 'AVT_STATE_STORE') !== 'file' && env.VERCEL === '1') ? 'supabase' : 'file',
    retentionDays: Math.max(365, numberValue(env, 'DATA_RETENTION_DAYS', 365)),
    // Vercel sets the client address itself, so there the header can be trusted without a setting.
    trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true' || env.VERCEL === '1',
    limits: {
      dailyRequests: atMost(numberValue(env, 'LIMIT_DAILY_REQUESTS', 3_750), FREE_LIMITS.dailyRequests),
      perStudentDaily: numberValue(env, 'LIMIT_PER_STUDENT_DAILY', 2_363),
      perSessionRequests: numberValue(env, 'LIMIT_PER_SESSION', 1_575),
      // 0 = no per-minute limit of our own: the AI service's own minute limit is the only one.
      perMinute: numberValue(env, 'LIMIT_PER_MINUTE', 0),
      dailyUsd: numberValue(env, 'LIMIT_DAILY_USD', 1),
      monthlyUsd: numberValue(env, 'LIMIT_MONTHLY_USD', 15),
      dailySttMinutes: atMost(numberValue(env, 'LIMIT_DAILY_STT_MINUTES', 1_800), FREE_LIMITS.dailySttMinutes),
      dailyTtsChars: numberValue(env, 'LIMIT_DAILY_TTS_CHARS', 7_875_000),
    },
    pricing: {
      inputPerMTok: numberValue(env, 'PRICE_INPUT_PER_MTOK', input),
      outputPerMTok: numberValue(env, 'PRICE_OUTPUT_PER_MTOK', output),
      sttPerMinute: numberValue(env, 'PRICE_STT_PER_MINUTE', speechPrice(env, stt.service?.provider, stt.service?.baseURL, stt.service?.model).perMinute),
      ttsPerMChar: numberValue(env, 'PRICE_TTS_PER_MCHAR', speechPrice(env, tts.service?.provider, tts.service?.baseURL, tts.service?.model).perMChar),
      known: costsNothing || listed !== undefined || priceOverridden,
      models: PRICES,
      overridden: priceOverridden,
      // Groq bills at least ten seconds for each recording.
      sttMinSeconds: stt.service?.provider === 'groq' ? 10 : 0,
    },
  };
}

function groqProvider({ ai, groq }: AppConfig, model: string) {
  return new GroqProvider(model, {
    apiKey: ai.apiKey!, baseURL: ai.baseURL!, reasoningEffort: ai.effort, maxCompletionTokens: ai.maxOutputTokens,
    // Never a tier that is charged for.
    ...(groq.setup.freeTierOnly ? { serviceTier: 'on_demand' as const } : {}),
  });
}

/** The provider for one of the teachers a parent may choose, or null when it is not usable. */
export function createTeacher(config: AppConfig, vendor: ChainId): AIProvider | null {
  const ai = config.teachers[vendor];
  if (ai.provider === null) return null;
  return createProvider({ ...config, ai });
}

/** Names this app on OpenRouter. Optional, and no child's data. */
const openrouterProvider = (ai: AppConfig['ai'], model: string) => new OpenRouterProvider(model, { apiKey: ai.apiKey!, baseURL: ai.baseURL, referer: process.env.OPENROUTER_SITE_URL, title: 'AI Visual Teacher' });

export function createProvider(config: AppConfig): AIProvider | null {
  const { ai } = config;
  if (ai.provider === 'groq') return groqProvider(config, ai.model);
  if (ai.provider === 'gemini') return new GeminiProvider(ai.model, { apiKey: ai.apiKey!, baseURL: ai.baseURL, thinkingLevel: ai.effort });
  if (ai.provider === 'openrouter') return openrouterProvider(ai, ai.model);
  if (ai.provider === 'anthropic') return new AnthropicProvider(ai.model, { apiKey: ai.apiKey!, baseURL: ai.baseURL, effort: ai.effort });
  if (ai.provider === 'openai-compatible') return new OpenAICompatibleProvider(ai.model, { baseURL: ai.baseURL!, apiKey: ai.apiKey });
  if (ai.provider === 'mock') return new MockProvider();
  return null;
}

/**
 * Claude, only if a parent or operator switched it on and gave it a key. Otherwise
 * Groq's own smaller model, which exists only where Groq itself passed every approval.
 */
export function createBackupProvider(config: AppConfig): AIProvider | null {
  const { backup, ai, groq, gemini } = config;
  // A Gemini student's backup is another Gemini model, never another company's.
  if (ai.provider === 'gemini' && !backup.enabled) {
    const fallback = gemini.models.teachingFallback;
    if (config.zeroBilling && !FREE_TIER_MODELS.has(fallback)) return null;
    return fallback === 'none' || fallback === ai.model ? null : new GeminiProvider(fallback, { apiKey: ai.apiKey!, baseURL: ai.baseURL, thinkingLevel: ai.effort });
  }
  if (!backup.enabled || backup.provider !== 'anthropic') {
    const { fallback } = groq.models;
    if (ai.provider !== 'groq' || fallback === 'none' || fallback === ai.model) return null;
    if (groq.setup.freeTierOnly && !FREE_MODELS.chat.includes(fallback)) return null;
    return groqProvider(config, fallback);
  }
  return new AnthropicProvider(backup.model, { apiKey: backup.apiKey!, baseURL: backup.baseURL, effort: ai.effort });
}

/** One provider in the chain, with the second model of the same service that stands in for an outage. */
export interface ChainLink { id: ChainId; provider: AIProvider; backup: AIProvider | null; /** Names this provider's pause. */ identity: string }

/** The second model of the same service, never another company's. Null when switched off or not allowed. */
function standbyOf(config: AppConfig, vendor: ChainId): AIProvider | null {
  const ai = config.teachers[vendor];
  if (ai.provider === null) return null;
  if (vendor === 'groq') {
    const { fallback } = config.groq.models;
    if (fallback === 'none' || fallback === ai.model) return null;
    if (config.groq.setup.freeTierOnly && !FREE_MODELS.chat.includes(fallback)) return null;
    return groqProvider({ ...config, ai }, fallback);
  }
  if (vendor === 'gemini') {
    const fallback = config.gemini.models.teachingFallback;
    if (fallback === 'none' || fallback === ai.model || (config.zeroBilling && !FREE_TIER_MODELS.has(fallback))) return null;
    return new GeminiProvider(fallback, { apiKey: ai.apiKey!, baseURL: ai.baseURL, thinkingLevel: ai.effort });
  }
  const { fallback } = config.openrouter.models;
  if (fallback === 'none' || fallback === ai.model) return null;
  if ((config.zeroBilling || config.groq.setup.freeTierOnly) && !isOpenRouterFree(fallback)) return null;
  return openrouterProvider(ai, fallback);
}

/**
 * The providers tried after the main one, in AI_FALLBACK_CHAIN order. A provider with no key, a missing approval or a
 * blocked model is left out here; the parent's permission for each is asked again before anything is sent to it.
 */
export function createChain(config: AppConfig, exclude: readonly string[] = []): ChainLink[] {
  const taken = new Set<string>([...exclude, ...(config.ai.provider ? [config.ai.provider] : [])]);
  const links: ChainLink[] = [];
  for (const id of config.chain) {
    if (taken.has(id)) continue;
    const provider = createTeacher(config, id);
    if (!provider) continue;
    taken.add(id);
    links.push({ id, provider, backup: standbyOf(config, id), identity: config.teachers[id].identity });
  }
  return links;
}
