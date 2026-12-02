/**
 * Gemini can be chosen for all three AI tasks, and stays off until children's use
 * is permitted. Azure and Claude stay off until switched on. (Groq, the planned
 * provider, is covered by groq-gates.test.ts.)
 */
import { describe, expect, it } from 'vitest';
import { createBackupProvider, createProvider, readConfig } from '@/lib/server/config';

const approve = (vendor: string) => ({ PRIVACY_APPROVED_PROVIDERS: vendor, PAID_APPROVED_PROVIDERS: vendor });
const PERMISSION = 'Google letter ref ABC-123 dated 2027-01-12';
const chosen = { AI_PRIMARY_PROVIDER: 'gemini', STT_PROVIDER: 'gemini', TTS_PROVIDER: 'gemini' };
const permitted = { ...chosen, GEMINI_API_KEY: 'g', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: PERMISSION, ...approve('gemini') };

describe('Gemini, when chosen', () => {
  it('serves teaching, listening and speaking, with the documented model IDs, and is off', () => {
    const config = readConfig(chosen);
    expect(config.ai).toMatchObject({ requested: 'gemini', provider: null });
    expect(config.voice.stt.requested).toBe('gemini');
    expect(config.voice.tts.requested).toBe('gemini');
    expect(config.stt).toBeNull();
    expect(config.tts).toBeNull();
    expect(createProvider(config)).toBeNull();
    expect(config.gemini).toEqual({
      childUseApproved: false,
      models: {
        teaching: 'gemini-3.1-flash-lite', teachingFallback: 'gemini-3.5-flash-lite', stt: 'gemini-3.5-transcribe',
        sttLive: 'gemini-3.5-transcribe-live', tts: 'gemini-3.8-flash-lite-tts',
      },
    });
  });

  it('stays off for every task when only a key is present', () => {
    const config = readConfig({ ...chosen, GEMINI_API_KEY: 'g' });
    expect([config.ai.provider, config.stt, config.tts]).toEqual([null, null, null]);
    for (const reasons of [config.ai.blocked, config.voice.stt.blocked, config.voice.tts.blocked]) {
      expect(reasons.join(' ')).toContain('GEMINI_CHILD_APP_APPROVED');
      expect(reasons.join(' ')).toContain('GEMINI_CHILD_USE_PERMISSION');
    }
  });

  it.each([
    ['the switch alone', { GEMINI_CHILD_APP_APPROVED: 'true' }],
    ['the written record alone', { GEMINI_CHILD_USE_PERMISSION: PERMISSION }],
    ['a switch with a bare yes as the record', { GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'yes' }],
  ])('is not opened by %s, even with privacy and spending approval', (_, settings) => {
    const config = readConfig({ ...chosen, GEMINI_API_KEY: 'g', ...approve('gemini'), ...settings });
    expect([config.ai.provider, config.stt, config.tts]).toEqual([null, null, null]);
  });

  it('opens all three tasks only with the switch, the record and both approvals', () => {
    const config = readConfig(permitted);
    expect(config.gemini.childUseApproved).toBe(true);
    expect(config.ai).toMatchObject({ provider: 'gemini', model: 'gemini-3.1-flash-lite' });
    expect(config.stt).toMatchObject({ provider: 'gemini', model: 'gemini-3.5-transcribe' });
    expect(config.tts).toMatchObject({ provider: 'gemini', model: 'gemini-3.8-flash-lite-tts', voice: 'Kore' });
  });

  it('takes each model from its own setting, and still reads the older GEMINI_MODEL', () => {
    const config = readConfig({ ...permitted, GEMINI_TEACHING_MODEL: 'teach-x', GEMINI_STT_MODEL: 'hear-x', GEMINI_TTS_MODEL: 'gemini-3.8-flash-tts', GEMINI_STT_LIVE_MODEL: 'live-x' });
    expect([config.ai.model, config.stt?.model, config.tts?.model, config.gemini.models.sttLive]).toEqual(['teach-x', 'hear-x', 'gemini-3.8-flash-tts', 'live-x']);
    expect(readConfig({ ...permitted, GEMINI_MODEL: 'older' }).ai.model).toBe('older');
  });

  it('prices Gemini listening and both speaking models from the published rates', () => {
    expect(readConfig(permitted).pricing.sttPerMinute).toBeCloseTo(0.005, 5);
    expect(readConfig(permitted).pricing.ttsPerMChar).toBe(31);
    expect(readConfig({ ...permitted, GEMINI_TTS_MODEL: 'gemini-3.8-flash-tts' }).pricing.ttsPerMChar).toBe(47);
  });
});

describe('Azure is kept for later and is switched off', () => {
  const azure = {
    STT_PROVIDER: 'azure', TTS_PROVIDER: 'azure', AZURE_SPEECH_KEY: 'z',
    AZURE_SPEECH_ENDPOINT: 'https://x.cognitiveservices.azure.com', AZURE_SPEECH_REGION: 'centralindia', ...approve('azure'),
  };

  it('needs AZURE_SPEECH_ENABLED as well as the approvals', () => {
    const off = readConfig(azure);
    expect([off.stt, off.tts]).toEqual([null, null]);
    expect(off.voice.stt.blocked).toEqual([expect.stringContaining('AZURE_SPEECH_ENABLED')]);
    const on = readConfig({ ...azure, AZURE_SPEECH_ENABLED: 'true' });
    expect(on.stt?.provider).toBe('azure');
    expect(on.tts?.provider).toBe('azure');
  });

  it('is not opened by the switch without approvals', () => {
    expect(readConfig({ ...azure, AZURE_SPEECH_ENABLED: 'true', PRIVACY_APPROVED_PROVIDERS: '', PAID_APPROVED_PROVIDERS: '' }).stt).toBeNull();
  });

  it('works independently of the Gemini settings', () => {
    const config = readConfig({ ...azure, AZURE_SPEECH_ENABLED: 'true', GEMINI_API_KEY: 'g' });
    expect(config.stt?.provider).toBe('azure');
    expect(config.ai.provider).toBeNull();
  });
});

describe('Claude is kept and switched off', () => {
  const claude = { AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'a', ...approve('anthropic') };

  it('needs ANTHROPIC_ENABLED as the main teacher', () => {
    expect(readConfig(claude).ai.provider).toBeNull();
    expect(readConfig(claude).ai.blocked).toEqual([expect.stringContaining('ANTHROPIC_ENABLED')]);
    expect(readConfig({ ...claude, ANTHROPIC_ENABLED: 'true' }).ai.provider).toBe('anthropic');
  });

  it('needs ANTHROPIC_ENABLED as the backup too', () => {
    const backup = { AI_BACKUP_ENABLED: 'true', ANTHROPIC_API_KEY: 'a', ...approve('anthropic') };
    expect(createBackupProvider(readConfig(backup))).toBeNull();
    expect(createBackupProvider(readConfig({ ...backup, ANTHROPIC_ENABLED: 'true' }))?.id).toBe('anthropic');
  });
});

describe('Gemini on the free plan', () => {
  it('stays off for children even with every approval, until the flag is removed', () => {
    expect(readConfig({ ...permitted }).ai.provider).toBe('gemini');
    expect(readConfig({ ...permitted, GEMINI_FREE_PLAN: 'true' }).ai.provider).toBeNull();
  });
});

describe('Gemini free-tier-only allowlist', () => {
  it('blocks a model whose free tier is not verified, and allows the verified defaults', () => {
    expect(readConfig({ ...permitted, GEMINI_FREE_TIER_ONLY: 'true' }).ai.provider).toBe('gemini');
    expect(readConfig({ ...permitted, GEMINI_FREE_TIER_ONLY: 'true', GEMINI_TEACHING_MODEL: 'gemini-9-ultra' }).ai.provider).toBeNull();
  });
});
