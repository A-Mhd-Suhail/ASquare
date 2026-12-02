import { describe, expect, it } from 'vitest';
import { createBackupProvider, createProvider, readConfig as read, type Env } from '@/lib/server/config';

/** These tests are about choosing a provider, so approvals are given. policy.test.ts covers the approvals. */
const APPROVED: Env = { PRIVACY_APPROVED_PROVIDERS: 'gemini,anthropic', PAID_APPROVED_PROVIDERS: 'gemini,anthropic', GEMINI_CHILD_USE_PERMISSION: 'test permission reference', GEMINI_CHILD_APP_APPROVED: 'true', ANTHROPIC_ENABLED: 'true' };
const readConfig = (env: Env) => read({ ...APPROVED, ...env });
const gemini = (env: Env) => readConfig({ AI_PRIMARY_PROVIDER: 'gemini', ...env });

describe('choosing the AI provider', () => {
  it('plans on Groq unless told otherwise, and says what is missing', () => {
    expect(readConfig({}).ai).toMatchObject({ requested: 'groq', provider: null, missing: ['GROQ_API_KEY'] });
    expect(readConfig({ AI_PRIMARY_PROVIDER: 'none' }).ai).toMatchObject({ provider: null, missing: ['AI_PRIMARY_PROVIDER'] });
    const config = gemini({});
    expect(config.ai).toMatchObject({ provider: null, model: 'gemini-3.1-flash-lite', missing: ['GEMINI_API_KEY'] });
    expect(createProvider(config)).toBeNull();
  });

  it('uses Gemini once its key is set, with a configurable model', () => {
    const config = gemini({ GEMINI_API_KEY: 'g' });
    expect(config.ai).toMatchObject({ provider: 'gemini', model: 'gemini-3.1-flash-lite', effort: 'low' });
    expect(createProvider(config)?.id).toBe('gemini');
    expect(gemini({ GEMINI_API_KEY: 'g', GEMINI_MODEL: 'gemini-3.6-flash', AI_EFFORT: 'medium' }).ai).toMatchObject({ model: 'gemini-3.6-flash', effort: 'medium' });
  });

  it('prices Gemini at the rate that applies from January 2027, so the budget never runs under', () => {
    expect(gemini({ GEMINI_API_KEY: 'g' }).pricing).toMatchObject({ inputPerMTok: 1.5, outputPerMTok: 7.5, known: true });
  });

  it('keeps Claude completely off by default, even when its key is present', () => {
    for (const env of [{ ANTHROPIC_API_KEY: 'a' }, { ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g', AI_BACKUP_PROVIDER: 'anthropic' }, { ANTHROPIC_API_KEY: 'a', GEMINI_API_KEY: 'g', AI_BACKUP_ENABLED: 'false' }]) {
      const config = readConfig(env);
      expect(config.ai.provider).not.toBe('anthropic');
      expect(config.backup.enabled).toBe(false);
      expect(createBackupProvider(config)).toBeNull();
    }
  });

  it('prepares Claude as a backup only when switched on and given a key', () => {
    const on = gemini({ GEMINI_API_KEY: 'g', ANTHROPIC_API_KEY: 'a', AI_BACKUP_ENABLED: 'true' });
    expect(on.backup).toMatchObject({ enabled: true, provider: 'anthropic', model: 'claude-opus-5-5' });
    expect(createBackupProvider(on)?.id).toBe('anthropic');
    const keyless = gemini({ GEMINI_API_KEY: 'g', AI_BACKUP_ENABLED: 'true' });
    expect(keyless.backup.missing).toEqual(['ANTHROPIC_API_KEY']);
    expect(createBackupProvider(keyless)).toBeNull();
  });

  it('lets Claude be chosen as the primary provider on purpose', () => {
    const config = readConfig({ AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'a', ANTHROPIC_MODEL: 'claude-haiku-5-5' });
    expect(config.ai).toMatchObject({ provider: 'anthropic', model: 'claude-haiku-5-5' });
  });

  it('still accepts the older AI_PROVIDER name, and the new name wins', () => {
    expect(readConfig({ AI_PROVIDER: 'mock' }).ai.provider).toBe('mock');
    expect(readConfig({ AI_PROVIDER: 'mock', AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: 'g' }).ai.provider).toBe('gemini');
  });

  it('rejects an unknown provider instead of picking another', () => {
    const config = readConfig({ AI_PRIMARY_PROVIDER: 'palm', GEMINI_API_KEY: 'g' });
    expect(config.ai.provider).toBeNull();
    expect(config.ai.missing[0]).toContain('palm');
  });

  it('gives each provider, model and key its own identity without exposing the key', () => {
    const identity = (env: Record<string, string>) => gemini(env).ai.identity;
    const one = identity({ GEMINI_API_KEY: 'secret-one' });
    expect(one).not.toContain('secret');
    expect(identity({ GEMINI_API_KEY: 'secret-two' })).not.toBe(one);
    expect(identity({ GEMINI_API_KEY: 'secret-one', GEMINI_MODEL: 'gemini-3.6-flash' })).not.toBe(one);
  });

  it('reads optional call caps', () => {
    expect(readConfig({}).callCaps).toEqual({ perDay: 0, perMinute: 0 });
    expect(readConfig({ AI_DAILY_CALL_LIMIT: '200', AI_CALLS_PER_MINUTE: '8' }).callCaps).toEqual({ perDay: 200, perMinute: 8 });
  });
});
