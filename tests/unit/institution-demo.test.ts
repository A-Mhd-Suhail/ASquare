/** The one-click demo: made-up data only, every role sees its part, and changes replay without any storage. */
import { describe, expect, it } from 'vitest';
import { demoSchool, runDemo } from '@/lib/server/institution-demo';

const today = '2026-12-16';

describe('institution demo', () => {
  it('fills every screen and keeps each role to its part', async () => {
    const hm = (await runDemo('hm', today, [])).view;
    expect(hm.people.filter((p) => p.role === 'student')).toHaveLength(9);
    expect(hm.reports.length).toBeGreaterThan(0);
    expect(hm.application).toBeUndefined();
    expect((await runDemo('admin', today, [])).view.application?.status).toBe('approved');
    const student = (await runDemo('student', today, [])).view;
    expect(student.reports).toEqual([]);
    expect(student.marks.every((m) => m.studentId === 'S-0001')).toBe(true);
    expect(student.notes.some((n) => n.date === today)).toBe(true);
    expect((await runDemo('parent', today, [])).view.me.parent).toBe(true);
  });

  it('holds no password that could open anything', () => {
    const school = demoSchool(today);
    expect([school.admin, ...school.people].every((x) => x.hash === 'no-password-opens-this')).toBe(true);
  });

  it('replays a doubt so it can be answered, and starts clean every time', async () => {
    const asked = { as: 'student' as const, body: { action: 'doubt' as const, to: 'T-001', text: 'What is a variable?' } };
    const first = (await runDemo('teacher', today, [asked])).view.doubts.find((d) => d.text === 'What is a variable?')!;
    const done = await runDemo('teacher', today, [asked], { action: 'answer', id: first.id, text: 'A letter that stands for a number.' });
    expect(done.problem).toBe('');
    expect(done.view.doubts.find((d) => d.id === first.id)?.answer).toContain('letter');
    expect((await runDemo('teacher', today, [])).view.doubts.some((d) => d.text === 'What is a variable?')).toBe(false);
  });

  it('refuses what that role may not do', async () => {
    const done = await runDemo('student', today, [], { action: 'add-person', role: 'teacher', name: 'Someone' });
    expect(done.problem).toContain('Only the institution admin');
    expect((await runDemo('student', today, [], { action: 'logout' })).problem).toBe('That cannot be done here.');
  });
});
