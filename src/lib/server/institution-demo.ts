/**
 * The made-up school behind the one-click demos. It lives only in memory, is built afresh for every request
 * and is never read from or written to the site's storage, so a demo cannot reach a real institution. What a
 * visitor changes is kept in their own browser and replayed here.
 */
import { MONITOR_NOTICE_VERSION, addDays, classesOn, weekday, type DemoRole } from '../institution';
import { act, type Action } from './institution-actions';
import { Institutions, SchoolError, type DocStore, type Institution, type Session } from './institution';

export const DEMO_CODE = 'INS-DEMO01';
const NO_LOGIN = { salt: 'demo', hash: 'no-password-opens-this' };
const STUDENTS = [['Kavin', '8-A'], ['Nila', '8-A'], ['Arjun', '8-A'], ['Fathima', '8-A'], ['Joseph', '8-A'], ['Meera', '8-A'], ['Ravi', '9-B'], ['Sana', '9-B'], ['Vimal', '9-B']] as const;
const PERSON: Record<DemoRole, string> = { admin: 'ADMIN', hm: 'HM-01', teacher: 'T-001', student: 'S-0001', parent: 'S-0001' };
const TOPICS = {
  Mathematics: ['Rational numbers', 'Linear equations in one variable', 'Understanding quadrilaterals', 'Squares and square roots', 'Comparing quantities', 'Algebraic expressions', 'Mensuration', 'Factorisation', 'Exponents and powers', 'Direct and inverse proportion', 'Introduction to graphs', 'Data handling', 'Playing with numbers', 'Visualising solid shapes', 'Cubes and cube roots', 'Area of polygons'],
  Science: ['Crop production and management', 'Microorganisms friend and foe', 'Coal and petroleum', 'Combustion and flame', 'Cell structure and functions', 'Force and pressure', 'Friction', 'Sound', 'Chemical effects of current', 'Light', 'Stars and the solar system', 'Pollution of air and water', 'Metals and non-metals', 'Conservation of plants and animals', 'Reproduction in animals', 'Reaching the age of adolescence'],
};

export function demoSchool(today: string): Institution {
  const at = `${today}T09:00:00.000Z`;
  const termStart = addDays(today, -14);
  const person = (id: string, role: 'hm' | 'teacher' | 'student', name: string, more: object = {}) => ({ id, role, name, ...more, ...NO_LOGIN, at });
  // The last twelve school days, newest first.
  const past = Array.from({ length: 16 }, (_, i) => addDays(today, -i - 1)).filter((d) => weekday(d) !== 0).slice(0, 12);
  // Sunday has classes only when the demo is opened on a Sunday, so today is never empty.
  const periods = (weekday(today) === 0 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6]).flatMap((day) => [
    { id: `m${day}`, day, start: '09:00', end: '09:45', className: '8-A', subject: 'Mathematics', teacherId: 'T-001' },
    { id: `s${day}`, day, start: '10:00', end: '10:45', className: '8-A', subject: 'Science', teacherId: 'T-002' },
    { id: `n${day}`, day, start: '11:00', end: '11:45', className: '9-B', subject: 'Mathematics', teacherId: 'T-001' },
  ]);
  const note = (date: string, subject: string, teacherId: string, teacherName: string, title: string, text: string, n: number) =>
    ({ id: `note-${n}`, date, className: '8-A', subject, teacherId, teacherName, title, text, source: 'teacher' as const, at });
  const report = (n: number, date: string, teacherId: string, teacherName: string, subject: string, plannedTopic: string, minutes: number, presentMinutes: number, topicMatch: number, signals: string[]) =>
    ({ id: `report-${n}`, date, periodId: `${subject === 'Science' ? 's' : 'm'}${weekday(date)}`, teacherId, teacherName, className: '8-A', subject, plannedTopic, minutes, scheduledMinutes: 45, presentMinutes, topicMatch, doubtsAnswered: 1, signals, summary: `${subject} for 8-A: ${plannedTopic}.`, made: 'basic' as const, at });
  return {
    application: {
      code: DEMO_CODE, name: 'Demo Public School (made-up)', kind: 'school', city: 'Demo City', board: 'CBSE', registration: 'DEMO-0000', contactName: 'Demo Admin', email: 'office@demo.example', phone: '0000000000',
      documents: ['Registration or affiliation certificate', 'ID proof of the principal or owner'], at, status: 'approved',
    },
    admin: NO_LOGIN, termStart,
    people: [
      person('HM-01', 'hm', 'Demo HM Lakshmi'),
      person('T-001', 'teacher', 'Demo Teacher Arun', { subjects: ['Mathematics'], className: '8-A' }),
      person('T-002', 'teacher', 'Demo Teacher Priya', { subjects: ['Science'] }),
      ...STUDENTS.map(([name, className], i) => person(`S-${String(i + 1).padStart(4, '0')}`, 'student', `Demo ${name}`, { className, ...(i < 2 ? { parentConsent: { granted: true, at } } : {}) })),
    ],
    periods,
    syllabus: [...Object.entries(TOPICS).map(([subject, topics]) => ({ className: '8-A', subject, topics })), { className: '9-B', subject: 'Mathematics', topics: ['Number systems', 'Irrational numbers', 'Polynomials', 'Factor theorem', 'Coordinate geometry', 'Linear equations in two variables', 'Lines and angles', 'Triangles', 'Quadrilaterals', 'Circles', 'Heron’s formula', 'Surface areas and volumes', 'Statistics', 'Probability'] }],
    plans: {},
    notes: [
      note(today, 'Mathematics', 'T-001', 'Demo Teacher Arun', 'Solving a linear equation', '• Keep both sides equal.\n• Move numbers to one side and x to the other.\n• Check by putting x back.', 1),
      note(past[0], 'Science', 'T-002', 'Demo Teacher Priya', 'Parts of a cell', '• Cell membrane holds the cell.\n• The nucleus controls it.\n• Plant cells also have a cell wall.', 2),
      note(past[1], 'Mathematics', 'T-001', 'Demo Teacher Arun', 'Rational numbers', '• A rational number is p/q, q not zero.\n• 1/2 + 1/3 = 5/6', 3),
      note(past[3], 'Science', 'T-002', 'Demo Teacher Priya', 'Useful microorganisms', '• Yeast makes dough rise.\n• Some bacteria turn milk into curd.', 4),
    ],
    attendance: past.flatMap((date, i) => ['8-A', '9-B'].map((className) => ({ date, className, absent: className === '8-A' ? (i % 5 === 2 ? ['S-0001'] : i % 3 === 0 ? ['S-0004'] : []) : i % 4 === 0 ? ['S-0008'] : [], by: 'Demo Teacher Arun', at }))),
    doubts: [
      { id: 'doubt-1', className: '8-A', fromId: 'S-0001', fromName: 'Demo Kavin', toId: 'T-001', toName: 'Demo Teacher Arun', text: 'Why do we change the sign when a number moves across?', at },
      { id: 'doubt-2', className: '8-A', fromId: 'S-0001', fromName: 'Demo Kavin', toId: 'T-002', toName: 'Demo Teacher Priya', text: 'Is a virus a cell?', answer: 'No. A virus is not made of cells; it can only grow inside one.', answeredById: 'T-002', answeredByName: 'Demo Teacher Priya', at, answeredAt: at },
      { id: 'doubt-4', className: '8-A', fromId: 'S-0002', fromName: 'Demo Nila', toId: 'all', toName: 'Everyone', text: 'How is a square different from a rhombus?', at },
      { id: 'doubt-5', className: '8-A', fromId: 'S-0003', fromName: 'Demo Arjun', toId: 'all', toName: 'Everyone', text: 'Why does the moon change its shape?', answer: 'We see a different part of its sunlit half as it goes round the Earth.', answeredById: 'T-002', answeredByName: 'Demo Teacher Priya', at, answeredAt: at },
      { id: 'doubt-3', className: '8-A', fromId: 'T-001', fromName: 'Demo Teacher Arun', toId: 'S-0001', toName: 'Demo Kavin', text: 'Can you explain how you got x = 4?', at },
    ],
    marks: [['Mathematics', 'Unit test 1', 42, 50, 'Good steps.'], ['Mathematics', 'Unit test 2', 45, 50, ''], ['Science', 'Unit test 1', 36, 50, 'Draw the diagrams too.'], ['English', 'Unit test 1', 40, 50, '']]
      .map(([subject, title, score, outOf, remark], i) => ({ id: `mark-${i}`, studentId: 'S-0001', subject: subject as string, title: title as string, score: score as number, outOf: outOf as number, remark: remark as string, date: past[i + 2], by: 'Demo Teacher Arun' })),
    reports: [
      report(1, past[0], 'T-001', 'Demo Teacher Arun', 'Mathematics', 'Linear equations in one variable', 44, 40, 75, []),
      report(2, past[1], 'T-001', 'Demo Teacher Arun', 'Mathematics', 'Rational numbers', 43, 39, 100, []),
      report(3, past[0], 'T-002', 'Demo Teacher Priya', 'Science', 'Cell structure and functions', 25, 20, 67, ['Class ran 25 of 45 planned minutes.']),
    ],
    posts: [
      { id: 'post-4', kind: 'project', text: 'My project: a paper model of a water cycle, with arrows showing each step.', byId: 'S-0002', byName: 'Demo Nila', role: 'student', at, likes: ['S-0003', 'T-002'], comments: [{ id: 'c-1', text: 'The arrows make it very clear.', byId: 'T-002', byName: 'Demo Teacher Priya', role: 'teacher', at }] },
      { id: 'post-1', kind: 'event', text: 'Science exhibition on Friday in the school hall. Parents are welcome.', byId: 'HM-01', byName: 'Demo HM Lakshmi', role: 'hm', at },
      { id: 'post-2', kind: 'activity', text: 'Class 8-A planted twelve saplings behind the library today.', byId: 'T-002', byName: 'Demo Teacher Priya', role: 'teacher', at },
      { id: 'post-3', kind: 'learnt', text: 'I learnt to check an equation by putting the answer back in.', byId: 'S-0001', byName: 'Demo Kavin', role: 'student', at },
    ],
    homework: [
      { id: 'hw-1', className: '8-A', subject: 'Mathematics', text: 'Solve 3x + 5 = 20 and check your answer.', due: addDays(today, 2), teacherId: 'T-001', teacherName: 'Demo Teacher Arun', at, submissions: [{ studentId: 'S-0002', studentName: 'Demo Nila', text: 'x = 5. Check: 3 times 5 plus 5 is 20.', at }] },
      { id: 'hw-2', className: '8-A', subject: 'Science', text: 'Name three metals and one use of each.', due: addDays(today, 4), teacherId: 'T-002', teacherName: 'Demo Teacher Priya', at, submissions: [] },
    ],
    follows: [{ from: 'S-0002', to: 'S-0001' }, { from: 'S-0001', to: 'T-001' }],
    monitor: { enabled: true, by: 'Demo HM Lakshmi', at, noticeVersion: MONITOR_NOTICE_VERSION },
    counters: { hm: 1, teacher: 2, student: STUDENTS.length },
  };
}

/** Every finished demo class gets sample notes, the way the classroom camera would make them. */
function withSampleNotes(school: Institution, today: string): Institution {
  for (let back = 1; back <= 14; back++) {
    const date = addDays(today, -back);
    if (weekday(date) === 0) continue;
    for (const c of classesOn(date, school)) {
      if (school.notes.some((n) => n.date === date && n.className === c.className && n.subject === c.subject)) continue;
      school.notes.push({
        id: `auto-${date}-${c.periodId}`, date, className: c.className, subject: c.subject, teacherId: c.teacherId, teacherName: c.teacherName, source: 'camera-ai', at: `${date}T12:00:00.000Z`,
        title: `${c.topic} (class notes)`, text: `Topic: ${c.topic}\n• What the topic means, with one example from the board.\n• The steps the teacher worked through.\n• One question to try at home.\nRemember: read the example again before the next class.`,
      });
    }
  }
  return school;
}

export interface DemoStep { as: DemoRole; body: Action }

/** Replays the visitor's earlier changes on a fresh demo school, then the new one, and shows it to `as`. */
export async function runDemo(as: DemoRole, today: string, steps: DemoStep[], next?: Action) {
  let doc: Institution | null = withSampleNotes(demoSchool(today), today);
  const store: DocStore<Institution> = {
    transact: async (_key, work) => work(doc, (n) => { doc = n; }),
    keys: async () => [DEMO_CODE],
  };
  let ids = 0;
  // No AI: a demo must not spend anything. Ids count up, so a replayed doubt keeps its id.
  const site = new Institutions(store, 'demo', undefined, () => `demo${String(++ids).padStart(4, '0')}`);
  const who = (role: DemoRole): Session => {
    const p = doc!.people.find((x) => x.id === PERSON[role]);
    return { code: DEMO_CODE, parent: role === 'parent', person: p ? { id: p.id, role: p.role, name: p.name, className: p.className, subjects: p.subjects } : { id: 'ADMIN', role: 'admin', name: 'Demo Admin' } };
  };
  for (const step of steps) {
    try { await act(site, who(step.as), step.body); } catch (error) { if (!(error instanceof SchoolError)) throw error; }
  }
  let result: unknown = null;
  let problem = '';
  if (next) {
    try { result = await act(site, who(as), next); } catch (error) {
      if (!(error instanceof SchoolError)) throw error;
      problem = error.message;
    }
  }
  return { result, problem, view: await site.view(who(as)) };
}
