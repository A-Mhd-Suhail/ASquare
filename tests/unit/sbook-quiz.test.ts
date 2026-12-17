/** S-Book pop-up quizzes and Classroom Points: school scoring, no punishment, one answer, results where they belong. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_SCORING, pointsFor, quizSummary } from '@/lib/institution';
import { runDemo } from '@/lib/server/institution-demo';

const today = '2026-12-16';
const quiz = { action: 'quiz' as const, className: '8-A', subject: 'Mathematics', question: 'What is 1/2 + 1/2?', choices: ['1', '2/4', '1/4'], correct: 0 };
const posted = (steps: Parameters<typeof runDemo>[2] = []) => runDemo('teacher', today, [{ as: 'teacher', body: quiz }, ...steps]);
const idOf = async () => (await posted()).view.quizzes.find((q) => q.question === quiz.question)!.id;

describe('Classroom Points', () => {
  it('never takes points away for a wrong answer', () => {
    expect(pointsFor(true, DEFAULT_SCORING)).toBe(6);
    expect(pointsFor(false, DEFAULT_SCORING)).toBe(1);
    expect(pointsFor(false, { taking: 0, correct: 0 })).toBe(0);
    expect(pointsFor(false, { taking: -5, correct: -5 })).toBe(0);
    const stats = quizSummary('S', [{ subject: 'Maths', correct: 0, answers: [{ studentId: 'S', choice: 1, at: '' }] }, { subject: 'Maths', correct: 1, answers: [{ studentId: 'S', choice: 1, at: '' }] }], DEFAULT_SCORING);
    expect(stats).toMatchObject({ taken: 2, right: 1, points: 7, bySubject: { Maths: { taken: 2, right: 1, points: 7 } } });
  });
});

describe('S-Book pop-up quiz', () => {
  it('a teacher of the class pops a quiz up; a student sees it without the right answer', async () => {
    const id = await idOf();
    const student = (await runDemo('student', today, [{ as: 'teacher', body: quiz }])).view;
    const q = student.quizzes.find((x) => x.id === id)!;
    expect(q).toMatchObject({ open: true, choices: ['1', '2/4', '1/4'] });
    expect(q.correct).toBeUndefined();
    expect(JSON.stringify(student.quizzes.filter((x) => x.open && !x.mine))).not.toMatch(/"correct"/);
  });

  it('pays taking part and a right answer, once, and reports it to the student dashboard, league and subject analytics', async () => {
    const id = await idOf();
    const before = (await runDemo('student', today, [{ as: 'teacher', body: quiz }])).view;
    const right = await runDemo('student', today, [{ as: 'teacher', body: quiz }], { action: 'answer-quiz', id, choice: 0 });
    expect(right.result).toMatchObject({ right: true, points: 6 });
    expect(right.view.quizStats!.points).toBe(before.quizStats!.points + 6);
    expect(right.view.quizStats!.bySubject.Mathematics.taken).toBe((before.quizStats!.bySubject.Mathematics?.taken ?? 0) + 1);
    expect(right.view.standing!.points).toBe(before.standing!.points + 6);
    const wrong = await runDemo('student', today, [{ as: 'teacher', body: quiz }], { action: 'answer-quiz', id, choice: 2 });
    expect(wrong.result).toMatchObject({ right: false, points: 1, correct: 0 });
    expect(wrong.view.quizStats!.points).toBe(before.quizStats!.points + 1);
    const twice = await runDemo('student', today, [{ as: 'teacher', body: quiz }, { as: 'student', body: { action: 'answer-quiz', id, choice: 0 } }], { action: 'answer-quiz', id, choice: 0 });
    expect(twice.problem).toMatch(/already answered/);
    expect(twice.view.quizStats!.points).toBe(before.quizStats!.points + 6);
  });

  it('shows the parent their child’s result but lets the parent not answer', async () => {
    const id = await idOf();
    const steps = [{ as: 'teacher' as const, body: quiz }, { as: 'student' as const, body: { action: 'answer-quiz' as const, id, choice: 2 } }];
    const parent = await runDemo('parent', today, steps);
    expect(parent.view.quizzes.find((q) => q.id === id)?.mine).toEqual({ choice: 2, right: false });
    expect(parent.view.quizStats).toBeTruthy();
    expect((await runDemo('parent', today, [{ as: 'teacher', body: quiz }], { action: 'answer-quiz', id, choice: 0 })).problem).toMatch(/Only a student/);
  });

  it('closed quizzes stay closed, and only staff of that class may post or close one', async () => {
    const id = await idOf();
    const closed = await runDemo('student', today, [{ as: 'teacher', body: quiz }, { as: 'teacher', body: { action: 'close-quiz', id } }], { action: 'answer-quiz', id, choice: 0 });
    expect(closed.problem).toMatch(/closed/);
    expect((await runDemo('student', today, [], quiz)).problem).toMatch(/Only teachers/);
    expect((await runDemo('parent', today, [], quiz)).problem).toMatch(/Only teachers/);
    // No quiz for a class that has no students.
    expect((await runDemo('teacher', today, [], { ...quiz, className: '7-Z' })).problem).not.toBe('');
    expect((await runDemo('teacher', today, [], { ...quiz, choices: ['only'] as unknown as string[] })).problem).not.toBe('');
    expect((await runDemo('teacher', today, [], { ...quiz, correct: 7 })).problem).toMatch(/right/);
  });

  it('lets the admin or Head Master set the school’s scoring, never below zero', async () => {
    const id = await idOf();
    const steps = [{ as: 'teacher' as const, body: quiz }, { as: 'admin' as const, body: { action: 'scoring' as const, taking: 2, correct: 10 } }];
    const done = await runDemo('student', today, steps, { action: 'answer-quiz', id, choice: 0 });
    expect(done.result).toMatchObject({ points: 12 });
    expect((await runDemo('hm', today, [], { action: 'scoring', taking: 0, correct: 3 })).problem).toBe('');
    expect((await runDemo('admin', today, [], { action: 'scoring', taking: -1, correct: 3 })).problem).toMatch(/never loses/);
    expect((await runDemo('teacher', today, [], { action: 'scoring', taking: 1, correct: 1 })).problem).toMatch(/admin or Head Master/);
    expect((await runDemo('student', today, [], { action: 'scoring', taking: 99, correct: 1 })).problem).not.toBe('');
  });

  it('the demo school has a finished quiz and an open one', async () => {
    const view = (await runDemo('teacher', today, [])).view;
    expect(view.quizzes.some((q) => !q.open)).toBe(true);
    expect(view.quizzes.some((q) => q.open)).toBe(true);
  });
});
