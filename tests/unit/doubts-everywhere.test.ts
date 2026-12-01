/**
 * A doubt can be asked at every step of every built-in lesson: the question the
 * browser builds is one the server accepts, and the lesson is carried on from
 * the same step afterwards.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Director } from '@/lib/classroom/director';
import { timerHandle, systemClock } from '@/lib/classroom/ports';
import { StepSchema, type StepInput } from '@/lib/scene/schema';
import { CLASS_IDS } from '@/lib/grades';
import { understand } from '@/lib/teaching/intent';
import { TeachRequestSchema, type TeachEvent, type TeachRequestInput } from '@/lib/teaching/protocol';

const LESSONS = ['Teach me A, B, C', 'Teach me the whole alphabet', 'Teach me numbers from 1 to 20', 'Teach me shapes', 'Teach me fractions', 'Teach me addition', 'Teach me subtraction', 'Teach me multiplication', 'Teach me division', 'Table of 7', 'What is 478 + 256?', 'What is 12 ÷ 4?', 'What is 3/4?', 'Difference between a square and a rectangle'];
const DOUBT = 'Why? '.repeat(100).slice(0, 500);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('a doubt at any step of any built-in lesson', () => {
  it.each(LESSONS)('%s', async (message) => {
    const found = CLASS_IDS.map((grade) => ({ grade, intent: understand({ message, grade, mode: 'lesson' }) })).find((f) => f.intent.kind === 'builtin')!;
    expect(found, message).toBeDefined();
    const steps = found.intent.kind === 'builtin' ? (found.intent.lesson.steps as StepInput[]).map((s) => StepSchema.parse(s)) : [];
    for (let at = 0; at < steps.length; at++) {
      const asked: TeachRequestInput[] = [];
      const director = new Director({
        grade: found.grade, subjects: ['maths', 'english', 'literacy', 'evs'], studentRef: 'student-aaaaaaa', sessionRef: 'session-aaaaaaa', stepGapMs: 1,
        animator: { play: () => timerHandle(systemClock, 10) }, narrator: { speak: () => timerHandle(systemClock, 10) },
        async *stream(request): AsyncIterable<TeachEvent> {
          asked.push(request);
          const list = request.mode === 'lesson' ? steps : [StepSchema.parse({ say: 'Here is why.', actions: [] })];
          yield { type: 'meta', source: 'builtin', title: request.message.slice(0, 90) };
          for (const step of list) yield { type: 'step', step };
          yield { type: 'done', timing: { totalMs: 1 } };
        },
      });
      const until = async (done: () => boolean) => {
        for (let i = 0; i < 20_000 && !done(); i++) {
          await vi.advanceTimersByTimeAsync(2);
          if (director.getState().phase === 'checking') director.skipCheck();
        }
        expect(done(), `${message} at step ${at}: ${director.getState().phase}`).toBe(true);
      };
      director.startLesson(message);
      await until(() => director.getState().tracks[0]?.cursor === at);
      director.ask(DOUBT);
      const request = asked.at(-1)!;
      const accepted = TeachRequestSchema.safeParse(request);
      expect(accepted.success, `step ${at}: ${accepted.error?.message}`).toBe(true);
      expect(request.lesson?.currentNarration).toBe(steps[at].say);
      await until(() => director.getState().phase === 'finished');
      expect(director.getState().tracks.map((t) => [t.kind, t.cursor])).toEqual([['lesson', steps.length - 1], ['doubt', 0]]);
      director.dispose();
    }
  });
});
