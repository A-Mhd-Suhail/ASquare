import { describe, expect, it } from 'vitest';
import { studentSummary, studyReport } from '@/lib/tests/report';
import type { Attempt, Question, Verdict } from '@/lib/tests/types';
import type { Profile } from '@/lib/storage/types';

function attempt(results: [topic: string, verdict: Verdict][], extra: Partial<Attempt> = {}): Attempt {
  const questions: Question[] = results.map(([topic], i) => ({ id: `q${i}`, topic, topicId: `c1.maths.x.${topic}`, type: 'written', prompt: 'p', answer: '1', explanation: 'e' }));
  return {
    id: 'a', at: '2026-12-01T10:00:00Z', paper: { id: 'p', title: 'Mathematics test', subject: 'maths', grade: 'c1', language: 'en', source: 'builtin', questions },
    answers: results.map(([, verdict], i) => ({ questionId: `q${i}`, given: '1', verdict })),
    correct: results.filter(([, v]) => v === 'correct').length, marked: results.filter(([, v]) => v !== 'unmarked').length, total: results.length, ...extra,
  };
}
const profile: Profile = { id: 'child-000001', nickname: 'Asha', grade: 'c1', language: 'en', curriculum: 'cbse-ncert', subjects: ['maths'], avatar: 'x', voiceInput: false, createdAt: 'x' };

describe('a study report', () => {
  it('separates what went well from what needs practice, with a lesson to open', () => {
    const report = studyReport(attempt([['Addition', 'correct'], ['Addition', 'correct'], ['Shapes', 'wrong'], ['Shapes', 'wrong']]));
    expect(report.accuracy).toBe(50);
    expect(report.strong.map((t) => t.topic)).toEqual(['Addition']);
    expect(report.weak.map((t) => t.topic)).toEqual(['Shapes']);
    expect(report.suggestions[0]).toMatchObject({ href: '/classroom?topic=c1.maths.x.Shapes' });
  });
  it('gives no score for answers that could not be marked', () => {
    const report = studyReport(attempt([['Addition', 'unmarked']]));
    expect(report).toMatchObject({ accuracy: null, unmarked: 1, strong: [], weak: [] });
    expect(report.suggestions[0].text).toContain('grown-up');
  });
});

describe('a student summary', () => {
  it('is empty, with no figures, before anything is recorded', () => {
    expect(studentSummary({ profile, progress: [], sessions: [], tests: [], work: [] })).toMatchObject({ empty: true, testsTaken: 0, accuracy: null, topics: [], activity: [] });
  });
  it('adds up only the saved results, newest activity first', () => {
    const summary = studentSummary({
      profile, progress: [], sessions: [],
      tests: [attempt([['Addition', 'correct'], ['Shapes', 'wrong']]), attempt([['Addition', 'correct']], { id: 'b', at: '2026-12-02T10:00:00Z' })],
      work: [{ id: 'w', at: '2026-12-01T12:00:00Z', lines: [], result: 'mistake', reader: 'device' }],
    });
    expect(summary).toMatchObject({ empty: false, testsTaken: 2, correct: 2, marked: 3, accuracy: 67 });
    expect(summary.activity.map((a) => a.at)).toEqual(['2026-12-02T10:00:00Z', '2026-12-01T12:00:00Z', '2026-12-01T10:00:00Z']);
    expect(summary.mistakes).toHaveLength(1);
  });
});
