import { describe, expect, it } from 'vitest';
import { estimate, PRICES, SCENARIOS } from '../../scripts/cost-model.mjs';
import { readConfig } from '@/lib/server/config';

const one = { students: 10, days: 30, scenario: { aiCalls: 10, inputTokens: 1000, outputTokens: 1000, sttMinutes: 2, ttsChars: 10_000, speakingShare: 0.5 }, usdInr: 100 };

describe('cost estimate', () => {
  it('adds up each service from its published unit price', () => {
    const e = estimate(one);
    // 100 calls a day of 1,000 tokens in and 1,000 out: $0.20 + $1.00 on Sonnet.
    expect(e.teaching['claude-sonnet-5-5'].perDay).toBeCloseTo(1.2, 6);
    expect(e.teaching['claude-haiku-5-5'].perDay).toBeCloseTo(0.06, 6);
    expect(e.teaching['sarvam-105b'].perDay).toBeCloseTo(0.035, 6);
    expect(e.stt.azure.perDay).toBeCloseTo(20 / 60, 6);
    expect(e.stt.sarvam.perDay).toBeCloseTo(0.098, 6);
    expect(e.tts.azure.perDay).toBeCloseTo(1.5, 6);
    expect(e.tts['sarvam bulbul:v3'].perDay).toBeCloseTo(3, 6);
    expect(e.tts['device voices'].perDay).toBe(0);
    expect(e.teaching['claude-sonnet-5-5'].perMonth).toBeCloseTo(36, 6);
  });

  it('reports the request volume and the peak when everyone is learning at once', () => {
    const { volume } = estimate(one);
    expect(volume).toMatchObject({ aiCallsPerDay: 100, sttMinutesPerDay: 20, ttsCharsPerDay: 100_000 });
    expect(volume.peakAiPerMinute).toBeCloseTo((10 * 10) / 30, 6);
    expect(volume.peakTtsPerMinute).toBeCloseTo(10 * 0.5 * 21.3, 6);
  });

  it('uses the same prices as the app', () => {
    for (const model of ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'] as const) {
      const { pricing } = readConfig({ AI_PRIMARY_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k', ANTHROPIC_MODEL: model, PRIVACY_APPROVED_PROVIDERS: 'anthropic', PAID_APPROVED_PROVIDERS: 'anthropic' });
      expect(PRICES.teaching[model]).toEqual({ currency: 'USD', input: pricing.inputPerMTok, output: pricing.outputPerMTok });
    }
    expect(Object.keys(SCENARIOS)).toEqual(['light', 'typical', 'heavy']);
  });
});

describe('the planned Gemini setup', () => {
  const approved = { GEMINI_API_KEY: 'k', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'test permission reference', PRIVACY_APPROVED_PROVIDERS: 'gemini', PAID_APPROVED_PROVIDERS: 'gemini' };

  it('uses the same prices as the app', () => {
    const lite = readConfig(approved).pricing;
    expect(PRICES.teaching['gemini-3.8-flash']).toEqual({ currency: 'USD', input: lite.inputPerMTok, output: lite.outputPerMTok });
    expect(PRICES.stt['gemini-3.5-transcribe'].perMinute).toBe(lite.sttPerMinute);
    expect(PRICES.tts['gemini-3.8-flash-lite-tts'].perMChar).toBe(lite.ttsPerMChar);
    expect(PRICES.tts['gemini-3.8-flash-tts'].perMChar).toBe(readConfig({ ...approved, GEMINI_TTS_MODEL: 'gemini-3.8-flash-tts' }).pricing.ttsPerMChar);
  });

  it('adds teaching, listening and speaking into one total for each setup', () => {
    const e = estimate(one);
    const [lite, flash, device] = e.setups.map((s) => s.perDay);
    expect(lite).toBeCloseTo(e.teaching['gemini-3.8-flash'].perDay + e.stt['gemini-3.5-transcribe'].perDay + e.tts['gemini-3.8-flash-lite-tts'].perDay, 6);
    expect(flash).toBeGreaterThan(lite);
    expect(device).toBeLessThan(lite);
  });
});
