import { createHash } from 'node:crypto';
import type { AIProvider, ProviderId } from '../ai/types';
import { AnthropicProvider, type Effort } from '../ai/anthropic';
import { GeminiProvider } from '../ai/gemini';
import { OpenAICompatibleProvider } from '../ai/openai-compatible';
import { MockProvider } from '../ai/mock';
import { blockers, geminiChildUseApproved, hostOf, isPrivateHost, type Vendor } from '../providers/policy';
import type { SttProvider, TtsProvider } from '../voice/types';

export type Env = Record<string, string | undefined>;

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

export interface Pricing { inputPerMTok: number; outputPerMTok: number; sttPerMinute: number; ttsPerMChar: number; known: boolean }

/**
 * USD per million tokens (checked November and December 2026). Gemini uses the
 * rate announced from 1 January 2027, not the lower introductory one, so a
 * spending limit is never underestimated. A free tier project is not billed.
 */
const PRICES: Record<string, [number, number]> = {
  'gemini-3.8-flash': [1.5, 7.5],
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
  /** Google Gemini: whether use for children is recorded as permitted, and the model for each task. */
  gemini: { childUseApproved: boolean; models: { teaching: string; stt: string; sttLive: string; tts: string } };
  /** Who plans the drawings for AI answers: the teaching model, or the local planner. */
  animationPlanner: 'model' | 'local';
  ai: {
    /** What AI_PRIMARY_PROVIDER asks for. "gemini" unless set; it stays off until approved. */
    requested: string;
    /** Null while anything is missing or not yet approved. */
    provider: ProviderId | null;
    model: string;
    effort: Effort;
    apiKey?: string;
    baseURL?: string;
    timeoutMs: number;
    /** Human readable list of what is missing before the AI teacher can work. */
    missing: string[];
    /** Approvals still needed before the chosen service may be used. */
    blocked: string[];
    /** Changes with the provider, model or key. Contains no secret. */
    identity: string;
  };
  /** A second provider for outages only. Off unless switched on. */
  backup: { enabled: boolean; provider: 'anthropic' | null; model: string; apiKey?: string; baseURL?: string; missing: string[] };
  /** Extra limits on calls to the AI service. Zero means no extra limit. */
  callCaps: { perDay: number; perMinute: number };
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
  /** Days the processing log is kept. Never less than a year. */
  retentionDays: number;
  trustProxy: boolean;
  limits: Limits;
  pricing: Pricing;
}

export interface SttConfig { provider: SttProvider; baseURL: string; apiKey: string; model: string }
export interface TtsConfig { provider: TtsProvider; baseURL: string; apiKey: string; model: string; voice: string }
export interface VoiceSetup { requested: string; missing: string[]; blocked: string[] }

const value = (env: Env, key: string) => env[key]?.trim() || undefined;

function numberValue(env: Env, key: string, fallback: number): number {
  const raw = value(env, key);
  const parsed = raw === undefined ? NaN : Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

const enabled = (env: Env, key: string) => /^(1|true|yes)$/i.test(value(env, key) ?? '');

/** Google's model IDs, as listed in its documentation on 1 December 2026. */
function geminiModels(env: Env): AppConfig['gemini']['models'] {
  return {
    teaching: value(env, 'GEMINI_TEACHING_MODEL') ?? value(env, 'GEMINI_MODEL') ?? 'gemini-3.8-flash',
    stt: value(env, 'GEMINI_STT_MODEL') ?? 'gemini-3.5-transcribe',
    // Recorded for later: real-time transcription is not used by this app.
    sttLive: value(env, 'GEMINI_STT_LIVE_MODEL') ?? 'gemini-3.5-transcribe-live',
    tts: value(env, 'GEMINI_TTS_MODEL') ?? 'gemini-3.8-flash-lite-tts',
  };
}

/** Reads one speech role. The service is only returned once nothing is missing and it is approved. */
function readSpeech<T extends { provider: SttProvider; baseURL: string }>(env: Env, role: 'STT' | 'TTS'): { service: T | null; setup: VoiceSetup } {
  // Settings from before STT_PROVIDER existed meant an OpenAI compatible server.
  const requested = value(env, `${role}_PROVIDER`) ?? (value(env, `${role}_BASE_URL`) ? 'openai-compatible' : 'gemini');
  const missing: string[] = [];
  const need = (key: string) => { const found = value(env, key); if (!found) missing.push(key); return found ?? ''; };
  let service: Record<string, string> | null = null;
  if (requested === 'gemini') {
    const models = geminiModels(env);
    service = {
      apiKey: need('GEMINI_API_KEY'), baseURL: value(env, 'GEMINI_BASE_URL') ?? '',
      model: role === 'STT' ? models.stt : models.tts,
      ...(role === 'TTS' ? { voice: value(env, 'GEMINI_TTS_VOICE') ?? 'Kore' } : {}),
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
    missing.push(`${role}_PROVIDER "${requested}" is not supported. Use gemini, azure, sarvam, openai-compatible or none.`);
  }
  const blocked = service ? blockers(requested as Vendor, env, service.baseURL || undefined) : [];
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
  if (provider === 'gemini') return { perMinute: 0.005, perMChar: model?.includes('lite') === false ? 47 : 31 };
  if (provider === 'azure') return { perMinute: 1 / 60, perMChar: 15 };
  if (provider === 'sarvam') return { perMinute: 0.49 / rupees, perMChar: 3000 / rupees };
  if (provider === 'openai-compatible' && isPrivateHost(hostOf(baseURL))) return { perMinute: 0, perMChar: 0 };
  return { perMinute: 0.006, perMChar: 15 };
}

export function readConfig(env: Env = process.env): AppConfig {
  const production = env.NODE_ENV === 'production';
  // Gemini is the planned teacher. Choosing it, or holding a key, sends nothing: approvals do that.
  const requested = value(env, 'AI_PRIMARY_PROVIDER') ?? value(env, 'AI_PROVIDER') ?? 'gemini';
  const missing: string[] = [];
  let provider: AppConfig['ai']['provider'] = null;
  let apiKey: string | undefined;
  let baseURL: string | undefined;
  let model = '';

  if (requested === 'mock') {
    if (!production || env.AVT_ALLOW_MOCK === '1') { provider = 'mock'; model = 'mock-teacher'; }
    else missing.push('AI_PRIMARY_PROVIDER=mock is only allowed in tests. Choose a real provider.');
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
    missing.push(`AI_PRIMARY_PROVIDER "${requested}" is not supported. Use anthropic, openai-compatible, gemini or none.`);
  }
  const vendor = requested === 'gemini' || requested === 'anthropic' || requested === 'openai-compatible' ? requested : null;
  const blocked = vendor ? blockers(vendor, env, baseURL) : [];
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
      backupMissing.push(...blockers('anthropic', env));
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

  const listed = PRICES[model];
  const free = provider === 'mock' || (provider === 'openai-compatible' && isPrivateHost(hostOf(baseURL)));
  const [input, output] = free ? [0, 0] : listed ?? UNKNOWN_PRICE;
  const priceOverridden = value(env, 'PRICE_INPUT_PER_MTOK') !== undefined && value(env, 'PRICE_OUTPUT_PER_MTOK') !== undefined;

  return {
    production,
    teachingMode: value(env, 'TEACHING_MODE') === 'ai-first' ? 'ai-first' : 'hybrid',
    gemini: { childUseApproved: geminiChildUseApproved(env), models: geminiModels(env) },
    animationPlanner: value(env, 'ANIMATION_PLANNER') === 'local' ? 'local' : 'model',
    ai: {
      requested, provider, model, effort, apiKey, baseURL, timeoutMs: numberValue(env, 'AI_TIMEOUT_MS', 45_000), missing, blocked,
      identity: `${provider ?? 'none'}:${model}:${createHash('sha256').update(apiKey ?? '').digest('hex').slice(0, 10)}`,
    },
    backup,
    callCaps: { perDay: numberValue(env, 'AI_DAILY_CALL_LIMIT', 0), perMinute: numberValue(env, 'AI_CALLS_PER_MINUTE', 0) },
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
    retentionDays: Math.max(365, numberValue(env, 'DATA_RETENTION_DAYS', 365)),
    trustProxy: env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true',
    limits: {
      dailyRequests: numberValue(env, 'LIMIT_DAILY_REQUESTS', 300),
      perStudentDaily: numberValue(env, 'LIMIT_PER_STUDENT_DAILY', 60),
      perSessionRequests: numberValue(env, 'LIMIT_PER_SESSION', 40),
      perMinute: numberValue(env, 'LIMIT_PER_MINUTE', 12),
      dailyUsd: numberValue(env, 'LIMIT_DAILY_USD', 1),
      monthlyUsd: numberValue(env, 'LIMIT_MONTHLY_USD', 15),
      dailySttMinutes: numberValue(env, 'LIMIT_DAILY_STT_MINUTES', 60),
      dailyTtsChars: numberValue(env, 'LIMIT_DAILY_TTS_CHARS', 200_000),
    },
    pricing: {
      inputPerMTok: numberValue(env, 'PRICE_INPUT_PER_MTOK', input),
      outputPerMTok: numberValue(env, 'PRICE_OUTPUT_PER_MTOK', output),
      sttPerMinute: numberValue(env, 'PRICE_STT_PER_MINUTE', speechPrice(env, stt.service?.provider, stt.service?.baseURL, stt.service?.model).perMinute),
      ttsPerMChar: numberValue(env, 'PRICE_TTS_PER_MCHAR', speechPrice(env, tts.service?.provider, tts.service?.baseURL, tts.service?.model).perMChar),
      known: free || listed !== undefined || priceOverridden,
    },
  };
}

export function createProvider(config: AppConfig): AIProvider | null {
  const { ai } = config;
  if (ai.provider === 'gemini') return new GeminiProvider(ai.model, { apiKey: ai.apiKey!, baseURL: ai.baseURL, thinkingLevel: ai.effort });
  if (ai.provider === 'anthropic') return new AnthropicProvider(ai.model, { apiKey: ai.apiKey!, baseURL: ai.baseURL, effort: ai.effort });
  if (ai.provider === 'openai-compatible') return new OpenAICompatibleProvider(ai.model, { baseURL: ai.baseURL!, apiKey: ai.apiKey });
  if (ai.provider === 'mock') return new MockProvider();
  return null;
}

/** Null unless a parent or operator has switched the backup on and given it a key. */
export function createBackupProvider(config: AppConfig): AIProvider | null {
  const { backup, ai } = config;
  if (!backup.enabled || backup.provider !== 'anthropic') return null;
  return new AnthropicProvider(backup.model, { apiKey: backup.apiKey!, baseURL: backup.baseURL, effort: ai.effort });
}
