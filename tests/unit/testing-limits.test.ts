import { describe, expect, it } from 'vitest';
import { readConfig } from '@/lib/server/config';

describe('usage limits while the app is being tested', () => {
  it('gives each student three times the old allowance', () => {
    const { limits } = readConfig({ NODE_ENV: 'test' });
    expect(limits).toMatchObject({ perStudentDaily: 180, perSessionRequests: 120, dailySttMinutes: 180, dailyTtsChars: 600_000 });
  });

  it('opens the shared limits as far as the free plan allows', () => {
    const { limits } = readConfig({ NODE_ENV: 'test', GROQ_FREE_TIER_ONLY: 'true' });
    expect(limits).toMatchObject({ dailyRequests: 1_000, perMinute: 30, dailyUsd: 1, monthlyUsd: 15 });
  });
});
