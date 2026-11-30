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
