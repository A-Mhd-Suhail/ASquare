/** Nebula for Institutions: verification, IDs, roles, timetable topics, notes, attendance, doubts, marks and the consent-gated classroom report. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { addDays, attendanceOf, basicNotes, classesOn, clash, gradeBook, meetingsBefore, monthGrid, reportSignals, topicMatch, weekday, type Period } from '@/lib/institution';
import { fileDocs, Institutions, type Institution, type Session } from '@/lib/server/institution';
import { Club, fileStore } from '@/lib/server/club';

describe('dates and topics', () => {
  it('knows weekdays and months', () => {
    expect(weekday('2026-12-14')).toBe(1); // a Monday
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    const grid = monthGrid(2026, 11);
    expect(grid[0].slice(0, 2)).toEqual([null, '2026-12-01']); // 1 December 2026 is a Tuesday
    expect(grid.flat().filter(Boolean)).toHaveLength(31);
  });

  it('counts meetings and moves through the syllabus one topic per meeting', () => {
    const maths: Period = { id: 'p1', day: 1, start: '09:00', end: '09:45', className: '8-A', subject: 'Maths', teacherId: 'T-001' };
    expect(meetingsBefore(maths, '2026-12-14', '2026-12-14')).toBe(0);
    expect(meetingsBefore(maths, '2026-12-14', '2026-12-21')).toBe(1);
    expect(meetingsBefore(maths, '2026-12-10', '2026-12-28')).toBe(2); // Mondays 14 and 21
    const input = { periods: [maths], syllabus: [{ className: '8-A', subject: 'Maths', topics: ['Fractions', 'Decimals', 'Ratios'] }], plans: {}, termStart: '2026-12-14', people: [{ id: 'T-001', role: 'teacher' as const, name: 'Meena' }] };
    expect(classesOn('2026-12-14', input)[0]).toMatchObject({ topic: 'Fractions', topicNumber: 1, teacherName: 'Meena' });
    expect(classesOn('2026-12-21', input)[0].topic).toBe('Decimals');
    expect(classesOn('2026-12-15', input)).toEqual([]);
    expect(classesOn('2027-02-01', input)[0].topic).toBe('Revision');
    expect(classesOn('2026-12-21', { ...input, plans: { '2026-12-21|p1': 'Test day' } })[0]).toMatchObject({ topic: 'Test day', planned: true });
    expect(clash([maths], { ...maths, start: '09:30', end: '10:15', className: '9-B' })).toBe(maths); // same teacher
    expect(clash([maths], { ...maths, start: '09:45', end: '10:30', teacherId: 'T-002' })).toBeUndefined();
  });

  it('measures how much was taught matches the plan, and gives signals, not judgments', () => {
    expect(topicMatch('Photosynthesis in plants', 'Plants make food by photosynthesis using sunlight')).toBe(100);
    expect(topicMatch('Fractions', 'The French revolution')).toBe(0);
    const { signals } = reportSignals({ plannedTopic: 'Fractions', boardText: '', minutes: 20, scheduledMinutes: 45, presentMinutes: 5, doubtsAnswered: 0, doubtsWaiting: 2 });
    expect(signals.join(' ')).toMatch(/20 of 45/);
    expect(signals.join(' ')).toMatch(/2 student doubts/);
    expect(basicNotes('Fractions', '1/2 means one of two parts.\n- 1/4 is smaller\n2. Add tops')).toMatch(/• 1\/2 means[\s\S]*• 1\/4 is smaller[\s\S]*• Add tops/);
  });

  it('works out attendance and the G-Book', () => {
    const registers = [{ date: '2026-12-14', className: '8-A', absent: ['S-0001'], by: 'x', at: '' }, { date: '2026-12-15', className: '8-A', absent: [], by: 'x', at: '' }];
    expect(attendanceOf('S-0001', '8-A', registers)).toMatchObject({ days: 2, present: 1, percent: 50 });
    expect(gradeBook([{ id: '1', studentId: 's', subject: 'Maths', title: 'a', score: 40, outOf: 50, remark: '', date: '', by: '' }, { id: '2', studentId: 's', subject: 'Maths', title: 'b', score: 6, outOf: 10, remark: '', date: '', by: '' }])).toEqual([{ subject: 'Maths', tests: 2, average: 70 }]);
  });
});

describe('an institution from registration to classroom report', () => {
  let dir: string;
  let site: Institutions;
  let code: string;
  const sessions: Record<string, Session> = {};
  const asked: string[] = [];
  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'inst-'));
    site = new Institutions(fileDocs<Institution>(dir, 'school'), 'secret', async (system, prompt) => { asked.push(prompt); return 'Fractions\n• A fraction is part of a whole.\nRemember: the bottom number is the parts.'; });
  });
  afterAll(() => rm(dir, { recursive: true, force: true }));

  const enter = async (id: string, password: string, parent = false) => site.who((await site.logIn(code, id, password, parent)).token);

  it('cannot log in until the site owner approves its documents', async () => {
    const form = { name: 'Green Valley School', kind: 'school' as const, city: 'Madurai', board: 'CBSE', registration: 'UDISE 33251234', contactName: 'R. Kumar', email: 'office@gv.example', phone: '0452 123 4567', documents: ['Registration or affiliation certificate', 'ID proof of the principal or owner'], password: 'admin-pass-1' };
    await expect(site.register({ ...form, documents: [] })).rejects.toThrow('Tick at least');
    code = (await site.register(form)).code;
    expect(code).toMatch(/^INS-[A-Z0-9]{6}$/);
    await expect(site.logIn(code, 'ADMIN', 'admin-pass-1')).rejects.toThrow('still being verified');
    expect((await site.applications())[0]).toMatchObject({ code, status: 'pending', registration: 'UDISE 33251234' });
    await site.decide(code, 'approved');
    await expect(site.logIn(code, 'ADMIN', 'wrong-pass')).rejects.toThrow('do not match');
    sessions.admin = await enter('admin', 'admin-pass-1');
    expect(sessions.admin.person.role).toBe('admin');
  });

  it('gives IDs: only the admin adds a Head Master, nobody joins alone', async () => {
    const hm = await site.addPerson(sessions.admin, { role: 'hm', name: 'Lakshmi' });
    expect(hm.person.id).toBe('HM-01');
    sessions.hm = await enter('HM-01', hm.password);
    await expect(site.addPerson(sessions.hm, { role: 'hm', name: 'Other' })).rejects.toThrow('Only the institution admin');
    const teacher = await site.addPerson(sessions.hm, { role: 'teacher', name: 'Meena', subjects: ['Maths'] });
    const other = await site.addPerson(sessions.hm, { role: 'teacher', name: 'Ravi', subjects: ['Science'] });
    const student = await site.addPerson(sessions.hm, { role: 'student', name: 'Kavi', className: '8-a' });
    await site.addPerson(sessions.hm, { role: 'student', name: 'Anu', className: '8-A' });
    await expect(site.addPerson(sessions.hm, { role: 'student', name: 'No class' })).rejects.toThrow('class');
    expect([teacher.person.id, other.person.id, student.person.id]).toEqual(['T-001', 'T-002', 'S-0001']);
    expect(student.person.className).toBe('8-A');
    sessions.teacher = await enter('t-001', teacher.password);
    sessions.other = await enter('T-002', other.password);
    sessions.student = await enter('S-0001', student.password);
    sessions.parent = await enter('S-0001', student.password, true);
    expect(sessions.parent.parent).toBe(true);
    await expect(site.logIn(code, 'T-001', teacher.password, true)).rejects.toThrow('child’s student ID');
    await expect(site.addPerson(sessions.teacher, { role: 'student', name: 'X', className: '8-A' })).rejects.toThrow('Only the institution admin or Head Master');
  });

  it('builds a timetable and syllabus that everyone sees as a calendar', async () => {
    await site.setTerm(sessions.hm, '2026-12-14');
    await site.addPeriod(sessions.hm, { day: 1, start: '09:00', end: '09:45', className: '8-A', subject: 'Maths', teacherId: 'T-001' });
    await expect(site.addPeriod(sessions.hm, { day: 1, start: '09:30', end: '10:00', className: '8-A', subject: 'Science', teacherId: 'T-002' })).rejects.toThrow('clashes');
    await site.setSyllabus(sessions.hm, { className: '8-A', subject: 'Maths', topics: ['Fractions', 'Decimals'] });
    const view = await site.view(sessions.student);
    expect(classesOn('2026-12-21', { ...view, termStart: view.institution.termStart })[0].topic).toBe('Decimals');
    expect(view.people.map((p) => p.id)).not.toContain('S-0002'); // students do not see other students
    expect(view.reports).toEqual([]);
  });

  it('keeps notes, attendance, doubts and marks within the classes a teacher teaches', async () => {
    await site.addNote(sessions.teacher, { date: '2026-12-14', className: '8-A', subject: 'Maths', title: 'Fractions', text: 'Half is 1/2.' });
    await expect(site.addNote(sessions.other, { date: '2026-12-14', className: '8-A', subject: 'Science', title: 'x', text: 'y' })).rejects.toThrow('You do not teach 8-A');
    await expect(site.addNote(sessions.student, { date: '2026-12-14', className: '8-A', subject: 'Maths', title: 'x', text: 'y' })).rejects.toThrow('Only teachers');
    await expect(site.addNote(sessions.teacher, { date: '2026-12-14', className: '8-A', subject: 'Maths', title: 'Call me', text: 'Phone 98765 43210' })).rejects.toThrow('phone');
    await site.markAttendance(sessions.teacher, { date: '2026-12-14', className: '8-A', absent: ['S-0001', 'T-002'] });
    await site.askDoubt(sessions.student, 'T-001', 'Why is 2/4 the same as 1/2?');
    await expect(site.askDoubt(sessions.student, 'T-002', 'Hello')).rejects.toThrow('teaches your class');
    const doubt = (await site.view(sessions.teacher)).doubts[0];
    await site.answerDoubt(sessions.teacher, doubt.id, 'Both are half of the whole.');
    await site.askDoubt(sessions.teacher, 'S-0001', 'Can you show 3/4 on a drawing?');
    await site.addMark(sessions.teacher, { studentId: 'S-0001', subject: 'Maths', title: 'Unit test 1', score: 18, outOf: 20, remark: 'Good', date: '2026-12-14' });
    const student = await site.view(sessions.student);
    expect(student.notes).toHaveLength(1);
    expect(student.attendance[0].absent).toEqual(['S-0001']);
    expect(student.doubts.map((d) => Boolean(d.answer))).toEqual([false, true]);
    expect(student.marks[0]).toMatchObject({ score: 18, outOf: 20 });
    const parent = await site.view(sessions.parent);
    expect(parent.me).toMatchObject({ parent: true, name: 'Kavi' });
    expect(parent.marks).toHaveLength(1);
    await expect(site.askDoubt(sessions.parent, 'T-001', 'Hi')).rejects.toThrow('Parents');
  });

  it('refuses the classroom report until the institution switches it on, keeps no video, and makes notes and a report', async () => {
    const report = { date: '2026-12-14', periodId: (await site.view(sessions.hm)).periods[0].id, minutes: 40, presentMinutes: 38, boardText: 'Fractions: a fraction is a part of a whole.\n1/2 = 2/4' };
    await expect(site.classReport(sessions.teacher, report)).rejects.toThrow('has not switched on');
    await expect(site.setMonitor(sessions.teacher, true)).rejects.toThrow('Only the institution admin or Head Master');
    await site.setMonitor(sessions.hm, true);
    await expect(site.classReport(sessions.other, report)).rejects.toThrow('not your class');
    const made = await site.classReport(sessions.teacher, report);
    expect(made).toMatchObject({ topicMatch: 100, made: 'local-ai', minutes: 40, scheduledMinutes: 45, teacherName: 'Meena', doubtsAnswered: 0 });
    expect(asked.at(-1)).toContain('1/2 = 2/4');
    const student = await site.view(sessions.student);
    expect(student.notes.find((n) => n.source === 'camera-ai')?.text).toContain('part of a whole');
    expect(student.reports).toEqual([]); // reports about teachers are not for students
    expect((await site.view(sessions.hm)).reports).toHaveLength(1);
    expect((await site.view(sessions.other)).reports).toEqual([]);
    expect(JSON.stringify(await site.view(sessions.hm))).not.toMatch(/video|image|frame/i);
  });

  it('lets only the parent decide about their child being in view of the camera', async () => {
    await expect(site.setParentConsent(sessions.student, true)).rejects.toThrow('Only a parent');
    await site.setParentConsent(sessions.parent, true);
    expect((await site.view(sessions.hm)).cameraConsent).toEqual(['S-0001']);
    await site.setParentConsent(sessions.parent, false);
    expect((await site.view(sessions.hm)).cameraConsent).toEqual([]);
  });

  it('answers the student from their own records, with the local AI or without it', async () => {
    expect((await site.assistant(sessions.student, 'What is my mark?', '2026-12-14')).made).toBe('local-ai');
    const plain = new Institutions(fileDocs<Institution>(dir, 'school'), 'secret');
    const answer = await plain.assistant(sessions.student, 'What are my classes today?', '2026-12-14');
    expect(answer).toMatchObject({ made: 'basic' });
    expect(answer.answer).toContain('Maths');
    await expect(plain.assistant(sessions.teacher, 'hi', '2026-12-14')).rejects.toThrow('for students');
  });

  it('a removed or rejected person or institution is logged out', async () => {
    const kept = (await site.logIn(code, 'ADMIN', 'admin-pass-1')).token;
    await site.decide(code, 'rejected');
    await expect(site.who(kept)).rejects.toThrow('Log in');
    await site.decide(code, 'approved');
    await site.removePerson(sessions.hm, 'T-002');
    await expect(site.who((await site.logIn(code, 'ADMIN', 'admin-pass-1')).token)).resolves.toBeTruthy();
    expect((await site.view(sessions.hm)).people.map((p) => p.id)).not.toContain('T-002');
  });

  it('shares only a student’s own posts, and only with that student’s own password', async () => {
    await expect(site.shareable(code, 'T-001', 'whatever-pass')).rejects.toThrow();
    await expect(site.shareable(code, 'S-0001', 'not-the-password')).rejects.toThrow('do not match');
    expect(await site.sharedPosts({ code, id: 'T-001', name: 'Anyone' })).toEqual([]);
    expect(await site.sharedPosts({ code, id: 'S-0001', name: 'Someone else' })).toEqual([]);
  });

  it('creates no Nebula Network accounts by itself', async () => {
    const club = new Club(fileStore(dir), 'secret');
    expect((await club.overview()).members).toEqual([]);
    expect(await site.applications()).toHaveLength(1);
  });
});
