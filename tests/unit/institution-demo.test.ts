import { reportSignals } from '@/lib/institution';
/** The one-click demo: made-up data only, every role sees its part, and changes replay without any storage. */
import { describe, expect, it } from 'vitest';
import { demoSchool, runDemo } from '@/lib/server/institution-demo';

const today = '2026-12-16';

describe('institution demo', () => {
  it('fills every screen and keeps each role to its part', async () => {
    const hm = (await runDemo('hm', today, [])).view;
    expect(hm.people.filter((p) => p.role === 'student')).toHaveLength(12);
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

describe('Homework, likes, comments and follow', () => {
  type Step = Parameters<typeof runDemo>[2][number];
  const project: Step = { as: 'student', body: { action: 'post', kind: 'project', text: 'My solar oven project.' } };
  const points = async (steps: Step[]) => (await runDemo('student', today, steps)).view.standing!.points;
  const idOf = async (steps: Step[]) => (await runDemo('student', today, steps)).view.posts.find((p) => p.text === 'My solar oven project.')!.id;

  it('counts homework once, and only for the student’s own class', async () => {
    const answer: Step = { as: 'student', body: { action: 'submit-homework', id: 'hw-1', text: 'x is five' } };
    const base = await points([]);
    expect(await points([answer])).toBe(base + 8);
    expect(await points([answer, answer, answer])).toBe(base + 8);
    expect((await runDemo('teacher', today, [], answer.body)).problem).toContain('Only a student');
    expect((await runDemo('student', today, [], { action: 'homework', className: '8-A', subject: 'Maths', text: 'Do sums', due: today })).problem).not.toBe('');
  });

  it('shows a student only their own answer, and a teacher only their own homework', async () => {
    const student = (await runDemo('student', today, [])).view;
    expect(student.homework.flatMap((h) => h.submissions).map((x) => x.studentId)).toEqual(['S-0001']);
    const teacher = (await runDemo('teacher', today, [])).view;
    expect(teacher.homework.map((h) => h.id).sort()).toEqual(['hw-1', 'hw-3']);
    expect(teacher.homework.find((h) => h.id === 'hw-1')!.submissions.map((x) => x.studentId)).toEqual(['S-0002', 'S-0004']);
  });

  it('allows one like each, none for yourself, and pays a project for different people only', async () => {
    const id = await idOf([project]);
    const like: Step = { as: 'teacher', body: { action: 'like', id } };
    const say: Step = { as: 'teacher', body: { action: 'comment', id, text: 'Good work' } };
    const base = await points([project]);
    expect(await points([project, like])).toBe(base + 1);
    expect(await points([project, like, like])).toBe(base);
    expect(await points([project, say, say, say])).toBe(base + 2);
    expect((await runDemo('student', today, [project], { action: 'like', id })).problem).toContain('your own post');
    expect((await runDemo('parent', today, [project], { action: 'like', id })).problem).toContain('Parents can read');
    expect((await runDemo('student', today, [], { action: 'comment', id: 'post-4', text: 'call 9876543210' })).problem).not.toBe('');
    const view = (await runDemo('teacher', today, [project, like])).view.posts.find((p) => p.id === id)!;
    expect(view).toMatchObject({ likes: 1, liked: true });
  });

  it('follows people seen in the school, never yourself or a stranger', async () => {
    const follow = (to: string, as: 'student' | 'parent' = 'student') => runDemo(as, today, [], { action: 'follow', to, on: true });
    const done = await follow('S-0002');
    expect(done.view.profiles.find((p) => p.id === 'S-0002')).toMatchObject({ followers: 1, followed: true });
    expect((await follow('S-0001')).problem).toContain('yourself');
    expect((await follow('S-0009')).problem).toContain('No such person');
    expect((await follow('S-0002', 'parent')).problem).not.toBe('');
  });
});

describe('Good class work and camera alerts', () => {
  const tick = (students: string[]) => ({ action: 'praise' as const, date: today, className: '8-A', students });
  const points = async (steps: Parameters<typeof runDemo>[2]) => (await runDemo('student', today, steps)).view.standing!.points;

  it('gives a student 2 points for a day, once, from a teacher of the class only', async () => {
    const base = await points([]);
    const once = { as: 'teacher' as const, body: tick(['S-0001']) };
    expect(await points([once])).toBe(base + 2);
    expect(await points([once, once, { as: 'hm', body: tick(['S-0001']) }])).toBe(base + 2);
    expect(await points([once, { as: 'teacher', body: tick([]) }])).toBe(base);
    expect((await runDemo('student', today, [], tick(['S-0001']))).problem).toContain('Only teachers');
    expect((await runDemo('teacher', today, [], { ...tick(['S-0001']), className: '12-Z' })).problem).toContain('do not teach');
  });

  it('tells the Head Master when nobody was seen for a long stretch', () => {
    const input = { plannedTopic: 'Fractions', boardText: 'Fractions', minutes: 45, scheduledMinutes: 45, presentMinutes: 40, doubtsAnswered: 0, doubtsWaiting: 0 };
    expect(reportSignals({ ...input, awayMinutes: 2 }).signals).toEqual([]);
    expect(reportSignals({ ...input, awayMinutes: 9 }).signals).toEqual(['Nobody was seen moving for 9 minutes in one stretch.']);
  });
});

describe('Many people in the demo school', () => {
  const today = '2026-12-16';
  it('lets a visitor enter as every demo person and sees only what that person may', async () => {
    const { DEMO_PEOPLE } = await import('@/lib/demo-school');
    expect(DEMO_PEOPLE.filter((p) => p.role === 'student')).toHaveLength(12);
    expect(DEMO_PEOPLE.filter((p) => p.role === 'teacher')).toHaveLength(4);
    expect(DEMO_PEOPLE.filter((p) => p.role === 'parent')).toHaveLength(3);
    for (const person of DEMO_PEOPLE) {
      const { view, problem } = await runDemo(person.role, today, [], undefined, person.id);
      expect(problem).toBe('');
      expect(view.me.id).toBe(person.id);
      expect(view.me.parent).toBe(person.role === 'parent');
      expect(view.institution.name).toContain('made-up');
      expect(view.posts.length).toBeGreaterThan(5);
      if (person.role === 'student' || person.role === 'parent') {
        // A child sees only their own marks and own class.
        expect(new Set(view.marks.map((m) => m.studentId))).toEqual(new Set([person.id]));
        expect(view.attendance.every((a) => a.className === view.me.className)).toBe(true);
        expect(view.standing).not.toBeNull();
      } else if (person.role === 'hm' || person.role === 'admin') {
        expect(view.reports.some((r) => r.signals.length > 0)).toBe(true);
        expect(view.classes).toEqual(['10-C', '8-A', '9-B']);
      }
    }
  });
  it('fills the school with history, homework, doubts and leagues', async () => {
    const hm = (await runDemo('hm', today, [])).view;
    expect(hm.attendance.length).toBeGreaterThanOrEqual(36);
    expect(hm.notes.length).toBeGreaterThan(30);
    expect(hm.homework.length).toBeGreaterThanOrEqual(6);
    expect(hm.doubts.filter((d) => d.answer).length).toBeGreaterThanOrEqual(6);
    expect(hm.posts.filter((p) => p.kind === 'project').length).toBeGreaterThanOrEqual(4);
    expect(new Set(hm.profiles.map((p) => p.league)).size).toBeGreaterThanOrEqual(2);
    expect(hm.periods.every((p) => p.teacherId.startsWith('T-'))).toBe(true);
  });
  it('gives no teacher two classes in the same period', async () => {
    const { periods } = (await runDemo('hm', today, [])).view;
    const seen = new Set<string>();
    for (const p of periods) {
      const key = `${p.teacherId}|${p.day}|${p.start}`;
      expect(seen.has(key)).toBe(false);
      seen.add(key);
    }
  });
});
