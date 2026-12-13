import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Director } from '@/lib/classroom/director';
import type { Animator, Narrator, PlaybackHandle } from '@/lib/classroom/ports';
import { boardAt } from '@/lib/scene/reduce';
import { StepSchema, type StepInput } from '@/lib/scene/schema';
import type { TeachEvent, TeachRequestInput } from '@/lib/teaching/protocol';

/** A pausable fake that takes `ms` of (fake) time and records what happened to it. */
class Fake implements PlaybackHandle {
  static log: Fake[] = [];
  elapsed = 0; paused = false; cancelled = false; finished = false;
  private resolve!: () => void;
  readonly done = new Promise<void>((r) => { this.resolve = r; });
  private timer: ReturnType<typeof setInterval>;
  constructor(readonly label: string, readonly ms: number) {
    Fake.log.push(this);
    this.timer = setInterval(() => {
      if (this.paused) return;
      this.elapsed += 10;
      if (this.elapsed >= this.ms) { this.finished = true; clearInterval(this.timer); this.resolve(); }
    }, 10);
  }
  pause() { this.paused = true; }
  resume() { this.paused = false; }
  cancel() { this.cancelled = true; clearInterval(this.timer); }
  progress() { return Math.min(1, this.elapsed / this.ms); }
}

const animator: Animator = { play: (section, step) => new Fake(`anim:${section}:${step}`, 400) };
const narrator: Narrator = { speak: (text, options) => { options?.onStart?.(); return new Fake(`say:${text}`, 600); } };

const step = (say: string, extra: Partial<StepInput> = {}): StepInput => ({ say, actions: [{ do: 'show', id: say.replace(/\W/g, ''), visual: { kind: 'note', text: say } }], ...extra });
const reply = (title: string, steps: StepInput[]): TeachEvent[] => [
  { type: 'meta', source: 'ai', title },
  ...steps.map((s): TeachEvent => ({ type: 'step', step: StepSchema.parse(s) })),
  { type: 'done', timing: { totalMs: 1 } },
];

let requests: TeachRequestInput[] = [];
let aborted: string[] = [];
let script: Record<string, { events: TeachEvent[]; gap?: number; hang?: boolean; explode?: boolean }> = {};

async function* stream(request: TeachRequestInput, signal: AbortSignal): AsyncIterable<TeachEvent> {
  requests.push(request);
  const plan = script[request.message] ?? { events: reply(request.message, [step(`${request.message} one`), step(`${request.message} two`)]) };
  signal.addEventListener('abort', () => aborted.push(request.message));
  for (const event of plan.events) {
    await new Promise((r) => setTimeout(r, plan.gap ?? 20));
    if (signal.aborted) return;
    yield event;
  }
  if (plan.explode) throw new TypeError('network down');
  if (plan.hang) await new Promise((r) => signal.addEventListener('abort', r));
}

const metrics: { name: string; ms: number }[] = [];
const make = () => new Director({
  grade: 'c2', studentRef: 'student-aaaaaaa', sessionRef: 'session-aaaaaaa', animator, narrator, stream,
  clock: { now: () => Date.now(), setTimeout: (cb, ms) => setTimeout(cb, ms), clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
  stepGapMs: 50, silenceTimeoutMs: 5_000, onMetric: (m) => metrics.push(m),
});

const tick = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const run = async (director: Director, until: () => boolean, limit = 60_000) => {
  for (let t = 0; t < limit && !until(); t += 10) await tick(10);
  expect(until(), `phase=${director.getState().phase}`).toBe(true);
};
const lesson = () => [step('L one'), step('L two'), step('L three'), step('L four')];
const ids = (director: Director) => director.getState().tracks.flatMap((t) => boardAt(t.steps, t.cursor).map((e) => `${t.id}/${e.id}`));

beforeEach(() => {
  vi.useFakeTimers();
  Fake.log = []; requests = []; aborted = []; metrics.length = 0;
  script = { Lesson: { events: reply('Lesson', lesson()) } };
});
afterEach(() => vi.useRealTimers());

describe('teaching', () => {
  it('plays steps in order and finishes', async () => {
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'finished');
    expect(Fake.log.filter((f) => f.label.startsWith('anim')).map((f) => f.label)).toEqual(['anim:s1:0', 'anim:s1:1', 'anim:s1:2', 'anim:s1:3']);
    expect(d.getState().stack).toEqual([]);
    expect(metrics.map((m) => m.name)).toEqual(expect.arrayContaining(['first_response', 'first_step', 'first_audio', 'complete']));
  });

  it('shows the first step before the rest has arrived', async () => {
    script.Lesson = { events: reply('Lesson', lesson()), gap: 3_000 };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'teaching');
    expect(d.getState().tracks[0].steps).toHaveLength(1);
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks[0].steps).toHaveLength(4);
  });
});

describe('interruption', () => {
  const midStep = async (d: Director, index: number) => {
    await run(d, () => d.getState().tracks[0]?.cursor === index && d.getState().phase === 'teaching');
    await tick(200);
  };

  it('freezes animation and speech immediately and keeps their position', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 1);
    const live = Fake.log.filter((f) => !f.finished && !f.cancelled);
    d.interrupt();
    expect(d.getState().phase).toBe('paused');
    expect(live.length).toBe(2);
    expect(live.every((f) => f.paused)).toBe(true);
    const positions = live.map((f) => f.elapsed);
    await tick(10_000);
    expect(live.map((f) => f.elapsed)).toEqual(positions);
    expect(d.getState().tracks[0].savedAt?.stepIndex).toBe(1);
    expect(d.getState().tracks[0].savedAt!.animation).toBeGreaterThan(0.3);
  });

  it('answers a doubt on a new section and resumes the same animation where it stopped', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 1);
    const frozen = Fake.log.filter((f) => !f.finished && !f.cancelled);
    const before = ids(d);
    const stoppedAt = frozen[0].elapsed;
    d.ask('Why');
    expect(d.getState().stack).toEqual(['s1', 's2']);
    await run(d, () => d.getState().phase === 'returning');
    // The lesson's own playback is still frozen while the doubt is explained.
    expect(frozen[0].elapsed).toBe(stoppedAt);
    expect(frozen.every((f) => !f.cancelled)).toBe(true);
    await run(d, () => d.getState().phase === 'teaching' && d.getState().stack.length === 1);
    expect(frozen.every((f) => !f.paused)).toBe(true);
    await run(d, () => d.getState().phase === 'finished');
    // The original content is intact, nothing duplicated, and step 1 was not restarted.
    expect(ids(d).slice(0, before.length)).toEqual(before);
    expect(new Set(ids(d)).size).toBe(ids(d).length);
    expect(Fake.log.filter((f) => f.label === 'anim:s1:1')).toHaveLength(1);
    expect(d.getState().tracks.map((t) => [t.kind, t.finished])).toEqual([['lesson', true], ['doubt', true]]);
  });

  it('sends the interrupted lesson as context', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 2);
    d.ask('Why');
    await tick(1);
    expect(requests[1]).toMatchObject({ mode: 'doubt', lesson: { title: 'Lesson', currentNarration: 'L three', recentNarration: ['L one', 'L two'] } });
    expect(requests[1].lesson!.board).toContain('Lthree');
    expect(requests[1].lesson!.board).not.toContain('Lfour');
  });

  it('survives three separate interruptions of one lesson', async () => {
    const d = make();
    d.startLesson('Lesson');
    for (const [index, question] of ['Doubt A', 'Doubt B', 'Doubt C'].entries()) {
      await midStep(d, index + 1);
      d.ask(question);
      await run(d, () => d.getState().stack.length === 1 && d.getState().phase === 'teaching');
    }
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks).toHaveLength(4);
    expect(d.getState().interruptions).toBe(3);
    expect(Fake.log.filter((f) => f.label.startsWith('anim:s1:')).map((f) => f.label)).toEqual(['anim:s1:0', 'anim:s1:1', 'anim:s1:2', 'anim:s1:3']);
    expect(new Set(ids(d)).size).toBe(ids(d).length);
    expect(requests[3].history!.map((h) => h.question)).toEqual(['Doubt A', 'Doubt B']);
  });

  it('stacks a doubt inside a doubt and unwinds in order', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 1);
    d.ask('Doubt one');
    await run(d, () => d.active()?.cursor === 0 && d.getState().phase === 'teaching');
    await tick(100);
    d.ask('Doubt two');
    expect(d.getState().stack).toEqual(['s1', 's2', 's3']);
    await run(d, () => d.getState().stack.length === 2);
    expect(d.active()!.id).toBe('s2');
    expect(d.getState().caption).toContain('earlier question');
    await run(d, () => d.getState().stack.length === 1);
    expect(d.getState().caption).toContain('back to our lesson');
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks.every((t) => t.finished && t.cursor === t.steps.length - 1)).toBe(true);
  });

  it('can be interrupted while saying "back to our lesson"', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 1);
    d.ask('Doubt A');
    await run(d, () => d.getState().phase === 'returning');
    d.ask('Doubt B');
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks.map((t) => t.finished)).toEqual([true, true, true]);
    expect(Fake.log.filter((f) => f.label === 'anim:s1:1')).toHaveLength(1);
  });

  it('does not replay a finished step when interrupted while waiting for the next one', async () => {
    script.Lesson = { events: reply('Lesson', lesson()), gap: 3_000 };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 0 && d.getState().phase === 'preparing');
    d.interrupt();
    await tick(10_000);
    expect(d.getState().phase).toBe('paused');
    d.resume();
    await run(d, () => d.getState().phase === 'finished');
    expect(Fake.log.filter((f) => f.label === 'anim:s1:0')).toHaveLength(1);
  });

  it('pause and resume without a question continues the same playback', async () => {
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 0);
    d.interrupt();
    await tick(1_000);
    d.resume();
    await run(d, () => d.getState().phase === 'finished');
    expect(Fake.log.filter((f) => f.label === 'anim:s1:0')).toHaveLength(1);
    expect(metrics.some((m) => m.name === 'interrupt_pause')).toBe(true);
    expect(metrics.some((m) => m.name === 'resume')).toBe(true);
  });

  it('replaces a question that has not produced anything yet', async () => {
    script.Slow = { events: [], hang: true };
    const d = make();
    d.startLesson('Lesson');
    await midStep(d, 1);
    d.ask('Slow');
    await tick(100);
    d.ask('Better question');
    expect(aborted).toContain('Slow');
    expect(d.getState().tracks.map((t) => t.request)).toEqual(['Lesson', 'Better question']);
    await run(d, () => d.getState().phase === 'finished');
  });
});

describe('a doubt must never lose the child’s place', () => {
  it('keeps a lesson that has not arrived yet, and teaches it after the doubt', async () => {
    script.Lesson = { events: reply('Lesson', lesson()), gap: 400 };
    const d = make();
    d.startLesson('Lesson');
    await tick(50);
    d.ask('Why');
    expect(d.getState().tracks.map((t) => t.request)).toEqual(['Lesson', 'Why']);
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks[0].cursor).toBe(3);
    expect(aborted).toEqual([]);
  });

  it('does not go back to a failed answer after the next question is answered', async () => {
    script.Half = { events: [...reply('Half', [step('half one')]).slice(0, 2), { type: 'error', code: 'ai_unavailable', message: 'down', retryable: true }] };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 1);
    d.ask('Half');
    await run(d, () => d.getState().phase === 'error');
    d.ask('Again');
    expect(d.getState().stack).toEqual(['s1', 's3']);
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks[0].cursor).toBe(3);
    // What did arrive stays on the board.
    expect(d.getState().tracks.map((t) => t.request)).toEqual(['Lesson', 'Half', 'Again']);
  });
});

describe('repeated questions', () => {
  it('ignores the same question while its answer is still coming', async () => {
    script.Slow = { events: [], hang: true };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 1);
    d.ask('Slow');
    await tick(50);
    d.ask('  slow ');
    d.ask('Slow');
    expect(requests.map((r) => r.message)).toEqual(['Lesson', 'Slow']);
    expect(d.getState().tracks).toHaveLength(2);
  });

  it('ignores a lesson request that is already being prepared', async () => {
    script.Lesson = { events: [], hang: true };
    const d = make();
    d.startLesson('Lesson');
    await tick(50);
    d.startLesson('Lesson');
    expect(requests).toHaveLength(1);
  });
});

describe('check questions', () => {
  const withCheck = () => reply('Lesson', [step('Q', { check: { question: 'What is 1 + 1?', choices: ['1', '2'], answerIndex: 1, hint: 'Count' } }), step('After')]);

  it('waits for an answer, encourages a retry, then continues (the plain hint, when teaching again is switched off)', async () => {
    script.Lesson = { events: withCheck() };
    const results: boolean[] = [];
    const d = new Director({ grade: 'c2', studentRef: 'student-aaaaaaa', sessionRef: 'session-aaaaaaa', animator, narrator, stream, stepGapMs: 10, reteachWrongAnswers: false, onCheck: (r) => results.push(r.correct) });
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'checking');
    await tick(20_000);
    expect(d.getState().phase).toBe('checking');
    d.answerCheck(0);
    expect(d.getState().caption).toMatch(/^Good try/);
    expect(d.getState().phase).toBe('checking');
    d.answerCheck(1);
    await run(d, () => d.getState().phase === 'finished');
    expect(results).toEqual([false]);
  });

  it('still asks the question when the step is skipped', async () => {
    script.Lesson = { events: withCheck() };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'teaching');
    d.skipStep();
    expect(d.getState().phase).toBe('checking');
    d.skipCheck();
    await run(d, () => d.getState().phase === 'finished');
  });

  it('returns to an unanswered question after a doubt', async () => {
    script.Lesson = { events: withCheck() };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'checking');
    d.ask('Why');
    await run(d, () => d.getState().stack.length === 1 && d.getState().phase === 'checking');
    d.skipCheck();
    await run(d, () => d.getState().phase === 'finished');
  });
});

describe('failures', () => {
  it('can go back to the lesson one step before the doubt', async () => {
    script.Lesson = { events: reply('Lesson', lesson()) };
    script.Why = { events: reply('Why', lesson()) };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 2);
    d.ask('Why');
    await run(d, () => d.getState().stack.length === 2 && d.getState().phase === 'teaching');
    d.leaveDoubt({ stepBack: true });
    expect(d.getState().tracks[0].cursor).toBe(1);
    await run(d, () => d.getState().phase === 'teaching');
    expect(d.getState().tracks[0].cursor).toBe(1);
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks[0].cursor).toBe(3);
  });

  it('keeps the lesson when a doubt fails, and lets the child go back', async () => {
    script.Broken = { events: [{ type: 'error', code: 'ai_unavailable', message: 'down', retryable: true }] };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 1);
    d.ask('Broken');
    await run(d, () => d.getState().phase === 'error');
    expect(d.getState().tracks[0].steps).toHaveLength(4);
    d.leaveDoubt();
    await run(d, () => d.getState().phase === 'finished');
    expect(d.getState().tracks).toHaveLength(1);
  });

  it('retries after a network failure', async () => {
    script.Lesson = { events: [], explode: true };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'error');
    expect(d.active()!.error?.code).toBe('network');
    script.Lesson = { events: reply('Lesson', lesson()) };
    d.retry();
    await run(d, () => d.getState().phase === 'finished');
  });

  it('plays what arrived before a dropped connection, then reports it', async () => {
    script.Lesson = { events: reply('Lesson', lesson()).slice(0, 3) };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'error');
    expect(d.getState().tracks[0].cursor).toBe(1);
  });

  it('times out a silent response', async () => {
    script.Lesson = { events: [], hang: true };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'error');
    expect(d.active()!.error?.code).toBe('ai_timeout');
  });
});

describe('saving and restoring', () => {
  it('restores a suspended lesson paused and finishes it', async () => {
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 2);
    d.ask('Why');
    await run(d, () => d.active()?.cursor === 0 && d.active()?.stream === 'complete');
    const saved = JSON.parse(JSON.stringify(d.snapshot()));
    d.dispose();
    const other = make();
    other.restore(saved);
    expect(other.getState().phase).toBe('paused');
    expect(other.getState().stack).toEqual(['s1', 's2']);
    other.resume();
    await run(other, () => other.getState().phase === 'finished');
    expect(other.getState().tracks[0].cursor).toBe(3);
    other.ask('Another');
    expect(other.getState().tracks.at(-1)!.id).toBe('s3');
  });
});

describe('saving an unfinished answer', () => {
  it('marks it for retry instead of pretending it is complete', async () => {
    script.Lesson = { events: reply('Lesson', lesson()), gap: 3_000 };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.cursor === 0);
    const saved = d.snapshot();
    d.dispose();
    const other = make();
    other.restore(saved);
    other.resume();
    await run(other, () => other.getState().phase === 'error');
    expect(other.active()!.error?.retryable).toBe(true);
  });
});

describe('independent students', () => {
  it('two directors share nothing', async () => {
    const a = make();
    const b = new Director({ grade: 'c5', studentRef: 'student-bbbbbbb', sessionRef: 'session-bbbbbbb', animator, narrator, stream });
    a.startLesson('Lesson');
    b.startLesson('Other lesson');
    await run(a, () => a.getState().tracks[0]?.cursor === 1);
    a.ask('A only');
    await run(a, () => a.getState().phase === 'finished');
    await run(b, () => b.getState().phase === 'finished');
    expect(b.getState().tracks.map((t) => t.request)).toEqual(['Other lesson']);
    expect(requests.filter((r) => r.studentRef === 'student-bbbbbbb').every((r) => r.history!.length === 0 && !r.lesson)).toBe(true);
  });
});

describe('a lesson that broke off part way', () => {
  const broken = () => [...reply('Lesson', lesson()).slice(0, 3), { type: 'error', code: 'ai_unavailable', message: 'down', retryable: true } as TeachEvent];

  it('is still returned to when the child asks a doubt before reaching the break', async () => {
    script.Lesson = { events: broken() };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().tracks[0]?.stream === 'failed');
    expect(d.getState().phase).toBe('teaching');
    d.ask('Why');
    expect(d.getState().stack).toEqual(['s1', 's2']);
    await run(d, () => d.getState().phase === 'error');
    expect(d.getState().stack).toEqual(['s1']);
    expect(d.getState().tracks[0].cursor).toBe(1);
  });

  it('keeps its place under a doubt asked while its error is showing', async () => {
    script.Lesson = { events: broken() };
    const d = make();
    d.startLesson('Lesson');
    await run(d, () => d.getState().phase === 'error');
    d.ask('Why');
    expect(d.getState().stack).toEqual(['s1', 's2']);
    await run(d, () => d.getState().phase === 'error');
    script.Lesson = { events: reply('Lesson', lesson()) };
    d.retry();
    await run(d, () => d.getState().phase === 'finished');
  });
});
