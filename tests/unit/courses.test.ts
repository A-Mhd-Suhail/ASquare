import { describe, expect, it } from 'vitest';
import { COURSES, COURSE_IDS, courseById, courseGuide, courseOfQuestion, courseQuestion } from '@/lib/courses';
import { validateStep } from '@/lib/scene/validate';

describe('courses', () => {
  it('has programming and exam courses, one for every id', () => {
    expect(COURSES.map((c) => c.id)).toEqual([...COURSE_IDS]);
    expect(new Set(COURSES.map((c) => c.kind))).toEqual(new Set(['programming', 'exam']));
  });
  it('is recognised again from the question that opened it', () => {
    for (const course of COURSES) expect(courseOfQuestion(courseQuestion(course, course.topics[0]))?.id).toBe(course.id);
    expect(courseOfQuestion('Teach me fractions')).toBeUndefined();
  });
  it('tells the teacher the course is allowed', () => {
    expect(courseGuide(courseById('python')!)).toContain('NOT off topic');
  });
  it('keeps the spacing of program code shown on the board', () => {
    const lines = ['for i in range(3):', '    print(i)'];
    const result = validateStep({ say: 'This loop prints three numbers.', actions: [{ do: 'show', id: 'code', visual: { kind: 'code', language: 'Python', lines } }] }, new Map());
    expect(result.ok && result.step.actions[0]).toMatchObject({ visual: { lines } });
  });
});

describe('course topic lists', () => {
  it('keeps every course, with no topic listed twice', () => {
    expect(COURSES).toHaveLength(12);
    for (const course of COURSES) expect(new Set(course.topics).size, course.id).toBe(course.topics.length);
  });
  it('covers every unit of the entrance exam subjects', () => {
    expect(courseById('jee-physics')!.topics).toHaveLength(20);
    expect(courseById('jee-chemistry')!.topics).toEqual(expect.arrayContaining(['Solutions', 'p-block elements', 'Biomolecules']));
    expect(courseById('jee-maths')!.topics).toEqual(expect.arrayContaining(['Trigonometry', 'Binomial theorem', 'Differential equations', 'Statistics']));
  });
});
