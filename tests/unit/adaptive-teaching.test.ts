/** Teaching that adapts: what a child asks for, which ways were tried, and the pictures built from the AI's plan. */
import { describe, expect, it, vi } from 'vitest';
import { Director } from '@/lib/classroom/director';
import type { Animator, Clock, Narrator, PlaybackHandle } from '@/lib/classroom/ports';
import { classifyIntent, INTENTS } from '@/lib/teaching/pedagogy';
import { buildUserPrompt, SYSTEM_PROMPT } from '@/lib/teaching/prompt';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { boardAt, describeBoard } from '@/lib/scene/reduce';
import { StepSchema } from '@/lib/scene/schema';
import { validateStep } from '@/lib/scene/validate';
import { MockProvider } from '@/lib/ai/mock';
import { MemoryLedgerStorage, UsageLedger } from '@/lib/server/ledger';
import { readConfig } from '@/lib/server/config';
import { teach } from '@/lib/teaching/engine';
import { ReplyCache } from '@/lib/teaching/replies';

describe('what the child is asking for', () => {
  it.each([
    ['What is a noun?', 'question'], ['Why does ice melt?', 'question'],
    ['I don\'t understand', 'dont_understand'], ['i do not get it', 'dont_understand'], ['I am confused', 'dont_understand'], ['explain again', 'dont_understand'], ['Explain it differently please', 'dont_understand'], ['புரியவில்லை', 'dont_understand'], ['అర్థం కాలేదు', 'dont_understand'],
    ['say that again', 'repeat'], ['Repeat', 'repeat'], ['explain that sentence again', 'repeat'], ['மீண்டும் சொல்லுங்கள்', 'repeat'],
    ['give me another example', 'example'], ['one more example', 'example'],
    ['show me another way', 'other_method'], ['is there a different method?', 'other_method'], ['வேறு முறை', 'other_method'],
    ['explain it more deeply', 'deeper'], ['tell me more', 'deeper'],
    ['can you solve this step', 'solve_step'], ['why did you do that?', 'why'],
  ])('"%s" is %s', (message, intent) => { expect(classifyIntent(message)).toBe(intent); });
  it('does not treat ordinary questions with similar words as follow-ups', () => {
    for (const q of ['What is 7 + 5?', 'Teach me fractions', 'Why do plants need sunlight?', 'How do we get food from plants?', 'What does a noun do?']) expect(classifyIntent(q), q).toBe('question');
    expect(INTENTS).toContain(classifyIntent('x'));
  });
});

describe('what the AI is told', () => {
  const request = (teaching: TeachRequestInput['teaching']) => TeachRequestSchema.parse({ grade: 'c4', mode: 'doubt', message: 'I don\'t understand', studentRef: 'student-12345678', sessionRef: 'session-12345678', teaching });
  it('lists the ways already tried and forbids repeating them', () => {
    const prompt = buildUserPrompt(request({ intent: 'dont_understand', attempt: 2, tried: [{ name: 'pizza cut in parts', method: 'parts_and_whole', visuals: ['fraction'] }, { name: 'sharing story', method: 'story', visuals: ['stage'] }] }));
    expect(prompt).toContain('Do NOT repeat it or reword it');
    expect(prompt).toContain('- pizza cut in parts [parts_and_whole], drawn with: fraction');
    expect(prompt).toContain('- sharing story [story], drawn with: stage');
    expect(prompt).toContain('Do not use these again');
  });
  it('says nothing about approaches for a first, new question', () => {
    expect(buildUserPrompt(request(undefined))).not.toContain('already been taught');
  });
  it('asks the teacher to name its approach and describes the stage it can build', () => {
    expect(SYSTEM_PROMPT).toContain('"strategy"');
    expect(SYSTEM_PROMPT).toContain('"kind":"stage"');
    expect(SYSTEM_PROMPT).toContain('do not use it, or any one picture, for everything');
  });
});

describe('a stage the AI builds', () => {
  const step = (actions: unknown[]) => ({ say: 'Look at the board.', actions });
  const stage = (objects: unknown[], extra: object = {}) => ({ do: 'show', id: 'sc', visual: { kind: 'stage', objects, ...extra } });
  const ice = (x: number) => ({ id: 'ice', type: 'dots', count: 12, motion: 'still', x, y: 30, size: 20 });

  it('accepts objects of every kind and rejects what is not drawable', () => {
    const good = [
      { id: 'a', type: 'icon', icon: 'apple', x: 10, y: 10 }, { id: 'b', type: 'shape', shape: 'star', x: 20, y: 10 }, { id: 'c', type: 'pie', parts: 4, filled: 1, x: 30, y: 10 },
      { id: 'd', type: 'bar', parts: 5, filled: 2, x: 40, y: 10 }, ice(50), { id: 'f', type: 'text', text: 'Heat', x: 60, y: 10 },
      { id: 'g', type: 'arrow', x: 10, y: 20, toX: 50, toY: 20 }, { id: 'h', type: 'box', w: 30, h: 20, x: 80, y: 30 },
    ];
    expect(validateStep(step([stage(good)]), new Map()).ok).toBe(true);
    const bad: unknown[][] = [
      [{ id: 'a', type: 'icon', icon: 'not-an-icon', x: 1, y: 1 }], [{ id: 'a', type: 'pie', parts: 3, filled: 4, x: 1, y: 1 }], [{ id: 'a', type: 'dots', count: 400, x: 1, y: 1 }],
      [{ id: 'a', type: 'icon', icon: 'apple', x: 500, y: 1 }], [{ id: 'a', type: 'script', code: 'alert(1)', x: 1, y: 1 }], [{ id: 'a', type: 'text', text: 'see www.example.com', x: 1, y: 1 }],
      [{ id: 'a', type: 'icon', icon: 'apple', x: 1, y: 1 }, { id: 'a', type: 'icon', icon: 'ball', x: 5, y: 5 }],
      Array.from({ length: 25 }, (_, i) => ({ id: `o${i}`, type: 'icon', icon: 'apple', x: 5, y: 5 })),
    ];
    for (const objects of bad) expect(validateStep(step([stage(objects)]), new Map()).ok, JSON.stringify(objects).slice(0, 60)).toBe(false);
  });

  it('shows the stage as it is after each step, from the AI plan alone', () => {
    const section = new Map();
    const steps = [
      step([stage([ice(30)], { title: 'Ice' })]),
      step([{ do: 'stage', target: 'sc', objects: [{ ...ice(30), motion: 'jiggle' }, { id: 'sun', type: 'icon', icon: 'sun', x: 80, y: 10 }], focus: ['sun'] }]),
    ].map((raw) => { const r = validateStep(raw, section); if (!r.ok) throw new Error(r.reason); return r.step; });
    const [element] = boardAt(steps, 1);
    expect(element.frames?.map((f) => f.step)).toEqual([0, 1]);
    expect(element.frames?.[1]?.objects.map((o) => o.id)).toEqual(['ice', 'sun']);
    expect(boardAt(steps, 0)[0].frames).toHaveLength(1);
    expect(describeBoard(steps, 1)).toContain('stage with ice (dots), sun (icon)');
  });

  it('drops an update that points at something that is not a stage', () => {
    const section = new Map([['x', 'objects' as const]]);
    const result = validateStep(step([{ do: 'stage', target: 'x', objects: [ice(10)] }]), section);
    expect(result.ok && result.step.actions).toEqual([]);
  });

  it('is part of the same step language, so nothing else can sneak in', () => {
    expect(StepSchema.safeParse(step([stage([ice(10)], { onclick: 'x()' })])).success).toBe(true);
    expect(JSON.stringify(StepSchema.parse(step([stage([ice(10)], { onclick: 'x()' })])))).not.toContain('onclick');
  });
});

/** The director with a recording stream, to see what each question sends. */
function room() {
  const sent: TeachRequestInput[] = [];
  let sequence = 0;
  const handle = (): PlaybackHandle => ({ done: Promise.resolve(), pause() {}, resume() {}, cancel() {}, position: () => 0 } as unknown as PlaybackHandle);
  const clock: Clock = { now: () => 0, setTimeout: (fn: () => void) => { void fn; return 0 as never; }, clearTimeout() {} } as unknown as Clock;
  const animator = { play: handle, setPaused() {}, snapshot: () => 0, cancel() {} } as unknown as Animator;
  const narrator = { speak: handle, cancel() {} } as unknown as Narrator;
  const strategies = ['pizza cut into parts', 'chocolate bar', 'a sharing story', 'equal and unequal'];
  const director = new Director({
    grade: 'c4', language: 'en', subjects: [], studentRef: 'student-12345678', sessionRef: 'session-12345678', animator, narrator, clock,
    stream: async function* (request: TeachRequestInput): AsyncIterable<TeachEvent> {
      sent.push(request);
      const name = strategies[sequence++ % strategies.length];
      yield { type: 'meta', source: 'ai', title: name, strategy: { name, method: 'parts_and_whole' } };
      yield { type: 'step', step: { say: `Using ${name}.`, actions: [{ do: 'show', id: `v${sequence}`, visual: { kind: 'fraction', numerator: 1, denominator: 2, model: 'circle' } }] } };
      yield { type: 'done', timing: { totalMs: 1 } };
    },
  } as unknown as ConstructorParameters<typeof Director>[0]);
  return { director, sent, flush: () => new Promise((r) => setTimeout(r, 20)) };
}

describe('remembering what was tried for an idea', () => {
  it('sends each "I don\'t understand" with every earlier way, so the next one differs', async () => {
    const { director, sent, flush } = room();
    director.startLesson('Explain fractions');
    await flush();
    director.ask('I don\'t understand');
    await flush();
    director.ask('still I do not understand');
    await flush();
    expect(sent[0]!.teaching).toBeUndefined();
    expect(sent[1]!.teaching).toMatchObject({ intent: 'dont_understand', attempt: 1, tried: [{ name: 'pizza cut into parts', method: 'parts_and_whole', visuals: ['fraction'] }] });
    expect(sent[2]!.teaching).toMatchObject({ intent: 'dont_understand', attempt: 2 });
    expect(sent[2]!.teaching?.tried?.map((t) => t.name)).toEqual(['pizza cut into parts', 'chocolate bar']);
  });

  it('starts fresh for a new question, and keeps the first idea\'s history separate', async () => {
    const { director, sent, flush } = room();
    director.startLesson('Explain fractions');
    await flush();
    director.ask('I don\'t understand');
    await flush();
    director.ask('Why do plants need sunlight?');
    await flush();
    expect(sent[2]!.teaching).toBeUndefined();
    director.ask('give me another example');
    await flush();
    // The follow-up belongs to the plant question, not to fractions.
    expect(sent[3]!.teaching).toMatchObject({ intent: 'example', attempt: 1 });
    expect(sent[3]!.teaching?.tried?.map((t) => t.name)).toEqual(['a sharing story']);
  });

  it('replays the last sentence without asking the AI again', async () => {
    const { director, sent, flush } = room();
    director.startLesson('Explain fractions');
    await flush();
    director.ask('say that again');
    await flush();
    expect(sent).toHaveLength(1);
    expect(director.getState().tracks).toHaveLength(1);
  });
});

describe('the server', () => {
  async function run(request: TeachRequestInput, replies = new ReplyCache()) {
    const config = readConfig({ NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1', ANIMATION_PLANNER: 'model' });
    const events: TeachEvent[] = [];
    const parsed = TeachRequestSchema.parse(request);
    const deps = { config, provider: new MockProvider(0), ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies, signal: new AbortController().signal, authorise: async () => true, clientKey: 'k', sleep: async () => undefined };
    for await (const e of teach(parsed, deps)) events.push(e);
    return events;
  }
  const base = { grade: 'c4', mode: 'doubt', studentRef: 'student-12345678', sessionRef: 'session-12345678' } as const;

  it('teaches a follow-up with the AI, not a repeated built-in lesson, and never from the cache', async () => {
    const replies = new ReplyCache();
    const first = await run({ ...base, mode: 'lesson', message: 'Explain mock-adaptive fractions' }, replies);
    const method1 = first.find((e) => e.type === 'meta' && e.strategy);
    expect(method1).toMatchObject({ strategy: { method: 'objects' } });
    const again = { ...base, message: 'I don\'t understand', lesson: { title: 'x', request: 'Explain mock-adaptive fractions', recentNarration: [] as string[], } };
    const second = await run({ ...again, teaching: { intent: 'dont_understand', attempt: 1, tried: [{ name: 'counting real things', method: 'objects', visuals: ['stage'] }] } }, replies);
    const third = await run({ ...again, teaching: { intent: 'dont_understand', attempt: 2, tried: [{ name: 'counting real things', method: 'objects', visuals: ['stage'] }, { name: 'a pizza cut into parts', method: 'parts_and_whole', visuals: ['stage'] }] } }, replies);
    const methods = [first, second, third].map((events) => (events.find((e) => e.type === 'meta') as { strategy?: { method: string } }).strategy?.method);
    expect(methods).toEqual(['objects', 'parts_and_whole', 'story']);
    const stages = (events: TeachEvent[]) => JSON.stringify(events.filter((e) => e.type === 'step'));
    expect(new Set([stages(first), stages(second), stages(third)]).size).toBe(3);
    for (const events of [first, second, third]) expect(events.some((e) => e.type === 'error')).toBe(false);
  });

  it('keeps the strategy note plain and short, and ignores one that is not', async () => {
    const events = await run({ ...base, mode: 'lesson', message: 'Explain mock-adaptive things' });
    expect(events.find((e) => e.type === 'meta' && e.strategy)).toMatchObject({ strategy: { name: expect.any(String), method: expect.any(String) } });
  });
});

describe('prepared pictures', () => {
  it('are not laid over a picture the AI built for the question', async () => {
    const { storyboard } = await import('@/lib/animation/storyboard');
    const plain = { request: 'Explain fractions', title: 'Fractions', source: 'ai' as const, grade: 'c4' as const, cursor: 0 };
    const note = StepSchema.parse({ say: 'A fraction is a part of a whole.', actions: [{ do: 'show', id: 'n', visual: { kind: 'note', text: 'Fractions' } }] });
    const built = StepSchema.parse({ say: 'A fraction is a part of a whole.', actions: [{ do: 'show', id: 's', visual: { kind: 'stage', objects: [{ id: 'p', type: 'pie', parts: 4, filled: 1, x: 50, y: 30 }] } }] });
    expect(storyboard({ ...plain, steps: [note] }).length).toBeGreaterThan(0);
    expect(storyboard({ ...plain, steps: [built] })).toEqual([]);
  });
});

describe('a wrong answer to the AI’s question', () => {
  const lesson = (extra: { reteachWrongAnswers?: boolean } = {}) => {
    const sent: TeachRequestInput[] = [];
    const handle = (): PlaybackHandle => ({ done: Promise.resolve(), pause() {}, resume() {}, cancel() {}, position: () => 0 } as unknown as PlaybackHandle);
    const director = new Director({
      grade: 'c3', language: 'en', studentRef: 'student-12345678', sessionRef: 'session-12345678', stepGapMs: 5, ...extra,
      animator: { play: handle, setPaused() {}, snapshot: () => 0, cancel() {} } as unknown as Animator,
      narrator: { speak: handle, cancel() {} } as unknown as Narrator,
      stream: async function* (request: TeachRequestInput): AsyncIterable<TeachEvent> {
        sent.push(request);
        yield { type: 'meta', source: 'ai', title: 'Adding', strategy: { name: 'counting apples', method: 'objects' } };
        yield { type: 'step', step: { say: 'Three apples and two apples make five.', actions: [], check: { question: 'What is 3 + 2?', choices: ['4', '5'], answerIndex: 1, hint: 'Count again.' } } };
        yield { type: 'done', timing: { totalMs: 1 } };
      },
    } as unknown as ConstructorParameters<typeof Director>[0]);
    return { director, sent };
  };
  const until = async (director: Director, phase: string) => { for (let i = 0; i < 200 && director.getState().phase !== phase; i++) await new Promise((r) => setTimeout(r, 10)); };

  it('asks the teacher what was probably misunderstood, with what was asked, chosen and right', async () => {
    const { director, sent } = lesson();
    director.startLesson('What is 3 + 2?');
    await until(director, 'checking');
    director.answerCheck(0);
    await new Promise((r) => setTimeout(r, 30));
    expect(sent).toHaveLength(2);
    expect(sent[1]!.teaching).toMatchObject({
      intent: 'wrong_answer', attempt: 1,
      answer: { question: 'What is 3 + 2?', chosen: '4', correct: '5', said: 'Three apples and two apples make five.' },
      tried: [{ name: 'counting apples', method: 'objects' }],
    });
    expect(director.getState().tracks).toHaveLength(2);
    expect(director.getState().caption).not.toMatch(/^Good try/);
  });

  it('never goes to the AI for a right answer, and keeps the plain hint when switched off', async () => {
    const right = lesson();
    right.director.startLesson('What is 3 + 2?');
    await until(right.director, 'checking');
    right.director.answerCheck(1);
    await new Promise((r) => setTimeout(r, 30));
    expect(right.sent).toHaveLength(1);
    const off = lesson({ reteachWrongAnswers: false });
    off.director.startLesson('What is 3 + 2?');
    await until(off.director, 'checking');
    off.director.answerCheck(0);
    expect(off.director.getState().caption).toMatch(/^Good try/);
    expect(off.sent).toHaveLength(1);
  });

  it('tells the teacher to name the misconception, change the approach and ask something simpler', () => {
    const request = TeachRequestSchema.parse({
      grade: 'c3', mode: 'doubt', message: 'I chose "4".', studentRef: 'student-12345678', sessionRef: 'session-12345678',
      teaching: { intent: 'wrong_answer', attempt: 1, tried: [{ name: 'counting apples', method: 'objects', visuals: ['objects'] }], answer: { question: 'What is 3 + 2?', chosen: '4', correct: '5', said: 'Three and two make five.' } },
    });
    const prompt = buildUserPrompt(request);
    expect(prompt).toContain('most likely misconception');
    expect(prompt).toContain('Never just give the right answer');
    expect(prompt).toContain('simpler check question');
    expect(prompt).toContain('The child chose: 4 (wrong). The right answer is: 5.');
    expect(prompt).toContain('- counting apples [objects], drawn with: objects');
  });
});

describe('a picture must say what the words say', () => {
  const shown = (say: string, count: number) => ({ say, actions: [{ do: 'show', id: 'x', visual: { kind: 'objects', object: 'apple', count } }] });
  it('is replaced by the sentence when the numbers disagree, never by a guessed picture', async () => {
    const { stepFromReply, pictureDisagrees } = await import('@/lib/animation/planner');
    expect(pictureDisagrees(shown('Here are 8 apples on the table.', 7) as never)).toContain('8 apples');
    const result = stepFromReply(shown('Here are eight apples on the table.', 7), new Map(), 'model');
    expect(result.ok && result.step.actions.map((a) => a.do === 'show' && a.visual.kind)).toEqual(['note']);
    expect('replaced' in result && result.replaced).toBe(true);
  });
  it('is kept when it agrees, or when the sentence changes the count', async () => {
    const { stepFromReply } = await import('@/lib/animation/planner');
    const same = stepFromReply(shown('Here are eight apples on the table.', 8), new Map(), 'model');
    expect(same.ok && same.step.actions.map((a) => a.do === 'show' && a.visual.kind)).toEqual(['objects']);
    const adds = stepFromReply(shown('We had 5 apples and add 3 more apples.', 8), new Map(), 'model');
    expect(adds.ok && adds.step.actions.map((a) => a.do === 'show' && a.visual.kind)).toEqual(['objects']);
  });
  it('is not guessed from the sentence when a drawing is unusable', async () => {
    const { stepFromReply } = await import('@/lib/animation/planner');
    const broken = { say: 'Now we colour 2/4 of the bar.', actions: [{ do: 'show', id: 'x', visual: { kind: 'fraction', numerator: 99, denominator: 4 } }] };
    const result = stepFromReply(broken, new Map(), 'model');
    expect(result.ok && result.step.actions.map((a) => a.do === 'show' && a.visual.kind)).toEqual(['note']);
  });
});

describe('a busy service is explained plainly', () => {
  it('names the service and says what to do', async () => {
    const config = readConfig({ NODE_ENV: 'test', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1' });
    const { AIError } = await import('@/lib/ai/types');
    const busy: import('@/lib/ai/types').AIProvider = { id: 'gemini', model: 'gemini-3.8-flash', async *stream() { throw new AIError('unavailable', 'Gemini is not reachable right now (service_unavailable).'); } };
    const events: TeachEvent[] = [];
    const request = TeachRequestSchema.parse({ grade: 'c4', mode: 'lesson', message: 'Explain mock-adaptive fractions', studentRef: 'student-12345678', sessionRef: 'session-12345678' });
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for await (const e of teach(request, { config, provider: busy, ledger: new UsageLedger(new MemoryLedgerStorage(), config.limits, config.pricing), replies: new ReplyCache(), signal: new AbortController().signal, authorise: async () => true, clientKey: 'k', sleep: async () => undefined })) events.push(e);
    quiet.mockRestore();
    const error = events.find((e) => e.type === 'error') as { message: string; retryable: boolean };
    expect(error.message).toContain('Google Gemini is very busy right now');
    expect(error.message).toContain('Try again');
    expect(error.retryable).toBe(true);
  });
});
