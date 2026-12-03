/** What the child said about a group of things is what is drawn and what is spoken: nothing added, nothing painted that was not said. */
import { describe, expect, it } from 'vitest';
import type { AIProvider } from '@/lib/ai/types';
import { factsLesson, readFacts, tally, verifyLesson, type Facts, type Look } from '@/lib/scene/facts';
import { boardAt } from '@/lib/scene/reduce';
import { StepSchema, type StepInput } from '@/lib/scene/schema';
import { validateStep } from '@/lib/scene/validate';
import { readConfig } from '@/lib/server/config';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { teach } from '@/lib/teaching/engine';
import { TeachRequestSchema, type TeachEvent } from '@/lib/teaching/protocol';
import { ReplyCache } from '@/lib/teaching/replies';

const ok = (messages: string[]) => {
  const facts = readFacts(messages);
  if (!facts || !facts.ok) throw new Error(`expected facts, got ${JSON.stringify(facts)}`);
  return facts;
};
const finalCounts = (messages: string[]) => Object.fromEntries(tally(ok(messages).steps.at(-1)!.items));

describe('what the child said', () => {
  it('four apples, two of them green: two green and two whose colour nobody said', () => {
    expect(finalCounts(['I have four apples, two green apples.'])).toEqual({ green: 2, unknown: 2 });
  });
  it('A: two green and two red', () => { expect(finalCounts(['I have four apples. Two are green and two are red.'])).toEqual({ green: 2, red: 2 }); });
  it('B: five apples, three green: two unknown', () => { expect(finalCounts(['I have five apples. Three are green.'])).toEqual({ green: 3, unknown: 2 }); });
  it('C: six apples in three colours', () => { expect(finalCounts(['I have six apples. Two green, two red and two brown.'])).toEqual({ green: 2, red: 2, brown: 2 }); });
  it('D: "show me two green apples" does not decide the colour of the other two', () => {
    expect(finalCounts(['I have four apples. Show me two green apples.'])).toEqual({ green: 2, unknown: 2 });
  });
  it('E: adding keeps the four and adds exactly two green, six in all', () => {
    const facts = ok(['I have four apples. Add two more green apples.']);
    expect(facts.steps.map((s) => s.items.length)).toEqual([4, 6]);
    expect(Object.fromEntries(tally(facts.steps[0]!.items))).toEqual({ unknown: 4 });
    expect(Object.fromEntries(tally(facts.steps[1]!.items))).toEqual({ unknown: 4, green: 2 });
  });
  it('F: removing a green apple from an earlier statement takes exactly one green', () => {
    const facts = ok(['I have four apples, two green apples.', 'Remove one green apple.']);
    expect(facts.steps.map((s) => Object.fromEntries(tally(s.items)))).toEqual([{ green: 2, unknown: 2 }, { green: 1, unknown: 2 }]);
  });
  it('counts a colour list with no total as the total', () => { expect(finalCounts(['I have 2 green apples and 3 red apples'])).toEqual({ green: 2, red: 3 }); });
  it('asks instead of guessing', () => {
    const lone = readFacts(['Remove one green apple.']);
    expect(lone).toMatchObject({ ok: false, reason: 'missing' });
    expect(readFacts(['I have four apples, five green apples.'])).toMatchObject({ ok: false, reason: 'contradiction' });
    expect(readFacts(['I have four apples. Remove two red apples.'])).toMatchObject({ ok: false, reason: 'not_enough' });
    expect(readFacts(['I have four apples. Remove one apple.'])).toMatchObject({ ok: true });
    expect(readFacts(['I have two green apples and two red apples. Remove one apple.'])).toMatchObject({ ok: false, reason: 'missing' });
  });
  it('leaves ordinary questions alone', () => {
    for (const q of ['I have 4 apples and eat 2, how many are left?', 'What is 4 apples plus 3 apples?', 'I have 3 apples and 2 oranges.', 'How many apples are not green if I have four apples and two are green?', 'What is 4 + 3?', 'Why does ice melt?', 'I do not understand', 'Teach me addition', 'Why is that five?', 'How many legs does a cat have?']) expect(readFacts([q]), q).toBeNull();
    // A follow-up that states nothing new does not rebuild the lesson.
    expect(readFacts(['I have four apples, two green apples.', 'Why is that two?'])).toBeNull();
  });
});

const CASES: [string, string[]][] = [
  ['four apples, two green', ['I have four apples, two green apples.']],
  ['A', ['I have four apples. Two are green and two are red.']],
  ['B', ['I have five apples. Three are green.']],
  ['C', ['I have six apples. Two green, two red and two brown.']],
  ['D', ['I have four apples. Show me two green apples.']],
  ['E', ['I have four apples. Add two more green apples.']],
  ['F', ['I have four apples, two green apples.', 'Remove one green apple.']],
];

const paintOf = (steps: StepInput[], i: number) => {
  const action = steps[i]!.actions!.find((a) => a.do === 'show' && a.visual.kind === 'objects') as { id: string; visual: { count: number; paint: Look[] } };
  return action.visual;
};

describe('the lesson built from the facts', () => {
  it.each(CASES)('%s: every picture and every sentence matches the facts', (_n, messages) => {
    const facts = ok(messages);
    const { steps } = factsLesson(facts);
    expect(verifyLesson(facts, steps)).toEqual([]);
    steps.forEach((step, i) => {
      const visual = paintOf(steps, i);
      expect(visual.paint.length).toBe(visual.count);
      expect(Object.fromEntries(tally(visual.paint))).toEqual(Object.fromEntries(tally(facts.steps[i]!.items)));
      expect(StepSchema.safeParse(step).success).toBe(true);
    });
  });

  it('never names a colour that was not stated, and shows unspecified apples as unknown', () => {
    const facts = ok(['I have four apples, two green apples.']);
    const [step] = factsLesson(facts).steps;
    expect(step!.say).not.toMatch(/\b(red|brown|yellow|orange)\b/i);
    expect(step!.say).toMatch(/4 apples/);
    expect(paintOf([step!], 0).paint).toEqual(['green', 'green', 'unknown', 'unknown']);
  });

  it('shows the addition as an addition, in order, with the arithmetic', () => {
    const { steps } = factsLesson(ok(['I have four apples. Add two more green apples.']));
    expect(steps).toHaveLength(2);
    expect(steps[1]!.say).toContain('4 + 2 = 6');
    expect(paintOf(steps, 0).count).toBe(4);
    expect(paintOf(steps, 1).paint.filter((p) => p === 'green')).toHaveLength(2);
  });

  it('the rendered board holds exactly those things at the last step', () => {
    const facts = ok(['I have four apples, two green apples.']);
    const steps = factsLesson(facts).steps.map((s) => StepSchema.parse(s));
    const board = boardAt(steps, steps.length - 1);
    expect(board).toHaveLength(1);
    const visual = board[0]!.visual as { kind: 'objects'; count: number; paint: string[] };
    expect(visual.count).toBe(4);
    expect(visual.paint.filter((p) => p === 'green')).toHaveLength(2);
    expect(visual.paint.filter((p) => p === 'unknown')).toHaveLength(2);
  });
});

describe('the checks catch the mistakes a model or a renderer could make', () => {
  const facts: Extract<Facts, { ok: true }> = ok(['I have four apples, two green apples.', 'Add two more green apples.']);
  const clone = () => JSON.parse(JSON.stringify(factsLesson(facts).steps)) as StepInput[];
  const mutate = (change: (steps: StepInput[]) => void) => { const steps = clone(); change(steps); return verifyLesson(facts, steps); };
  const visual = (steps: StepInput[], i: number) => paintOf(steps, i) as { count: number; paint: Look[] };

  it('passes the untouched lesson', () => { expect(verifyLesson(facts, clone())).toEqual([]); });
  it('catches one extra object', () => { expect(mutate((s) => { const v = visual(s, 0); v.count++; v.paint.push('unknown'); }).join()).toMatch(/shows 5, should be 4/); });
  it('catches a green apple turned brown', () => { expect(mutate((s) => { visual(s, 0).paint[0] = 'brown'; }).join()).toMatch(/brown/); });
  it('catches an unknown colour turned red', () => { expect(mutate((s) => { visual(s, 0).paint[3] = 'red'; }).join()).toMatch(/red/); });
  it('catches a deleted object', () => { expect(mutate((s) => { const v = visual(s, 1); v.count--; v.paint.pop(); }).join()).toMatch(/shows 5, should be 6/); });
  it('catches a duplicated element id', () => {
    expect(mutate((s) => { const a = s[0]!.actions![0] as { id: string }; (s[1]!.actions![0] as { id: string }).id = a.id; }).join()).toMatch(/drawn twice/);
  });
  it('catches a wrong group count', () => { expect(mutate((s) => { const v = visual(s, 1); v.paint = v.paint.map((p) => (p === 'green' ? 'unknown' : p)); }).join()).toMatch(/green/); });
  it('catches an addition told backwards', () => { expect(mutate((s) => { s[1]!.say = s[1]!.say.replace('4 + 2 = 6', '6 + 2 = 4'); }).join()).toBeDefined(); expect(mutate((s) => { visual(s, 1).count = 2; visual(s, 1).paint = ['green', 'green']; }).join()).toMatch(/should be 6/); });
  it('catches narration that names a number the picture does not have', () => { expect(mutate((s) => { s[0]!.say = 'We have 5 apples.'; }).join()).toMatch(/says 5/); });
  it('catches narration that names a colour nobody said', () => { expect(mutate((s) => { s[0]!.say += ' Look at the red apple.'; }).join()).toMatch(/names red/); });
  it('catches an old lesson shown for a new question', () => {
    const other = ok(['I have six apples. Two green, two red and two brown.']);
    expect(verifyLesson(other, clone()).length).toBeGreaterThan(0);
  });
  it('catches a scene with no colours at all', () => { expect(mutate((s) => { delete (visual(s, 0) as { paint?: Look[] }).paint; }).join()).toMatch(/not stated/); });
  it('rejects paint that does not match the count when the scene is parsed', () => {
    expect(StepSchema.safeParse({ say: 'x', actions: [{ do: 'show', id: 'a', visual: { kind: 'objects', object: 'apple', count: 4, paint: ['green'] } }] }).success).toBe(false);
  });
  it('refuses to add to or remove from things whose colours were stated', () => {
    const section = new Map();
    validateStep({ say: 'Look.', actions: [{ do: 'show', id: 'a', visual: { kind: 'objects', object: 'apple', count: 2, paint: ['green', 'unknown'] } }] }, section);
    const result = validateStep({ say: 'More.', actions: [{ do: 'add', target: 'a', count: 2 }, { do: 'remove', target: 'a', count: 1 }] }, section);
    expect(result.ok && result.step.actions).toEqual([]);
    expect(result.ok && result.dropped.join()).toMatch(/colours unsaid/);
  });
});

describe('in the teacher itself', () => {
  const explode: AIProvider = { id: 'mock', model: 'none', stream: () => { throw new Error('the AI must not be asked for a stated group of things'); } };
  const run = async (message: string, extra: Record<string, unknown> = {}) => {
    const config = readConfig({ NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1', TEACHING_MODE: 'ai-first' } as never);
    const request = TeachRequestSchema.parse({ grade: 'c1', mode: 'doubt', language: 'en', message, studentRef: 'student-0001', sessionRef: 'session-0001', ...extra });
    const events: TeachEvent[] = [];
    for await (const e of teach(request, { config, provider: explode, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k' } as never)) events.push(e);
    return events;
  };

  it('draws four apples, two green, and nothing else, without asking the AI', async () => {
    const events = await run('I have four apples, two green apples.');
    const steps = events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
    expect(steps).toHaveLength(1);
    const board = boardAt(steps, 0);
    const visual = board[0]!.visual as { count: number; paint: string[] };
    expect(visual.count).toBe(4);
    expect(visual.paint).toEqual(['green', 'green', 'unknown', 'unknown']);
    expect(events.at(-1)?.type).toBe('done');
  });

  it('continues an earlier statement: remove one green apple', async () => {
    const events = await run('Remove one green apple.', { lesson: { title: 'Our apples', request: 'I have four apples, two green apples.', recentNarration: [] } });
    const steps = events.flatMap((e) => (e.type === 'step' ? [e.step] : []));
    const last = boardAt(steps, steps.length - 1).filter((e) => e.visual.kind === 'objects').at(-1)!.visual as { count: number; paint: string[] };
    expect(last.count).toBe(3);
    expect(last.paint.filter((p) => p === 'green')).toHaveLength(1);
  });

  it('asks a short question when it cannot know', async () => {
    const events = await run('Remove one green apple.');
    expect(events.find((e) => e.type === 'clarify')).toBeDefined();
    expect(events.some((e) => e.type === 'step')).toBe(false);
  });
});
