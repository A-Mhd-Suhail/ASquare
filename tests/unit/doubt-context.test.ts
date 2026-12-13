/** A doubt is often half a question. These check that the teacher is sent everything needed to finish it. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clip, describeScene, spokenSentence } from '@/lib/classroom/context';
import { Director } from '@/lib/classroom/director';
import type { PlaybackHandle } from '@/lib/classroom/ports';
import { doubtPrompt } from '@/lib/handwriting/doubt';
import { StepSchema, type StepInput } from '@/lib/scene/schema';
import { buildUserPrompt } from '@/lib/teaching/prompt';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';
import { readDoubt } from '@/lib/teaching/reading';

const fraction: StepInput = { say: 'This roti is cut into four equal parts. Three parts are shaded.', actions: [{ do: 'show', id: 'f1', visual: { kind: 'fraction', numerator: 3, denominator: 4 } }] };
const sum: StepInput = { say: 'Now we take away three from eight.', actions: [{ do: 'show', id: 'e1', visual: { kind: 'equation', expression: '8 - 3 = 5' } }] };

describe('reading a half question', () => {
  const board = [{ where: 'the board', text: 'fraction 3/4 (circle cut in 4 equal parts, 3 shaded)' }, { where: 'your current step', text: 'The denominator tells how many parts.' }];
  it.each([
    ['why 4', /asking WHY[\s\S]*"4" is in: the board/],
    ['naalu epdi vanthuchu', /HOW IT WAS GOT[\s\S]*"4" is in: the board/],
    ['denomintor what', /asking WHAT[\s\S]*probably "denominator"/],
    ['bottom one why', /bottom number \(denominator\)/],
    ['why for', /probably the number 4 misheard/],
    ['idhu puriyala', /did not understand[\s\S]*most likely means this/],
  ])('"%s"', (message, expected) => { expect(readDoubt(message, board, 'this').join('\n')).toMatch(expected); });

  it('points "that one how" at what was being shown, not at the number 1', () => {
    const notes = readDoubt('that one how', [{ where: 'the board', text: '1 + 1' }], 'f1 on the board').join('\n');
    expect(notes).toContain('most likely means f1 on the board');
    expect(notes).not.toContain('Their "1"');
  });
  it('finds the minus sign', () => {
    expect(readDoubt('minus why', [{ where: 'the board', text: '8 - 3 = 5' }]).join('\n')).toMatch(/minus \(take away\) step, seen in: the board/);
  });
});

describe('what is on screen, in few words', () => {
  it('gives the values drawn, marks what was just drawn and drops whole old lines first', () => {
    const steps = [StepSchema.parse(fraction), StepSchema.parse(sum)];
    expect(describeScene(steps, 0)).toBe('f1: fraction 3/4 (circle cut in 4 equal parts, 3 shaded) <- just drawn');
    expect(describeScene(steps, 1)).toContain('e1: 8 - 3 = 5 <- just drawn');
    expect(describeScene(steps, 1, 50)).toBe('e1: 8 - 3 = 5 <- just drawn');
    expect(describeScene(steps, -1)).toBe('');
  });
  it('picks the sentence being spoken and clips at a sentence end', () => {
    expect(spokenSentence(fraction.say, 0.6)).toBe('Three parts are shaded.');
    expect(spokenSentence(sum.say, 0.6)).toBeUndefined();
    expect(clip('One two three. Four five six seven.', 24)).toBe('One two three.');
  });
});

const handle = (ms: number): PlaybackHandle => {
  let resolve!: () => void;
  const done = new Promise<void>((r) => { resolve = r; });
  let elapsed = 0;
  let paused = false;
  const timer = setInterval(() => { if (!paused && (elapsed += 10) >= ms) { clearInterval(timer); resolve(); } }, 10);
  return { done, pause: () => { paused = true; }, resume: () => { paused = false; }, cancel: () => clearInterval(timer), progress: () => Math.min(1, elapsed / ms) };
};

describe('the director sends the moment the doubt was raised', () => {
  let requests: TeachRequestInput[];
  let script: Record<string, TeachEvent[]>;
  const reply = (steps: StepInput[]): TeachEvent[] => [{ type: 'meta', source: 'ai', title: 'Fractions' }, ...steps.map((s): TeachEvent => ({ type: 'step', step: StepSchema.parse(s) })), { type: 'done', timing: { totalMs: 1 } }];
  const make = () => new Director({
    grade: 'c4', studentRef: 'student-aaaaaaa', sessionRef: 'session-aaaaaaa', stepGapMs: 20,
    animator: { play: () => handle(100) }, narrator: { speak: () => handle(1_000) },
    stream: async function* (request) {
      requests.push(request);
      for (const event of script[request.message] ?? reply([{ say: `About ${request.message}.` }])) {
        await new Promise((r) => setTimeout(r, 10));
        yield event;
      }
    },
    clock: { now: () => Date.now(), setTimeout: (cb, ms) => setTimeout(cb, ms), clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>) },
  });
  const until = async (done: () => boolean) => { for (let i = 0; i < 2_000 && !done(); i++) await vi.advanceTimersByTimeAsync(10); expect(done()).toBe(true); };

  beforeEach(() => { vi.useFakeTimers(); requests = []; script = { Teach: reply([fraction, sum]) }; });
  afterEach(() => vi.useRealTimers());

  it('sends the step, the sentence being spoken and the topic, and keeps them for a doubt about the answer', async () => {
    const d = make();
    d.startLesson('Teach', 'topic-1');
    await until(() => d.getState().phase === 'teaching');
    await vi.advanceTimersByTimeAsync(700);
    d.ask('why 4');
    expect(requests[1]).toMatchObject({ topicId: 'topic-1', lesson: { sentence: 'Three parts are shaded.', step: { number: 1, of: 2 }, when: 'speaking' } });
    expect(requests[1].lesson!.board).toContain('fraction 3/4');
    await until(() => d.getState().tracks[1]?.cursor === 0);
    d.ask('that one how');
    expect(requests[2]).toMatchObject({ topicId: 'topic-1', lesson: { currentNarration: 'About why 4.', main: { title: 'Fractions', saying: fraction.say } } });
    expect(TeachRequestSchema.safeParse(requests[2]).success).toBe(true);
  });

  it('asks about the lesson’s last step once everything has finished, not about the earlier doubt', async () => {
    const d = make();
    d.startLesson('Teach');
    await until(() => d.getState().phase === 'teaching');
    d.ask('why 4');
    await until(() => d.getState().phase === 'finished');
    d.ask('minus why');
    expect(requests[2].lesson).toMatchObject({ currentNarration: sum.say, when: 'finished' });
  });

  it('keeps the first half of a question that was still being answered', async () => {
    const d = make();
    d.startLesson('Teach');
    await until(() => d.getState().phase === 'teaching');
    d.ask('why');
    d.ask('the 4');
    expect(requests[2].before).toEqual({ question: 'why' });
    expect(requests[2].lesson!.currentNarration).toBe(fraction.say);
  });

  it('remembers the question when the child replies to a clarify in their own words', async () => {
    script.why = [{ type: 'clarify', question: 'Which number?', options: ['Why 3?', 'Why 4?'] }, { type: 'done', timing: { totalMs: 1 } }];
    const d = make();
    d.startLesson('Teach');
    await until(() => d.getState().phase === 'teaching');
    d.ask('why');
    await until(() => d.getState().phase === 'clarifying');
    d.answerClarification('the last one');
    expect(requests[2]).toMatchObject({ message: 'the last one', before: { question: 'why', clarify: 'Which number?' }, lesson: { currentNarration: fraction.say } });
  });
});

describe('the prompt', () => {
  it('carries the brief and asks for the full question to be worked out silently', () => {
    const prompt = buildUserPrompt(TeachRequestSchema.parse({
      grade: 'c4', mode: 'doubt', message: 'why 4', studentRef: 'student-0001', sessionRef: 'session-0001',
      lesson: { title: 'Fractions', request: 'Teach me fractions', currentNarration: fraction.say, sentence: 'Three parts are shaded.', step: { number: 2, of: 5 }, board: 'f1: fraction 3/4 <- just drawn', check: { question: 'How many parts?', choices: ['3', '4'] } },
    }));
    for (const part of ['Step 2 of 5', 'The sentence being spoken', 'do not give the answer away', '<app_reading>', 'silently restate', 'first sentence']) expect(prompt).toContain(part);
  });
  it('gives a written-work doubt its earlier answers and the reading', () => {
    const prompt = doubtPrompt({ grade: 'c3', language: 'en', studentRef: 'abcdefgh', sessionRef: 'abcdefgh', question: 'why 1', history: [{ question: 'how', answer: 'Carry 1 ten.' }], mistake: { recognizedText: '48 + 25 = 63', category: 'carry_borrow', explanation: '48 + 25 comes to 73.', correctMethod: '8 + 5 = 13, write 3, carry 1.', concept: 'Carrying' } });
    expect(prompt).toContain('You answered: Carry 1 ten.');
    expect(prompt).toContain('Their "1" is in:');
  });
});
