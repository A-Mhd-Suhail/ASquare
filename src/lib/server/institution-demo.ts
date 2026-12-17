/**
 * The made-up school behind the one-click demos. It lives only in memory, is built afresh for every request
 * and is never read from or written to the site's storage, so a demo cannot reach a real institution. What a
 * visitor changes is kept in their own browser and replayed here.
 */
import { MONITOR_NOTICE_VERSION, addDays, classesOn, weekday, type DemoRole } from '../institution';
import { act, type Action } from './institution-actions';
import { DEMO_STUDENT_LIST, DEMO_TEACHER_LIST, demoPersonOf } from '../demo-school';
import { Institutions, SchoolError, type DocStore, type Institution, type Session } from './institution';

export const DEMO_CODE = 'INS-DEMO01';
const NO_LOGIN = { salt: 'demo', hash: 'no-password-opens-this' };
const CLASSES = ['8-A', '9-B', '10-C'] as const;
const SUBJECTS = [['Mathematics', 'T-001'], ['Science', 'T-002'], ['English', 'T-003'], ['Social science', 'T-004']] as const;
const TEACHER_NAME: Record<string, string> = Object.fromEntries(DEMO_TEACHER_LIST.map((t) => [t.id, t.name]));
const SLOTS = [['09:00', '09:45'], ['10:00', '10:45'], ['11:00', '11:45'], ['12:00', '12:45']] as const;
const TOPICS: Record<string, string[]> = {
  '8-A|Mathematics': ['Rational numbers', 'Linear equations in one variable', 'Understanding quadrilaterals', 'Squares and square roots', 'Comparing quantities', 'Algebraic expressions', 'Mensuration', 'Factorisation', 'Exponents and powers', 'Direct and inverse proportion', 'Introduction to graphs', 'Data handling', 'Playing with numbers', 'Visualising solid shapes', 'Cubes and cube roots', 'Area of polygons'],
  '8-A|Science': ['Crop production and management', 'Microorganisms friend and foe', 'Coal and petroleum', 'Combustion and flame', 'Cell structure and functions', 'Force and pressure', 'Friction', 'Sound', 'Chemical effects of current', 'Light', 'Stars and the solar system', 'Pollution of air and water', 'Metals and non-metals', 'Conservation of plants and animals', 'Reproduction in animals', 'Reaching the age of adolescence'],
  '8-A|English': ['Tenses', 'Nouns and pronouns', 'Adjectives and adverbs', 'Prepositions', 'Reading a story', 'Writing a letter', 'Writing a paragraph', 'Active and passive voice', 'Poetry: rhyme and rhythm', 'Direct and indirect speech'],
  '8-A|Social science': ['How to read history', 'From trade to territory', 'Ruling the countryside', 'The Indian constitution', 'Our Parliament', 'Resources', 'Land and soil', 'Agriculture', 'Industries', 'Human resources'],
  '9-B|Mathematics': ['Number systems', 'Irrational numbers', 'Polynomials', 'Factor theorem', 'Coordinate geometry', 'Linear equations in two variables', 'Lines and angles', 'Triangles', 'Quadrilaterals', 'Circles', 'Heron’s formula', 'Surface areas and volumes', 'Statistics', 'Probability'],
  '9-B|Science': ['Matter in our surroundings', 'Is matter around us pure', 'Atoms and molecules', 'The fundamental unit of life', 'Tissues', 'Motion', 'Force and laws of motion', 'Gravitation', 'Work and energy', 'Sound'],
  '9-B|English': ['Reading comprehension', 'Tenses in stories', 'Modals', 'Writing a notice', 'Writing a diary entry', 'Poetry: imagery', 'Short stories', 'Reported speech'],
  '9-B|Social science': ['The French Revolution', 'Socialism in Europe', 'India size and location', 'Physical features of India', 'Drainage', 'Climate', 'What is democracy', 'Constitutional design'],
  '10-C|Mathematics': ['Real numbers', 'Polynomials', 'Pair of linear equations', 'Quadratic equations', 'Arithmetic progressions', 'Triangles', 'Coordinate geometry', 'Trigonometry', 'Circles', 'Statistics', 'Probability'],
  '10-C|Science': ['Chemical reactions and equations', 'Acids, bases and salts', 'Metals and non-metals', 'Carbon and its compounds', 'Life processes', 'Control and coordination', 'Light: reflection and refraction', 'Electricity', 'Magnetic effects of current', 'Our environment'],
  '10-C|English': ['Letter writing', 'Reading unseen passages', 'Tenses and modals', 'Determiners', 'Prose: A letter to God', 'Poetry: Dust of Snow', 'Writing an article', 'Reported speech'],
  '10-C|Social science': ['The rise of nationalism in Europe', 'Nationalism in India', 'Resources and development', 'Water resources', 'Power sharing', 'Federalism', 'Democracy and diversity', 'Money and credit'],
};
export const periodId = (className: string, subject: string, day: number) => `p${CLASSES.indexOf(className as (typeof CLASSES)[number])}${SUBJECTS.findIndex(([name]) => name === subject)}${day}`;

export function demoSchool(today: string): Institution {
  const at = `${today}T09:00:00.000Z`;
  const termStart = addDays(today, -14);
  const person = (id: string, role: 'hm' | 'teacher' | 'student', name: string, more: object = {}) => ({ id, role, name, ...more, ...NO_LOGIN, at });
  // The last twelve school days, newest first.
  const past = Array.from({ length: 16 }, (_, i) => addDays(today, -i - 1)).filter((d) => weekday(d) !== 0).slice(0, 12);
  // Sunday has classes only when the demo is opened on a Sunday, so today is never empty.
  const days = weekday(today) === 0 ? [0, 1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5, 6];
  // Each class has all four subjects in four periods. The slot turns round by class, so no teacher is in two rooms at once.
  const periods = days.flatMap((day) => CLASSES.flatMap((className, ci) => SUBJECTS.map(([subject, teacherId], si) => {
    const [start, end] = SLOTS[(si + ci + day) % 4];
    return { id: periodId(className, subject, day), day, start, end, className, subject, teacherId };
  })));
  const students = DEMO_STUDENT_LIST;
  const inClass = (className: string) => students.filter((s) => s.className === className);
  const note = (date: string, className: string, subject: string, title: string, text: string, n: number) => {
    const teacherId = SUBJECTS.find(([name]) => name === subject)![1];
    return { id: `note-${n}`, date, className, subject, teacherId, teacherName: TEACHER_NAME[teacherId], title, text, source: 'teacher' as const, at };
  };
  const report = (n: number, date: string, className: string, subject: string, plannedTopic: string, minutes: number, presentMinutes: number, topicMatch: number, signals: string[]) => {
    const teacherId = SUBJECTS.find(([name]) => name === subject)![1];
    return { id: `report-${n}`, date, periodId: periodId(className, subject, weekday(date)), teacherId, teacherName: TEACHER_NAME[teacherId], className, subject, plannedTopic, minutes, scheduledMinutes: 45, presentMinutes, topicMatch, doubtsAnswered: 1, signals, summary: `${subject} for ${className}: ${plannedTopic}.`, made: 'basic' as const, at };
  };
  const mark = (studentId: string, n: number, subject: string, title: string, score: number, remark: string, back: number) => ({ id: `mark-${studentId}-${n}`, studentId, subject, title, score, outOf: 50, remark, date: past[Math.min(back, past.length - 1)], by: TEACHER_NAME[SUBJECTS.find(([name]) => name === subject)![1]] });
  const marks = students.flatMap((s, i) => (i === 0
    ? [mark(s.id, 0, 'Mathematics', 'Unit test 1', 42, 'Good steps.', 2), mark(s.id, 1, 'Mathematics', 'Unit test 2', 45, '', 3), mark(s.id, 2, 'Science', 'Unit test 1', 36, 'Draw the diagrams too.', 4), mark(s.id, 3, 'English', 'Unit test 1', 40, '', 5), mark(s.id, 4, 'Social science', 'Unit test 1', 38, '', 6)]
    : SUBJECTS.flatMap(([subject], si) => [1, 2].map((t) => mark(s.id, si * 2 + t, subject, `Unit test ${t}`, 28 + ((i * 7 + si * 5 + t * 3) % 21), (i + si + t) % 5 === 0 ? 'Well done. Keep it up.' : (i + si + t) % 7 === 0 ? 'Check your working carefully.' : '', 2 + si + t)))));
  const doubt = (n: number, className: string, from: string, toId: string, text: string, answer?: string) => {
    const f = students.find((s) => s.id === from)!;
    const to = toId === 'all' ? 'Everyone' : TEACHER_NAME[toId];
    const answerer = answer ? { answer, answeredById: toId === 'all' ? SUBJECTS[1][1] : toId, answeredByName: TEACHER_NAME[toId === 'all' ? SUBJECTS[1][1] : toId], answeredAt: at } : {};
    return { id: `doubt-${n}`, className, fromId: from, fromName: f.name, toId, toName: to, text, at, ...answerer };
  };
  // S-Book pop-up quizzes: one finished (most of 8-A answered, some wrong, nobody punished) and one open now.
  const eight = inClass('8-A');
  const quizzes = [
    { id: 'quiz-1', className: '8-A', subject: 'Mathematics', question: 'What is 3/4 + 1/4?', choices: ['1', '3/8', '4/8'], correct: 0, byId: 'T-001', byName: TEACHER_NAME['T-001'], at, open: false,
      answers: eight.slice(1).map((s, i) => ({ studentId: s.id, choice: i % 4 === 3 ? 1 : 0, at })) },
    { id: 'quiz-2', className: '8-A', subject: 'Science', question: 'Which part of a cell holds its instructions?', choices: ['Cell wall', 'Nucleus', 'Cytoplasm'], correct: 1, byId: 'T-002', byName: TEACHER_NAME['T-002'], at, open: true,
      answers: eight.slice(2).map((s, i) => ({ studentId: s.id, choice: i % 3 === 2 ? 2 : 1, at })) },
  ];
  const cameraStudents = students.slice(0, 8).map((s) => s.id);
  return {
    application: {
      code: DEMO_CODE, name: 'Demo Public School (made-up)', kind: 'school', city: 'Demo City', board: 'CBSE', registration: 'DEMO-0000', contactName: 'Demo Admin', email: 'office@demo.example', phone: '0000000000',
      documents: ['Registration or affiliation certificate', 'ID proof of the principal or owner'], at, status: 'approved',
    },
    admin: NO_LOGIN, termStart,
    people: [
      person('HM-01', 'hm', 'Demo HM Lakshmi'),
      ...DEMO_TEACHER_LIST.map((t) => person(t.id, 'teacher', t.name, { subjects: [t.subject], ...(t.className ? { className: t.className } : {}) })),
      ...students.map((s) => person(s.id, 'student', s.name, { className: s.className, ...(cameraStudents.includes(s.id) ? { parentConsent: { granted: true, at } } : {}) })),
    ],
    periods,
    syllabus: Object.entries(TOPICS).map(([key, topics]) => { const [className, subject] = key.split('|'); return { className, subject, topics }; }),
    plans: {},
    notes: [
      note(today, '8-A', 'Mathematics', 'Solving a linear equation', '• Keep both sides equal.\n• Move numbers to one side and x to the other.\n• Check by putting x back.', 1),
      note(past[0], '8-A', 'Science', 'Parts of a cell', '• Cell membrane holds the cell.\n• The nucleus controls it.\n• Plant cells also have a cell wall.', 2),
      note(past[1], '8-A', 'Mathematics', 'Rational numbers', '• A rational number is p/q, q not zero.\n• 1/2 + 1/3 = 5/6', 3),
      note(past[3], '8-A', 'Science', 'Useful microorganisms', '• Yeast makes dough rise.\n• Some bacteria turn milk into curd.', 4),
      note(past[0], '9-B', 'Mathematics', 'Irrational numbers', '• √2 cannot be written as p/q.\n• Its decimal never ends and never repeats.', 5),
      note(past[1], '10-C', 'Science', 'Acids and bases', '• Acids turn blue litmus red.\n• Bases turn red litmus blue.\n• Salt and water form when they meet.', 6),
      note(past[2], '10-C', 'Mathematics', 'Quadratic equations', '• ax² + bx + c = 0.\n• Solve by factorising or by the formula.', 7),
      note(past[2], '9-B', 'English', 'Writing a notice', '• Give a heading, date, matter and the writer’s name.\n• Keep it short.', 8),
    ],
    attendance: past.flatMap((date, i) => CLASSES.map((className) => ({
      date, className, by: 'Demo Teacher Arun', at,
      absent: inClass(className).filter((s, k) => (i * 5 + k * 3 + (className === '8-A' ? 0 : 2)) % 9 === 0 || (s.id === 'S-0001' && i % 5 === 2)).map((s) => s.id),
    }))),
    doubts: [
      { id: 'doubt-1', className: '8-A', fromId: 'S-0001', fromName: 'Demo Kavin', toId: 'T-001', toName: 'Demo Teacher Arun', text: 'Why do we change the sign when a number moves across?', at },
      doubt(2, '8-A', 'S-0001', 'T-002', 'Is a virus a cell?', 'No. A virus is not made of cells; it can only grow inside one.'),
      { id: 'doubt-4', className: '8-A', fromId: 'S-0002', fromName: 'Demo Nila', toId: 'all', toName: 'Everyone', text: 'How is a square different from a rhombus?', at },
      doubt(5, '8-A', 'S-0003', 'all', 'Why does the moon change its shape?', 'We see a different part of its sunlit half as it goes round the Earth.'),
      { id: 'doubt-3', className: '8-A', fromId: 'T-001', fromName: 'Demo Teacher Arun', toId: 'S-0001', toName: 'Demo Kavin', text: 'Can you explain how you got x = 4?', at },
      doubt(6, '8-A', 'S-0004', 'T-004', 'Who wrote the Indian constitution?', 'A committee led by Dr B. R. Ambedkar wrote the draft. The constitution was adopted on 26 November 1949.'),
      doubt(7, '8-A', 'S-0005', 'T-003', 'When do we use the past perfect?'),
      doubt(8, '9-B', 'S-0007', 'T-001', 'What is an irrational number?', 'A number that cannot be written as a fraction p/q. For example √2 and π.'),
      doubt(9, '9-B', 'S-0008', 'all', 'Why is the sky blue?'),
      doubt(10, '9-B', 'S-0009', 'T-002', 'What is the difference between mass and weight?', 'Mass is how much matter a body has. Weight is the pull of gravity on that mass, so it changes from place to place.'),
      doubt(11, '10-C', 'S-0010', 'T-002', 'How does a dynamo make electricity?', 'Turning a coil in a magnetic field makes a current flow. That is electromagnetic induction.'),
      doubt(12, '10-C', 'S-0011', 'all', 'What is the difference between a fact and an opinion?'),
      doubt(13, '10-C', 'S-0012', 'T-001', 'How do I know whether to factorise or use the formula?', 'Try to factorise first. If the numbers do not split easily, use the formula.'),
    ],
    marks,
    quizzes,
    reports: [
      report(1, past[0], '8-A', 'Mathematics', 'Linear equations in one variable', 44, 40, 75, []),
      report(2, past[1], '8-A', 'Mathematics', 'Rational numbers', 43, 39, 100, []),
      report(3, past[0], '8-A', 'Science', 'Cell structure and functions', 25, 20, 67, ['Class ran 25 of 45 planned minutes.']),
      report(4, past[0], '9-B', 'English', 'Writing a notice', 45, 41, 90, []),
      report(5, past[1], '10-C', 'Science', 'Acids, bases and salts', 38, 33, 80, ['Nobody was seen moving for 9 minutes in one stretch.']),
      report(6, past[2], '10-C', 'Social science', 'Nationalism in India', 20, 17, 35, ['Class ran 20 of 45 planned minutes.', 'Only part of the planned topic was covered.']),
      report(7, past[2], '8-A', 'English', 'Tenses', 42, 38, 95, []),
      report(8, past[3], '9-B', 'Science', 'Atoms and molecules', 44, 40, 85, []),
      report(9, past[3], '10-C', 'Mathematics', 'Quadratic equations', 45, 42, 100, []),
      report(10, past[4], '9-B', 'Social science', 'Climate', 30, 25, 50, ['Class ran 30 of 45 planned minutes.', 'Nobody was seen moving for 14 minutes in one stretch.']),
    ],
    posts: [
      { id: 'post-4', kind: 'project', text: 'My project: a paper model of a water cycle, with arrows showing each step.', byId: 'S-0002', byName: 'Demo Nila', role: 'student', at, likes: ['S-0003', 'T-002', 'S-0001', 'S-0004', 'HM-01'], comments: [{ id: 'c-1', text: 'The arrows make it very clear.', byId: 'T-002', byName: 'Demo Teacher Priya', role: 'teacher', at }, { id: 'c-2', text: 'Can you show us in class?', byId: 'S-0001', byName: 'Demo Kavin', role: 'student', at }] },
      { id: 'post-1', kind: 'event', text: 'Science exhibition on Friday in the school hall. Parents are welcome.', byId: 'HM-01', byName: 'Demo HM Lakshmi', role: 'hm', at, likes: ['S-0001', 'S-0002', 'T-001'] },
      { id: 'post-2', kind: 'activity', text: 'Class 8-A planted twelve saplings behind the library today.', byId: 'T-002', byName: 'Demo Teacher Priya', role: 'teacher', at, likes: ['S-0004', 'S-0005'] },
      { id: 'post-3', kind: 'learnt', text: 'I learnt to check an equation by putting the answer back in.', byId: 'S-0001', byName: 'Demo Kavin', role: 'student', at, likes: ['T-001'] },
      { id: 'post-5', kind: 'project', text: 'My project: a cardboard robot arm that lifts a paper cup with a syringe.', byId: 'S-0001', byName: 'Demo Kavin', role: 'student', at, likes: ['S-0002', 'S-0003', 'S-0004', 'T-001', 'T-002', 'S-0010'], comments: [{ id: 'c-3', text: 'Very creative. Please show how the syringe works.', byId: 'T-001', byName: 'Demo Teacher Arun', role: 'teacher', at }] },
      { id: 'post-6', kind: 'project', text: 'My project: a Python quiz that keeps the score and shows the best result.', byId: 'S-0010', byName: 'Demo Priya', role: 'student', at, likes: ['S-0011', 'S-0012', 'T-003', 'S-0001'], comments: [{ id: 'c-4', text: 'Add a timer next.', byId: 'S-0011', byName: 'Demo Hari', role: 'student', at }] },
      { id: 'post-7', kind: 'learnt', text: 'Today I learnt that a rational number can always be written as p over q.', byId: 'S-0007', byName: 'Demo Ravi', role: 'student', at, likes: ['T-001', 'S-0008'] },
      { id: 'post-8', kind: 'activity', text: 'Our English debate on mobile phones in school was lively. Both sides gave good points.', byId: 'T-003', byName: 'Demo Teacher Meena', role: 'teacher', at, likes: ['S-0010', 'S-0009', 'S-0005'] },
      { id: 'post-9', kind: 'event', text: 'Parent and teacher meeting on Saturday at 10 in the morning.', byId: 'HM-01', byName: 'Demo HM Lakshmi', role: 'hm', at, likes: ['T-001', 'T-002', 'T-003', 'T-004'] },
      { id: 'post-10', kind: 'project', text: 'My project: a map of the Indian rivers drawn from memory, with each river named.', byId: 'S-0004', byName: 'Demo Fathima', role: 'student', at, likes: ['S-0001', 'S-0002', 'T-004'], comments: [{ id: 'c-5', text: 'Very neat work.', byId: 'T-004', byName: 'Demo Teacher Suresh', role: 'teacher', at }] },
      { id: 'post-11', kind: 'learnt', text: 'I learnt why acids and bases make salt and water.', byId: 'S-0012', byName: 'Demo Karthik', role: 'student', at, likes: ['T-002'] },
    ],
    homework: [
      { id: 'hw-1', className: '8-A', subject: 'Mathematics', text: 'Solve 3x + 5 = 20 and check your answer.', due: addDays(today, 2), teacherId: 'T-001', teacherName: 'Demo Teacher Arun', at, submissions: [{ studentId: 'S-0002', studentName: 'Demo Nila', text: 'x = 5. Check: 3 times 5 plus 5 is 20.', at }, { studentId: 'S-0004', studentName: 'Demo Fathima', text: 'x = 5, and it checks.', at }] },
      { id: 'hw-2', className: '8-A', subject: 'Science', text: 'Name three metals and one use of each.', due: addDays(today, 4), teacherId: 'T-002', teacherName: 'Demo Teacher Priya', at, submissions: [] },
      { id: 'hw-3', className: '8-A', subject: 'Mathematics', text: 'Write four rational numbers between 1 and 2.', due: addDays(today, -2), teacherId: 'T-001', teacherName: 'Demo Teacher Arun', at: `${addDays(today, -6)}T09:00:00.000Z`, submissions: ['S-0001', 'S-0002', 'S-0003', 'S-0005', 'S-0006'].map((id) => ({ studentId: id, studentName: DEMO_STUDENT_LIST.find((s) => s.id === id)!.name, text: '5/4, 3/2, 7/4 and 9/5.', at })) },
      { id: 'hw-4', className: '9-B', subject: 'English', text: 'Write a notice for the school library about new books.', due: addDays(today, 3), teacherId: 'T-003', teacherName: 'Demo Teacher Meena', at, submissions: [{ studentId: 'S-0007', studentName: 'Demo Ravi', text: 'NOTICE. New books in the library. Come and read. Library in-charge.', at }] },
      { id: 'hw-5', className: '10-C', subject: 'Science', text: 'List five acids you see at home and one use of each.', due: addDays(today, 1), teacherId: 'T-002', teacherName: 'Demo Teacher Priya', at, submissions: [{ studentId: 'S-0010', studentName: 'Demo Priya', text: 'Lemon juice, vinegar, curd, tamarind and tomato.', at }] },
      { id: 'hw-6', className: '10-C', subject: 'Social science', text: 'Write ten lines on the Salt March.', due: addDays(today, 5), teacherId: 'T-004', teacherName: 'Demo Teacher Suresh', at, submissions: [] },
    ],
    follows: [
      { from: 'S-0002', to: 'S-0001' }, { from: 'S-0001', to: 'T-001' }, { from: 'S-0003', to: 'S-0001' }, { from: 'S-0004', to: 'S-0001' }, { from: 'S-0001', to: 'S-0002' },
      { from: 'S-0010', to: 'S-0001' }, { from: 'S-0001', to: 'S-0010' }, { from: 'S-0011', to: 'S-0010' }, { from: 'S-0012', to: 'S-0010' }, { from: 'S-0007', to: 'T-001' }, { from: 'S-0010', to: 'T-002' }, { from: 'S-0005', to: 'S-0004' },
    ],
    praise: past.slice(0, 5).flatMap((date, i) => [['S-0001', 'T-001'], ['S-0002', 'T-002'], ['S-0004', 'T-003'], ['S-0010', 'T-004']].filter((_, k) => (i + k) % 2 === 0).map(([studentId, byId]) => ({ date, studentId, byId }))),
    monitor: { enabled: true, by: 'Demo HM Lakshmi', at, noticeVersion: MONITOR_NOTICE_VERSION },
    counters: { hm: 1, teacher: DEMO_TEACHER_LIST.length, student: students.length },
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

export interface DemoStep { as: DemoRole; who?: string; body: Action }

/** Replays the visitor's earlier changes on a fresh demo school, then the new one, and shows it to `as`. */
export async function runDemo(as: DemoRole, today: string, steps: DemoStep[], next?: Action, person?: string) {
  let doc: Institution | null = withSampleNotes(demoSchool(today), today);
  const store: DocStore<Institution> = {
    transact: async (_key, work) => work(doc, (n) => { doc = n; }),
    keys: async () => [DEMO_CODE],
  };
  let ids = 0;
  // No AI: a demo must not spend anything. Ids count up, so a replayed doubt keeps its id.
  const site = new Institutions(store, 'demo', undefined, () => `demo${String(++ids).padStart(4, '0')}`);
  const who = (role: DemoRole, id?: string): Session => {
    const p = doc!.people.find((x) => x.id === demoPersonOf(role, id).id);
    return { code: DEMO_CODE, parent: role === 'parent', person: p ? { id: p.id, role: p.role, name: p.name, className: p.className, subjects: p.subjects } : { id: 'ADMIN', role: 'admin', name: 'Demo Admin' } };
  };
  for (const step of steps) {
    try { await act(site, who(step.as, step.who), step.body); } catch (error) { if (!(error instanceof SchoolError)) throw error; }
  }
  let result: unknown = null;
  let problem = '';
  if (next) {
    try { result = await act(site, who(as, person), next); } catch (error) {
      if (!(error instanceof SchoolError)) throw error;
      problem = error.message;
    }
  }
  return { result, problem, view: await site.view(who(as, person)) };
}
