import { describe, expect, it } from 'vitest';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { Slots } from '@/lib/server/slots';

const price = { inputPerMTok: 1, outputPerMTok: 1, sttPerMinute: 0.01, ttsPerMChar: 10, known: true };
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('calls running at the same time', () => {
  it('lets only the allowed number run, and the rest take turns in order', async () => {
    const slots = new Slots(2, 1000);
    const order: number[] = [];
    let running = 0;
    let most = 0;
    await Promise.all(Array.from({ length: 10 }, async (_, i) => {
      const release = await slots.acquire();
      if (!release) throw new Error('expected a turn');
      order.push(i);
      most = Math.max(most, ++running);
      await later(5);
      running--;
      release();
    }));
    expect(most).toBe(2);
    expect(order).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it('gives up after waiting too long, without losing the turn for others', async () => {
    const slots = new Slots(1, 20);
    const first = await slots.acquire();
    expect(await slots.acquire()).toBeNull();
    first!();
    expect(await slots.acquire()).not.toBeNull();
  });

  it('stops waiting when the child leaves', async () => {
    const slots = new Slots(1, 10_000);
    const first = await slots.acquire();
    const gone = new AbortController();
    const waiting = slots.acquire(gone.signal);
    gone.abort();
    expect(await waiting).toBeNull();
    first!();
    expect(await slots.acquire()).not.toBeNull();
  });

  it('ignores a turn handed back twice, and treats zero as no limit', async () => {
    const one = new Slots(1, 5);
    const release = (await one.acquire())!;
    release();
    release();
    await one.acquire();
    expect(await one.acquire()).toBeNull();
    const open = new Slots(0, 5);
    expect((await Promise.all([open.acquire(), open.acquire(), open.acquire()])).every(Boolean)).toBe(true);
  });
});

describe('voice limits', () => {
  const make = (limits: Record<string, number> = {}, now = () => new Date('2026-12-01T06:00:00Z')) =>
    new UsageLedger(new MemoryLedgerStorage(), { ...readConfig({}).limits, ...limits }, price, now);
  const stt = (studentRef: string) => ({ kind: 'stt' as const, studentRef, sessionRef: 'session', clientKey: 'ip', sttSeconds: 3 });

  it('limits how often one child can send a recording, without affecting others', async () => {
    const ledger = make({ perMinute: 2 });
    expect((await ledger.reserve(stt('a'))).ok).toBe(true);
    expect((await ledger.reserve(stt('a'))).ok).toBe(true);
    expect(await ledger.reserve(stt('a'))).toMatchObject({ ok: false, code: 'rate_limited' });
    expect((await ledger.reserve(stt('b'))).ok).toBe(true);
  });

  it('keeps voice recordings from using up a child’s allowance of typed questions', async () => {
    const ledger = make({ perMinute: 2 });
    await ledger.reserve(stt('a'));
    await ledger.reserve(stt('a'));
    expect((await ledger.reserve({ kind: 'ai', studentRef: 'a', sessionRef: 'session', clientKey: 'ip' })).ok).toBe(true);
  });

  it('keeps ten children recording at once within the daily minutes', async () => {
    const ledger = make({ dailySttMinutes: 0.25 });
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => ledger.reserve(stt(`child-${i}`))));
    expect(results.filter((r) => r.ok)).toHaveLength(5);
    expect((await ledger.report()).usage.sttSeconds).toBe(15);
  });

  it('pauses each service separately', async () => {
    const ledger = make();
    const until = new Date('2026-12-01T07:00:00Z');
    await ledger.setPause('ai-one', until, 'quota');
    await ledger.setPause('voice:stt:azure', until, 'rate_limit');
    expect(await ledger.pause('ai-one')).toMatchObject({ reason: 'quota' });
    expect(await ledger.pause('voice:stt:azure')).toMatchObject({ reason: 'rate_limit' });
    expect(await ledger.pause('voice:tts:azure')).toBeNull();
    expect((await ledger.report()).pause).toMatchObject({ reason: 'quota' });
    await ledger.clearPause();
    expect(await ledger.pause('voice:stt:azure')).toBeNull();
  });

  it('still honours a pause saved by the previous version', async () => {
    const storage = new MemoryLedgerStorage();
    storage.data = { days: {}, recent: [], limitOverrides: {}, pause: { identity: 'old', until: '2026-12-01T07:00:00Z', reason: 'quota' } };
    const ledger = new UsageLedger(storage, readConfig({}).limits, price, () => new Date('2026-12-01T06:00:00Z'));
    expect(await ledger.pause('old')).toMatchObject({ reason: 'quota' });
  });
});
