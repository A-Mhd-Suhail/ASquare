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

describe('Doubt Media, School Media and leagues', () => {
  const open = { as: 'student' as const, body: { action: 'doubt' as const, to: 'all', text: 'Why is the sky blue?' } };

  it('shows an open doubt to classmates and teachers, and pays the teacher who solves it', async () => {
    const before = (await runDemo('teacher', today, [open])).view;
    const doubt = before.doubts.find((d) => d.text === 'Why is the sky blue?')!;
    expect(doubt.toId).toBe('all');
    const after = (await runDemo('teacher', today, [open], { action: 'answer', id: doubt.id, text: 'Air scatters blue light the most.' })).view;
    expect(after.standing!.points).toBe(before.standing!.points + 10);
    expect(after.doubts.find((d) => d.id === doubt.id)?.answeredByName).toBe('Demo Teacher Arun');
    expect((await runDemo('student', today, [open], { action: 'answer', id: doubt.id, text: 'Me.' })).problem).not.toBe('');
  });

  it('counts at most three doubts a day', async () => {
    const points = async (n: number) => (await runDemo('student', today, Array.from({ length: n }, () => open))).view.standing!.points;
    expect(await points(9)).toBe(await points(3));
  });

  it('keeps events for teachers, lets parents only read, and keeps removal to those allowed', async () => {
    const post = { action: 'post' as const, kind: 'learnt' as const, text: 'I learnt fractions.' };
    expect((await runDemo('student', today, [], post)).view.posts.some((p) => p.text === 'I learnt fractions.')).toBe(true);
    expect((await runDemo('student', today, [], { ...post, kind: 'event' })).problem).not.toBe('');
    expect((await runDemo('parent', today, [], post)).problem).toContain('Parents can read');
    expect((await runDemo('student', today, [], { action: 'remove-post', id: 'post-1' })).problem).toContain('cannot remove');
    expect((await runDemo('teacher', today, [], { action: 'remove-post', id: 'post-3' })).view.posts.some((p) => p.id === 'post-3')).toBe(false);
    expect((await runDemo('student', today, [], { ...post, text: 'Call me on 9876543210' })).problem).not.toBe('');
  });
});
