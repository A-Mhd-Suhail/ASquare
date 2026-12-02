/**
 * Groq is the planned provider for teaching and listening. Nothing is sent until
 * a key, the review of use by children, privacy approval and spending approval
 * are all present. Speaking stays with the voices on the device.
 */
import { describe, expect, it } from 'vitest';
import { createBackupProvider, createProvider, readConfig } from '@/lib/server/config';

const approve = (vendor: string) => ({ PRIVACY_APPROVED_PROVIDERS: vendor, PAID_APPROVED_PROVIDERS: vendor });
const REVIEW = 'Terms and DPDP review by S. on 2027-01-12';
const KEY = { GROQ_API_KEY: 'gsk-test' };
const reviewed = { ...KEY, GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: REVIEW };
const permitted = { ...reviewed, ...approve('groq') };
const everything = (c: ReturnType<typeof readConfig>) => [c.ai.provider, c.stt, c.tts];

describe('Groq is the planned provider', () => {
  it('is chosen for teaching and listening, device voices speak, and all is off', () => {
    const config = readConfig({});
    expect(config.ai).toMatchObject({ requested: 'groq', provider: null, missing: ['GROQ_API_KEY'], model: 'openai/gpt-oss-120b' });
    expect(config.voice.stt.requested).toBe('groq');
    expect(config.voice.tts.requested).toBe('none');
    expect(everything(config)).toEqual([null, null, null]);
    expect(createProvider(config)).toBeNull();
    expect(createBackupProvider(config)).toBeNull();
    expect(config.groq).toEqual({
      childUseApproved: false, ttsEnabled: false,
      models: { chat: 'openai/gpt-oss-120b', fallback: 'openai/gpt-oss-20b', stt: 'whisper-large-v3-turbo', sttAccuracy: 'whisper-large-v3', tts: 'canopylabs/orpheus-v1-english' },
      sttAccuracyLanguages: ['ta', 'te'],
      setup: { key: false, freeTierOnly: false, adult: false, childUse: false, privacy: false, spending: false },
    });
  });

  it('is not opened by a key alone', () => {
    const config = readConfig(KEY);
    expect(everything(config)).toEqual([null, null, null]);
    for (const reasons of [config.ai.blocked, config.voice.stt.blocked]) {
      expect(reasons.join(' ')).toContain('GROQ_CHILD_APP_APPROVED');
      expect(reasons.join(' ')).toContain('PRIVACY_APPROVED_PROVIDERS');
      expect(reasons.join(' ')).toContain('PAID_APPROVED_PROVIDERS');
    }
  });

  it.each([
    ['approvals without the review of use by children', { ...approve('groq') }],
    ['the switch without a written review', { GROQ_CHILD_APP_APPROVED: 'true', ...approve('groq') }],
    ['a bare yes as the review', { GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'yes', ...approve('groq') }],
    ['the review without the switch', { GROQ_CHILD_USE_REVIEW: REVIEW, ...approve('groq') }],
    ['no privacy approval', { ...reviewed, PAID_APPROVED_PROVIDERS: 'groq' }],
    ['no spending approval', { ...reviewed, PRIVACY_APPROVED_PROVIDERS: 'groq' }],
  ])('stays off with %s', (_, settings) => {
    expect(everything(readConfig({ ...KEY, ...settings }))).toEqual([null, null, null]);
  });

  it('stays off without a key, whatever is approved', () => {
    expect(everything(readConfig({ ...permitted, GROQ_API_KEY: '' }))).toEqual([null, null, null]);
  });

  it('opens teaching and listening once everything is in place', () => {
    const config = readConfig(permitted);
    expect(config.ai).toMatchObject({ provider: 'groq', model: 'openai/gpt-oss-120b', effort: 'low' });
    expect(createProvider(config)?.id).toBe('groq');
    expect(config.stt).toMatchObject({ provider: 'groq', model: 'whisper-large-v3-turbo', baseURL: 'https://api.groq.com/openai/v1', checkRecording: true });
    // Speech language is always given to the service: detection is not offered.
    expect(config.stt?.canDetect).toBeFalsy();
    // Tamil and Telugu use the larger model unless turned off.
    expect(config.stt?.accuracy).toMatchObject({ model: 'whisper-large-v3', languages: ['ta', 'te'] });
    expect(readConfig({ ...permitted, GROQ_STT_ACCURACY_LANGUAGES: 'none' }).stt?.accuracy).toBeUndefined();
    expect(config.tts).toBeNull();
  });

  it('takes each model from its own setting', () => {
    const config = readConfig({ ...permitted, GROQ_CHAT_MODEL: 'openai/gpt-oss-20b', GROQ_STT_MODEL: 'whisper-large-v3', AI_EFFORT: 'medium' });
    expect(config.ai).toMatchObject({ model: 'openai/gpt-oss-20b', effort: 'medium' });
    expect(config.stt?.model).toBe('whisper-large-v3');
  });

  it('uses the accuracy model only for the languages named', () => {
    const config = readConfig({ ...permitted, GROQ_STT_ACCURACY_LANGUAGES: 'ta, te' });
    expect(config.stt?.accuracy).toMatchObject({ model: 'whisper-large-v3', languages: ['ta', 'te'] });
    expect(readConfig({ ...permitted, GROQ_STT_ACCURACY_LANGUAGES: 'all' }).stt?.accuracy?.languages).toContain('en');
  });

  it('prices the Groq models from the published rates', () => {
    const config = readConfig({ ...permitted, GROQ_STT_ACCURACY_LANGUAGES: 'ta' });
    expect(config.pricing).toMatchObject({ inputPerMTok: 0.15, outputPerMTok: 0.6, known: true, sttMinSeconds: 10 });
    expect(config.pricing.sttPerMinute).toBeCloseTo(0.04 / 60, 9);
    expect(config.stt?.accuracy?.perMinute).toBeCloseTo(0.111 / 60, 9);
    expect(readConfig({ ...permitted, GROQ_CHAT_MODEL: 'openai/gpt-oss-20b' }).pricing).toMatchObject({ inputPerMTok: 0.075, outputPerMTok: 0.3 });
  });

  it('prices a model it does not know high, so the budget never runs under', () => {
    const config = readConfig({ ...permitted, GROQ_CHAT_MODEL: 'someone/new-model', GROQ_STT_MODEL: 'whisper-next' });
    expect(config.pricing).toMatchObject({ inputPerMTok: 10, outputPerMTok: 50, known: false });
    expect(config.pricing.sttPerMinute).toBeCloseTo(0.111 / 60, 9);
  });

  it('keeps the shipped spending limits', () => {
    expect(readConfig(permitted).limits).toMatchObject({ dailyUsd: 1, monthlyUsd: 15 });
  });
});

describe('Groq speech is experimental and switched off', () => {
  const speech = { ...permitted, GROQ_TTS_ENABLED: 'true' };

  it('needs its own switch even when chosen by name', () => {
    const config = readConfig({ ...permitted, TTS_PROVIDER: 'groq' });
    expect(config.tts).toBeNull();
    expect(config.voice.tts.blocked).toEqual([expect.stringContaining('GROQ_TTS_ENABLED')]);
  });

  it('needs the same approvals as everything else', () => {
    expect(readConfig({ ...KEY, GROQ_TTS_ENABLED: 'true' }).tts).toBeNull();
  });

  it('speaks English only, with a published voice, when switched on and approved', () => {
    expect(readConfig(speech).tts).toMatchObject({ provider: 'groq', model: 'canopylabs/orpheus-v1-english', voice: 'diana', languages: ['en'], appliesSpeed: false });
    expect(readConfig({ ...speech, GROQ_TTS_VOICE: 'troy' }).tts?.voice).toBe('troy');
    expect(readConfig(speech).pricing.ttsPerMChar).toBe(22);
  });

  it('refuses a voice or model it cannot use', () => {
    expect(readConfig({ ...speech, GROQ_TTS_VOICE: 'Kore' }).tts).toBeNull();
    expect(readConfig({ ...speech, GROQ_TTS_MODEL: 'canopylabs/orpheus-arabic-saudi' }).tts).toBeNull();
  });

  it('can be left to device voices while the switch is on', () => {
    expect(readConfig({ ...speech, TTS_PROVIDER: 'none' }).tts).toBeNull();
  });
});

describe('other providers are untouched and Groq cannot slip in under another name', () => {
  it('keeps Gemini selectable and still blocked', () => {
    const config = readConfig({ AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: 'g', ...approve('gemini') });
    expect(config.ai.provider).toBeNull();
    expect(config.ai.blocked[0]).toContain('GEMINI_CHILD_USE_PERMISSION');
  });

  it.each([
    ['https://api.groq.com/openai/v1', 'GROQ_CHILD_APP_APPROVED'],
    ['https://generativelanguage.googleapis.com/v1beta/openai', 'GEMINI_CHILD_USE_PERMISSION'],
    ['https://api.anthropic.com/v1', 'ANTHROPIC_ENABLED'],
  ])('applies a vendor’s own rules to its address used as an OpenAI compatible server: %s', (url, rule) => {
    const host = new URL(url).hostname;
    const config = readConfig({ AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: url, AI_MODEL: 'm', AI_API_KEY: 'k', ...approve(host) });
    expect(config.ai.provider).toBeNull();
    expect(config.ai.blocked.join(' ')).toContain(rule);
  });
});
