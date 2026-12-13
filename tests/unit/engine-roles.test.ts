/** How the teaching engine works with the other responsibilities: drawing, language and turn taking. */
import { describe, expect, it } from 'vitest';
import type { AIProvider, AIRequest } from '@/lib/ai/types';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { Slots } from '@/lib/server/slots';
import { teach, type EngineDeps } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

const price = { inputPerMTok: 1, outputPerMTok: 1, sttPerMinute: 0, ttsPerMChar: 0, known: true };
const GOOD = '{"title":"Ice"}\n{"say":"Ice is frozen water.","actions":[{"do":"show","id":"i","visual":{"kind":"water_cycle"}}]}\n';

function fake(reply: string | ((prompt: string) => string), delay = 0) {
  const prompts: string[] = [];
  let running = 0;
  const seen = { prompts, most: 0 };
  const provider: AIProvider = {
    id: 'mock', model: 'fake',
    async *stream({ prompt }: AIRequest) {
      prompts.push(prompt);
      seen.most = Math.max(seen.most, ++running);
      try {
        await new Promise((r) => setTimeout(r, delay));
        yield { type: 'text', text: typeof reply === 'string' ? reply : reply(prompt) } as const;
        yield { type: 'usage', inputTokens: 10, outputTokens: 10 } as const;
      } finally { running--; }
    },
  };
  return { provider, seen };
}

function world(provider: AIProvider, env: Record<string, string> = {}, extra: Partial<EngineDeps> = {}) {
  const config = readConfig({ NODE_ENV: 'test', LIMIT_DAILY_USD: '100', ...env });
  const ledger = new UsageLedger(new MemoryLedgerStorage(), config.limits, price);
  const deps: EngineDeps = { config, provider, ledger, replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k', sleep: async () => undefined, ...extra };
  return { deps, ledger };
}

async function ask(deps: EngineDeps, message: string, extra: Partial<TeachRequestInput> = {}) {
  const request = TeachRequestSchema.parse({ grade: 'c3', mode: 'lesson', message, studentRef: 'student-00000001', sessionRef: 'session-00000001', ...extra });
  const events: TeachEvent[] = [];
  for await (const event of teach(request, deps)) events.push(event);
  return events;
}
const steps = (events: TeachEvent[]) => events.flatMap((e) => (e.type === 'step' ? [e.step] : []));

describe('language of the answer', () => {
  it('asks for the learner’s chosen language', async () => {
    const ai = fake(GOOD);
    await ask(world(ai.provider).deps, 'Why does ice melt?', { language: 'ta' });
    expect(ai.seen.prompts[0]).toContain('Reply only in Tamil');
  });

  it('does not reuse an answer given in another language', async () => {
    const ai = fake(GOOD);
    const { deps } = world(ai.provider);
    await ask(deps, 'Why does ice melt?', { language: 'ta' });
    await ask(deps, 'Why does ice melt?', { language: 'te' });
    expect(ai.seen.prompts).toHaveLength(2);
  });

  it('rejects a language that is not offered', () => {
    expect(TeachRequestSchema.safeParse({ grade: 'c3', mode: 'lesson', message: 'x', language: 'fr', studentRef: 'student-00000001', sessionRef: 'session-00000001' }).success).toBe(false);
  });
});

describe('drawing instructions', () => {
  const broken = '{"title":"Ice"}\n{"say":"Ice melts when warm.","actions":[{"do":"show","id":"i","visual":{"kind":"objects","object":"vapour","count":1}}]}\n';

  it('keeps an explanation whose drawing is invalid, draws it locally and says so', async () => {
    const ai = fake(broken);
    const events = await ask(world(ai.provider).deps, 'Why does ice melt?');
    expect(steps(events)).toEqual([expect.objectContaining({ say: 'Ice melts when warm.', actions: [expect.objectContaining({ visual: expect.objectContaining({ kind: 'icon_row' }) }), expect.objectContaining({ visual: expect.objectContaining({ kind: 'note' }) })] })]);
    expect(events.some((e) => e.type === 'notice')).toBe(true);
    expect(ai.seen.prompts).toHaveLength(1);
  });

  it('can leave all drawing to the local planner, telling the model not to send any', async () => {
    const ai = fake(GOOD);
    const events = await ask(world(ai.provider, { ANIMATION_PLANNER: 'local' }).deps, 'Why does ice melt?');
    expect(ai.seen.prompts[0]).toContain('Leave "actions" empty');
    expect(steps(events)[0].actions[0]).toMatchObject({ visual: { kind: 'note' } });
  });
});

describe('many children at once', () => {
  it('runs only the allowed number of AI calls, and ten children each get their own answer', async () => {
    const ai = fake((prompt) => `{"title":"A"}\n{"say":"Answer for ${/marker-\d+/.exec(prompt)![0]}.","actions":[]}\n`, 10);
    const { deps, ledger } = world(ai.provider, {}, { slots: new Slots(3, 5_000) });
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) =>
      ask(deps, `Why is marker-${i} interesting?`, { studentRef: `student-${String(i).padStart(8, '0')}`, sessionRef: `session-${String(i).padStart(8, '0')}` })));
    expect(ai.seen.most).toBe(3);
    results.forEach((events, i) => expect(steps(events)[0].say).toBe(`Answer for marker-${i}.`));
    const report = await ledger.report();
    expect(report.usage).toMatchObject({ aiRequests: 10, inputTokens: 100, outputTokens: 100, errors: 0 });
    expect(Object.values(report.usage.byStudent)).toEqual(Array(10).fill(1));
  });

  it('asks a child to wait when no turn comes free, without calling or counting', async () => {
    const ai = fake(GOOD, 40);
    const { deps, ledger } = world(ai.provider, {}, { slots: new Slots(1, 1) });
    const [, second] = await Promise.all([ask(deps, 'Why does ice melt?'), ask(deps, 'Why is the sky blue?')]);
    expect(second.find((e) => e.type === 'error')).toMatchObject({ code: 'rate_limited', retryable: true });
    expect(ai.seen.prompts).toHaveLength(1);
    expect((await ledger.report()).usage.aiRequests).toBe(1);
  });

  it('frees its turn after a failure', async () => {
    const slots = new Slots(1, 1);
    const broken: AIProvider = { id: 'mock', model: 'x', async *stream() { throw new Error('boom'); } };
    await ask(world(broken, {}, { slots }).deps, 'Why does ice melt?');
    expect(await slots.acquire()).not.toBeNull();
  });
});
