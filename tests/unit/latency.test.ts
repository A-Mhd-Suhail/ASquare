/** Response times and refusals the server records, for the grown-up to read. */
import { describe, expect, it } from 'vitest';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';

const limits = { dailyRequests: 1e6, perStudentDaily: 1e6, perSessionRequests: 1e6, perMinute: 1e6, dailyUsd: 1e6, monthlyUsd: 1e6, dailySttMinutes: 1e6, dailyTtsChars: 1e9 };
const price = { inputPerMTok: 1, outputPerMTok: 1, sttPerMinute: 0.005, ttsPerMChar: 31, known: true };
const make = () => new UsageLedger(new MemoryLedgerStorage(), limits, price);

async function call(ledger: UsageLedger, kind: 'ai' | 'stt' | 'tts', totalMs: number, firstTokenMs?: number, ok = true) {
  const verdict = await ledger.reserve({ kind, studentRef: 's', sessionRef: 'x', clientKey: 'k', sttSeconds: kind === 'stt' ? 6 : undefined, ttsChars: kind === 'tts' ? 100 : undefined });
  if (!verdict.ok) throw new Error(verdict.message);
  await ledger.settle(verdict.reservation, { totalMs, firstTokenMs, ok, inputTokens: 10, outputTokens: 20 });
}

describe('response times', () => {
  it('are summarised for each service from successful calls', async () => {
    const ledger = make();
    for (let i = 1; i <= 20; i++) await call(ledger, 'ai', i * 100, i * 10);
    await call(ledger, 'stt', 700);
    await call(ledger, 'tts', 99_999, undefined, false);
    const { latency } = await ledger.report();
    expect(latency.ai).toEqual({ count: 20, typical: 1000, slow: 1900, worst: 2000, firstTypical: 100, firstSlow: 190 });
    expect(latency.stt).toMatchObject({ count: 1, typical: 700, slow: 700 });
    expect(latency.tts).toBeNull();
  });

  it('are not crowded out by the many short speech requests', async () => {
    const ledger = make();
    await call(ledger, 'ai', 3000, 500);
    for (let i = 0; i < 260; i++) await call(ledger, 'tts', 400);
    expect((await ledger.report()).latency.ai?.count).toBe(1);
  });
});

describe('speech tokens and refusals', () => {
  it('counts speech tokens apart from the teacher’s', async () => {
    const ledger = make();
    await call(ledger, 'ai', 1);
    await call(ledger, 'stt', 1);
    await call(ledger, 'tts', 1);
    const { usage } = await ledger.report();
    expect([usage.inputTokens, usage.outputTokens, usage.voiceInputTokens, usage.voiceOutputTokens]).toEqual([10, 20, 20, 40]);
    expect(usage.costUsd).toBeCloseTo(30 / 1e6 + 0.0005 + 100 * 31 / 1e6, 8);
  });

  it('counts children turned away because every turn was taken', async () => {
    const ledger = make();
    await ledger.recordTurnedAway('tts');
    await ledger.recordTurnedAway('tts');
    await ledger.recordTurnedAway('ai');
    expect((await ledger.report()).usage.turnedAway).toEqual({ tts: 2, ai: 1 });
  });
});
