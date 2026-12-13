import { describe, expect, it } from 'vitest';
import { CURRICULUM } from '@/lib/curriculum';
import { CLASS_IDS, isUpperSchool } from '@/lib/grades';
import { checkStatement } from '@/lib/scene/math';
import { builtinMathsPaper } from '@/lib/tests/builtin';
import { subjectStatus, testDue } from '@/lib/tests/completion';
import { markLocally, scoreAttempt } from '@/lib/tests/marking';
import { rightAnswer, type Attempt, type Question } from '@/lib/tests/types';
import type { ProgressEntry } from '@/lib/storage/types';

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
}

describe('built-in maths papers', () => {
  it.each(CLASS_IDS.filter((g) => !isUpperSchool(g)))('%s: six different questions whose answers are right, in all three languages', (grade) => {
    for (const language of ['en', 'ta', 'te'] as const) {
      for (let seed = 1; seed <= 40; seed++) {
        const paper = builtinMathsPaper(grade, language, { random: seeded(seed), id: 'p' });
        expect(paper.questions).toHaveLength(6);
        for (const q of paper.questions) {
          expect(rightAnswer(q), q.prompt).not.toBe('');
          if (q.type === 'choice') expect(new Set(q.choices).size, `${q.prompt} ${q.choices}`).toBe(q.choices!.length);
          if (q.type === 'choice') expect(q.choices!.length).toBeGreaterThanOrEqual(3);
          // Every worked line that is a plain sum must be true.
          for (const part of q.explanation.split(', ')) expect(checkStatement(part.replace(/₹/g, '')), `${q.prompt}: ${part}`).not.toBe('false');
          const bare = /^([\d .+\-×÷/()]+)= \?$/.exec(q.prompt.replace(/₹/g, ''));
          if (bare) expect(checkStatement(`${bare[1]} = ${rightAnswer(q).replace(/₹/g, '')}`), q.prompt).toBe('true');
          expect(CURRICULUM[grade].subjects.find((s) => s.id === 'maths')!.chapters.flatMap((c) => c.topics).map((t) => t.id)).toContain(q.topicId);
        }
      }
    }
  });
  it('serves no primary sums to Class 6 and above', () => {
    for (const grade of CLASS_IDS.filter(isUpperSchool)) expect(builtinMathsPaper(grade, 'en', { id: 'p' }).questions).toEqual([]);
  });
  it('asks in the learner’s language', () => {
    const words = (language: 'ta' | 'te') => Array.from({ length: 20 }, (_, i) => builtinMathsPaper('c4', language, { random: seeded(i + 1), id: 'p' }).questions.map((q) => q.prompt).join(' ')).join(' ');
    expect(words('ta')).toMatch(/[஀-௿]/);
    expect(words('te')).toMatch(/[ఀ-౿]/);
    expect(words('ta')).not.toMatch(/rectangle|Which/);
  });
});

const written = (answer: string): Question => ({ id: 'q1', topic: 't', type: 'written', prompt: 'p', answer, explanation: 'e' });

describe('marking', () => {
  it('accepts the same number however it is written, and nothing else', () => {
    expect(markLocally(written('12'), ' 12 ')?.verdict).toBe('correct');
    expect(markLocally(written('12'), 'twelve')?.verdict).toBe('correct');
    expect(markLocally(written('3/4'), '6/8')?.verdict).toBe('correct');
    expect(markLocally(written('2.0'), '2')?.verdict).toBe('correct');
    expect(markLocally(written('12'), '13')?.verdict).toBe('wrong');
    expect(markLocally(written('12'), '7+5')).toBeNull();
  });
  it('leaves wording it cannot judge to a reader instead of calling it wrong', () => {
    expect(markLocally(written('The Sun gives light'), 'sun gives us light')).toBeNull();
    expect(markLocally(written('Leaf'), 'leaf.')?.verdict).toBe('correct');
  });
  it('marks choices exactly, and an empty answer as not answered', () => {
    const q: Question = { id: 'q', topic: 't', type: 'choice', prompt: 'p', choices: ['a', 'b', 'c'], answerIndex: 1, explanation: 'e' };
    expect(markLocally(q, 'b')?.verdict).toBe('correct');
    expect(markLocally(q, 'a')?.verdict).toBe('wrong');
    expect(markLocally(q, '')).toMatchObject({ verdict: 'wrong', feedback: 'No answer was given.' });
  });
  it('does not count what could not be marked', () => {
    const paper = builtinMathsPaper('c1', 'en', { random: seeded(3), id: 'p', count: 3 });
    const attempt = scoreAttempt(paper, [{ questionId: 'q1', given: 'x', verdict: 'correct' }, { questionId: 'q2', given: 'x', verdict: 'wrong' }, { questionId: 'q3', given: 'x', verdict: 'unmarked' }], { id: 'a', at: '2026-01-01' });
    expect(attempt).toMatchObject({ correct: 1, marked: 2, total: 3 });
  });
});

describe('when a subject test is offered', () => {
  const profile = { grade: 'c1' as const, subjects: ['maths' as const, 'evs' as const] };
  const topics = CURRICULUM.c1.subjects.find((s) => s.id === 'evs')!.chapters.flatMap((c) => c.topics);
  const progress = (count: number): ProgressEntry[] => topics.slice(0, count).map((t) => ({ key: t.id, title: t.title, explored: 1, completed: 1, checksAsked: 0, checksCorrect: 0, lastAt: '2026-01-01' }));
  it('not after an ordinary lesson', () => {
    expect(testDue(profile, progress(1), [], topics[0].id)).toBeNull();
    expect(testDue(profile, progress(topics.length - 1), [], topics[0].id)).toBeNull();
  });
  it('when the last lesson of the subject is finished', () => {
    expect(testDue(profile, progress(topics.length), [], topics.at(-1)!.id)).toBe('evs');
    expect(subjectStatus(profile, progress(topics.length), []).find((s) => s.subject === 'maths')).toMatchObject({ finished: false, due: false });
  });
  it('not again once the test has been taken', () => {
    const taken = [{ paper: { subject: 'evs', grade: 'c1' } }] as Attempt[];
    expect(testDue(profile, progress(topics.length), taken, topics[0].id)).toBeNull();
  });
});
