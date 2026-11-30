import { describe, expect, it } from 'vitest';
import { createBackupProvider, createProvider, readConfig } from '@/lib/server/config';

/** Every approval a paid cloud vendor needs. */
const approve = (vendor: string) => ({ PRIVACY_APPROVED_PROVIDERS: vendor, PAID_APPROVED_PROVIDERS: vendor });
const gemini = { AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: 'g' };
const claude = { AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'a', ANTHROPIC_ENABLED: 'true' };

describe('external AI is off until approved', () => {
  it('uses no AI service by default, even when keys are present', () => {
    const config = readConfig({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a', SARVAM_API_KEY: 's', AZURE_SPEECH_KEY: 'z' });
    expect(config.ai).toMatchObject({ requested: 'gemini', provider: null });
    expect(createProvider(config)).toBeNull();
    expect(createBackupProvider(config)).toBeNull();
    expect(config.stt).toBeNull();
    expect(config.tts).toBeNull();
    expect(config.browserCloudSpeech).toBe(false);
  });

  it('keeps Gemini off with a key, privacy and spending approval but no permission for children', () => {
    const config = readConfig({ ...gemini, ...approve('gemini') });
    expect(config.ai.provider).toBeNull();
    expect(createProvider(config)).toBeNull();
    expect(config.ai.blocked).toHaveLength(1);
    expect(config.ai.blocked[0]).toContain('GEMINI_CHILD_USE_PERMISSION');
  });

  it('does not accept a bare yes as written permission', () => {
    for (const answer of ['true', 'yes', '1', 'ok']) {
      expect(readConfig({ ...gemini, ...approve('gemini'), GEMINI_CHILD_USE_PERMISSION: answer }).ai.provider).toBeNull();
    }
  });

  it('allows Gemini only when written permission is recorded and both approvals are given', () => {
    const permitted = { ...gemini, GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'Google letter ref ABC-123 dated 2027-01-12' };
    expect(readConfig(permitted).ai.provider).toBeNull();
    expect(readConfig({ ...permitted, ...approve('gemini') }).ai.provider).toBe('gemini');
  });

  it('needs separate privacy and spending approval for Claude', () => {
    expect(readConfig(claude).ai.blocked).toHaveLength(2);
    expect(readConfig({ ...claude, PRIVACY_APPROVED_PROVIDERS: 'anthropic' }).ai.blocked).toEqual([expect.stringContaining('PAID_APPROVED_PROVIDERS')]);
    expect(readConfig({ ...claude, PAID_APPROVED_PROVIDERS: 'anthropic' }).ai.blocked).toEqual([expect.stringContaining('PRIVACY_APPROVED_PROVIDERS')]);
    expect(createProvider(readConfig({ ...claude, ...approve('anthropic') }))?.id).toBe('anthropic');
  });

  it('does not carry one vendor’s approval over to another', () => {
    expect(readConfig({ ...claude, ...approve('azure, sarvam') }).ai.provider).toBeNull();
  });

  it('keeps the Claude backup off without approval, even when switched on', () => {
    const env = { ...claude, AI_PRIMARY_PROVIDER: 'mock', AI_BACKUP_ENABLED: 'true' };
    expect(createBackupProvider(readConfig(env))).toBeNull();
    expect(readConfig(env).backup.missing.join(' ')).toContain('PAID_APPROVED_PROVIDERS');
  });

  it('approves OpenAI compatible services one host at a time', () => {
    const env = { AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: 'https://llm.example.com/v1', AI_MODEL: 'm' };
    expect(readConfig({ ...env, ...approve('openai-compatible') }).ai.provider).toBeNull();
    expect(readConfig({ ...env, ...approve('llm.example.com') }).ai.provider).toBe('openai-compatible');
  });

  it('asks no spending approval for a model on the operator’s own network, but still asks for privacy approval', () => {
    for (const host of ['localhost', '127.0.0.1', '10.0.0.4', '192.168.1.20', '172.20.0.2']) {
      const env = { AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: `http://${host}:8000/v1`, AI_MODEL: 'm' };
      expect(readConfig(env).ai.blocked).toEqual([expect.stringContaining('PRIVACY_APPROVED_PROVIDERS')]);
      const approved = readConfig({ ...env, PRIVACY_APPROVED_PROVIDERS: host });
      expect(approved.ai.provider).toBe('openai-compatible');
      expect(approved.pricing).toMatchObject({ inputPerMTok: 0, outputPerMTok: 0 });
    }
    // Public addresses that merely look similar are not local.
    for (const host of ['172.32.0.1', '11.0.0.1', 'localhost.example.com']) {
      expect(readConfig({ AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: `http://${host}/v1`, AI_MODEL: 'm', PRIVACY_APPROVED_PROVIDERS: host }).ai.provider).toBeNull();
    }
  });
});

describe('choosing speech services', () => {
  const azure = { STT_PROVIDER: 'azure', TTS_PROVIDER: 'azure', AZURE_SPEECH_ENABLED: 'true', AZURE_SPEECH_KEY: 'z', AZURE_SPEECH_ENDPOINT: 'https://res.cognitiveservices.azure.com', AZURE_SPEECH_REGION: 'centralindia' };
  const sarvam = { STT_PROVIDER: 'sarvam', TTS_PROVIDER: 'sarvam', SARVAM_API_KEY: 's' };

  it('chooses listening and speaking separately from teaching and from each other', () => {
    const config = readConfig({ ...claude, ...azure, TTS_PROVIDER: 'sarvam', SARVAM_API_KEY: 's', ...approve('anthropic,azure,sarvam') });
    expect(config.ai.provider).toBe('anthropic');
    expect(config.stt?.provider).toBe('azure');
    expect(config.tts?.provider).toBe('sarvam');
  });

  it.each([['azure', azure], ['sarvam', sarvam]] as const)('keeps %s speech off until approved', (vendor, env) => {
    const off = readConfig(env);
    expect(off.stt).toBeNull();
    expect(off.tts).toBeNull();
    expect(off.voice.stt.blocked).toHaveLength(2);
    const on = readConfig({ ...env, ...approve(vendor) });
    expect(on.stt?.provider).toBe(vendor);
    expect(on.tts?.provider).toBe(vendor);
  });

  it('names what is missing for each speech provider', () => {
    expect(readConfig({ STT_PROVIDER: 'azure', TTS_PROVIDER: 'azure' }).voice).toMatchObject({
      stt: { missing: ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_ENDPOINT'] }, tts: { missing: ['AZURE_SPEECH_KEY', 'AZURE_SPEECH_REGION'] },
    });
    expect(readConfig({ STT_PROVIDER: 'sarvam' }).voice.stt.missing).toEqual(['SARVAM_API_KEY']);
    expect(readConfig({ STT_PROVIDER: 'whisperer' }).voice.stt.missing[0]).toContain('whisperer');
  });

  it('prices each speech service from its published rate', () => {
    const a = readConfig({ ...azure, ...approve('azure') }).pricing;
    expect(a.sttPerMinute).toBeCloseTo(1 / 60, 6);
    expect(a.ttsPerMChar).toBe(15);
    const s = readConfig({ ...sarvam, ...approve('sarvam'), USD_INR: '100' }).pricing;
    expect(s.sttPerMinute).toBeCloseTo(0.0049, 6);
    expect(s.ttsPerMChar).toBeCloseTo(30, 6);
  });

  it('reads concurrency limits', () => {
    expect(readConfig({}).concurrency).toEqual({ ai: 6, stt: 4, tts: 6, waitMs: 8000 });
    expect(readConfig({ AI_MAX_CONCURRENT: '2', STT_MAX_CONCURRENT: '3', TTS_MAX_CONCURRENT: '1' }).concurrency).toMatchObject({ ai: 2, stt: 3, tts: 1 });
  });
});
