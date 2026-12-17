/** One login, School or My Study Room; learning preferences never change the official class. */
import { describe, expect, it } from 'vitest';
import { Body } from '@/lib/server/institution-actions';
import { runDemo } from '@/lib/server/institution-demo';
import { gradeOfClass } from '@/lib/client/school-link';

const today = '2026-12-16';
const prefs = { action: 'learning' as const, style: 'audio' as const, subjects: ['Maths', 'Science'], extraLevels: ['c9', 'c8', 'c7'], topics: ['Fractions'] };

describe('class of a school student in My Study Room', () => {
  it('follows the school’s class: 8-A is Class 8', () => {
    expect(gradeOfClass('8-A')).toBe('c8');
    expect(gradeOfClass('10-C')).toBe('c10');
    expect(gradeOfClass('12 Science')).toBe('c12');
    expect(gradeOfClass(undefined)).toBe('c1');
    expect(gradeOfClass('Nursery')).toBe('c1');
  });
});

describe('learning settings and the official class', () => {
  it('saves a student’s preferences and gives them back to that student only', async () => {
    const before = (await runDemo('student', today, [])).view;
    const saved = (await runDemo('student', today, [], prefs)).view;
    expect(saved.learning).toMatchObject({ style: 'audio', subjects: ['Maths', 'Science'], topics: ['Fractions'] });
    // The class the student is enrolled in is exactly what it was.
    expect(saved.me.className).toBe(before.me.className);
    // A teacher and a parent do not get a student's preferences.
    expect((await runDemo('teacher', today, [{ as: 'student', body: prefs }])).view.learning).toBeUndefined();
    expect((await runDemo('parent', today, [{ as: 'student', body: prefs }])).view.learning).toBeUndefined();
  });

  it('never lists the enrolled class as an extra class to explore', async () => {
    const view = (await runDemo('student', today, [], prefs)).view;
    expect(view.me.className).toMatch(/^8/);
    expect(view.learning!.extraLevels).toEqual(['c9', 'c7']);
  });

  it('refuses any attempt to send a class with the preferences', () => {
    expect(Body.safeParse({ ...prefs, className: '12-A' }).success).toBe(false);
    expect(Body.safeParse({ ...prefs, grade: 'c12' }).success).toBe(false);
    expect(Body.safeParse(prefs).success).toBe(true);
    expect(Body.safeParse({ ...prefs, style: 'video' }).success).toBe(false);
  });

  it('lets only a student set preferences', async () => {
    for (const role of ['teacher', 'hm', 'admin', 'parent'] as const) {
      expect((await runDemo(role, today, [], prefs)).problem, role).not.toBe('');
    }
  });

  it('lets only the school administrator change the official class', async () => {
    const student = (await runDemo('student', today, [])).view.me;
    const move = { action: 'set-class' as const, studentId: student.id, className: '9-B' };
    for (const role of ['student', 'parent', 'teacher', 'hm'] as const) {
      const done = await runDemo(role, today, [], move);
      expect(done.problem, role).toMatch(/administrator/);
    }
    const stillThere = (await runDemo('student', today, [{ as: 'student', body: prefs }, { as: 'teacher', body: move }])).view;
    expect(stillThere.me.className).toBe(student.className);
    const admin = await runDemo('admin', today, [], move);
    expect(admin.problem).toBe('');
    expect(admin.view.people.find((p) => p.id === student.id)?.className).toBe('9-B');
    // The student's preferences survive the school moving them.
    const after = (await runDemo('student', today, [{ as: 'student', body: prefs }, { as: 'admin', body: move }])).view;
    expect(after.me.className).toBe('9-B');
    expect(after.learning?.style).toBe('audio');
  });
});
