/**
 * Nebula for Institutions: schools, colleges and coaching centres. An institution registers, the site owner
 * checks its documents, and only then can it log in. Its admin or Head Master gives every teacher and student
 * an ID; nobody can join on their own. The timetable, notes, attendance, doubts, marks (the S-Book) and the
 * classroom reports (SI-Monitor) stay inside the institution. It has no link to Nebula Network, the open
 * student network. Shared by the server and the screens; everything here is pure.
 */

export const ROLES = { admin: 'Institution admin', hm: 'Head Master', teacher: 'Teacher', student: 'Student' } as const;
export type SchoolRole = keyof typeof ROLES;
export const KINDS = { school: 'School', college: 'College', coaching: 'Coaching centre' } as const;
export type InstitutionKind = keyof typeof KINDS;
export const DOCUMENTS = ['Registration or affiliation certificate', 'Recognition order from the education department', 'ID proof of the principal or owner', 'Address proof of the campus'] as const;
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const SCHOOL_DAYS = [1, 2, 3, 4, 5, 6] as const;
export const LIMITS = { name: 80, note: 4000, doubt: 500, topic: 120, topics: 200, people: 3000, periods: 600 } as const;
/** Change when the classroom camera notice changes: the institution then agrees again. */
export const MONITOR_NOTICE_VERSION = '2026-12-16-board';

export const ID_PATTERN = /^(ADMIN|HM-\d{2,3}|T-\d{3,4}|S-\d{4,5})$/;
export const INSTITUTION_PATTERN = /^INS-[A-Z0-9]{6}$/;

export interface Period { id: string; day: number; start: string; end: string; className: string; subject: string; teacherId: string }
export interface Syllabus { className: string; subject: string; topics: string[] }
/**
 * What a student likes to learn. A preference only: it never changes the class the school enrolled the student in,
 * which only the school administrator sets (see Institutions.setClass).
 */
export interface StudentLearning { style: 'animation' | 'writing' | 'audio'; subjects: string[]; extraLevels: string[]; topics: string[]; at: string }
/* ------------------------------------------------------------ S-Book pop-up quiz and Classroom Points */

/** A quick question a teacher pops up for one class. A wrong answer never costs a point. */
export interface QuizAnswer { studentId: string; choice: number; at: string }
export interface Quiz { id: string; className: string; subject: string; question: string; choices: string[]; correct: number; byId: string; byName: string; at: string; open: boolean; answers: QuizAnswer[] }
/** What a person may see of a quiz: students get the right answer only after they have answered (or it has closed). */
export interface QuizView { id: string; className: string; subject: string; question: string; choices: string[]; byName: string; at: string; open: boolean; answered: number; mine?: { choice: number; right: boolean }; correct?: number }
/** Points a school gives: for taking part, and extra for a right answer. Set by the admin or Head Master. Never below zero. */
export interface PointScoring { taking: number; correct: number }
export const DEFAULT_SCORING: PointScoring = { taking: 1, correct: 5 };
export const SCORING_MOST = 20;
export const QUIZ_LIMITS = { question: 300, choice: 80, choices: 4 } as const;

export const pointsFor = (right: boolean, scoring: PointScoring) => Math.max(0, scoring.taking) + (right ? Math.max(0, scoring.correct) : 0);

/** One student's Classroom Points from quizzes, with a count per subject for the learning analytics. */
export function quizSummary(studentId: string, quizzes: Pick<Quiz, 'subject' | 'correct' | 'answers'>[], scoring: PointScoring) {
  const bySubject: Record<string, { taken: number; right: number; points: number }> = {};
  let taken = 0, right = 0, points = 0;
  for (const q of quizzes) {
    const a = q.answers.find((x) => x.studentId === studentId);
    if (!a) continue;
    const ok = a.choice === q.correct;
    const p = pointsFor(ok, scoring);
    taken += 1; if (ok) right += 1; points += p;
    const s = (bySubject[q.subject] ??= { taken: 0, right: 0, points: 0 });
    s.taken += 1; if (ok) s.right += 1; s.points += p;
  }
  return { taken, right, points, bySubject };
}

export interface Person { id: string; role: SchoolRole; name: string; className?: string; subjects?: string[] }
export interface DayClass { periodId: string; date: string; start: string; end: string; className: string; subject: string; teacherId: string; teacherName: string; topic: string; topicNumber: number; totalTopics: number; planned: boolean }
export type NoteSource = 'teacher' | 'camera-ai' | 'camera-basic';
export interface SchoolNote { id: string; date: string; className: string; subject: string; teacherId: string; teacherName: string; title: string; text: string; source: NoteSource; at: string }
export interface Attendance { date: string; className: string; absent: string[]; by: string; at: string }
export interface Doubt { id: string; className: string; fromId: string; fromName: string; toId: string; toName: string; text: string; answer?: string; at: string; answeredAt?: string; answeredById?: string; answeredByName?: string }
/** A doubt with this as its receiver is open: the whole class sees it and any of their teachers may answer. */
export const EVERYONE = 'all';
export const POST_KINDS = { learnt: 'What I learnt', project: 'My project', activity: 'Something we did', event: 'Event' } as const;
export type PostKind = keyof typeof POST_KINDS;
export interface PostComment { id: string; text: string; byId: string; byName: string; role: SchoolRole; at: string }
/** As kept: who liked is stored, but never sent to a screen. */
export interface StoredPost { id: string; kind: PostKind; text: string; byId: string; byName: string; role: SchoolRole; at: string; likes?: string[]; comments?: PostComment[] }
export interface SchoolPost extends Omit<StoredPost, 'likes' | 'comments'> { likes: number; liked: boolean; comments: PostComment[] }
export interface Submission { studentId: string; studentName: string; text: string; at: string }
export interface Homework { id: string; className: string; subject: string; text: string; due: string; teacherId: string; teacherName: string; at: string; submissions: Submission[] }
export interface Follow { from: string; to: string }
/** What one person in the institution may know about another. */
export interface Profile { id: string; name: string; role: SchoolRole; className?: string; points: number; league: Standing['league']; followers: number; following: number; followed: boolean }
/** Only these have profiles, points and followers. */
export const HAS_PROFILE: readonly SchoolRole[] = ['student', 'teacher', 'hm'];
export interface Mark { id: string; studentId: string; subject: string; title: string; score: number; outOf: number; remark: string; date: string; by: string }
export interface ClassReport {
  id: string; date: string; periodId: string; teacherId: string; teacherName: string; className: string; subject: string; plannedTopic: string;
  minutes: number; scheduledMinutes: number; presentMinutes: number; topicMatch: number; doubtsAnswered: number; signals: string[]; summary: string; made: 'local-ai' | 'basic'; at: string;
}
/* ------------------------------------------------------------ Classroom Bird: co-teacher reports, with human review */

/**
 * An exam or class observation. The camera sends numbers only, and a teacher writes what they saw. An alert is a
 * reason to look, never proof of anything: nothing is decided until a Head Master or admin has reviewed it.
 */
export interface ObservationAlert { minute: number; note: string }
export const REVIEW_DECISIONS = { no_concern: 'No concern', follow_up: 'Talk to the student or teacher', dismissed: 'Dismissed as a false alert' } as const;
export type ReviewDecision = keyof typeof REVIEW_DECISIONS;
export interface Observation {
  id: string; date: string; className: string; subject: string; kind: 'exam' | 'class'; teacherId: string; teacherName: string; minutes: number;
  alerts: ObservationAlert[]; at: string;
  review?: { byId: string; byName: string; decision: ReviewDecision; note: string; at: string };
}
/** Who looked at or changed sensitive monitoring records, and when. Kept for the admin and the Head Master. */
export interface AuditEntry { id: string; at: string; byId: string; byName: string; role: SchoolRole; action: string; target: string }
export const OBSERVATION_BASIS = 'Alerts come from numbers measured by the camera in the browser and notes the teacher typed. They are reasons to look, never proof of cheating or of anything else. A person reviews every report before anything is decided.';

/** Per class and subject: how much of the syllabus a report shows as taught (the board words matched the planned topic). */
export function birdCoverage(syllabus: Syllabus[], reports: ClassReport[]) {
  return syllabus.map((sy) => {
    const mine = reports.filter((r) => r.className === sy.className && r.subject === sy.subject);
    const covered = sy.topics.filter((t) => mine.some((r) => r.plannedTopic === t && r.topicMatch >= 60));
    const seen = sy.topics.filter((t) => mine.some((r) => r.plannedTopic === t));
    return { className: sy.className, subject: sy.subject, topics: sy.topics.length, covered: covered.length, seen: seen.length, percent: percent(covered.length, sy.topics.length), coveredTopics: covered };
  });
}

/** Engagement for a class from records the school already keeps: doubts, quiz answers and good class work. */
export function birdEngagement(className: string, input: { people: Person[]; doubts: Doubt[]; praise: Praise[]; quizzes: Quiz[] }) {
  const students = input.people.filter((p) => p.role === 'student' && p.className === className);
  const quizzes = input.quizzes.filter((q) => q.className === className);
  const answers = quizzes.reduce((n, q) => n + q.answers.length, 0);
  return {
    className, students: students.length, doubtsAsked: input.doubts.filter((d) => d.className === className).length,
    quizzes: quizzes.length, quizParticipation: percent(answers, students.length * quizzes.length),
    praised: new Set(input.praise.filter((p) => students.some((s) => s.id === p.studentId)).map((p) => p.studentId)).size,
  };
}

export interface Monitor { enabled: boolean; by?: string; at?: string; noticeVersion?: string }
export interface Application {
  code: string; name: string; kind: InstitutionKind; city: string; board: string; registration: string; contactName: string; email: string; phone: string;
  documents: string[]; at: string; status: 'pending' | 'approved' | 'rejected';
}

/** What each person sees after logging in. Fields a role may not see are left empty. */
export interface InstitutionView {
  institution: { code: string; name: string; kind: InstitutionKind; city: string; termStart: string };
  me: Person & { parent: boolean };
  posts: SchoolPost[];
  /** The person's own league. Parents see their child's. */
  standing: Standing | null;
  homework: Homework[];
  /** Today's and earlier good-class-work marks this person may see. */
  praise: Praise[];
  /** True when this server can read a photo of the board. Never true in the demo. */
  boardReader?: boolean;
  /** The people whose names are on the posts and doubts this person can see. */
  profiles: Profile[];
  /** Only for the institution admin. */
  application?: Application;
  monitor: Monitor;
  people: Person[];
  classes: string[];
  periods: Period[];
  syllabus: Syllabus[];
  plans: Record<string, string>;
  notes: SchoolNote[];
  attendance: Attendance[];
  doubts: Doubt[];
  marks: Mark[];
  reports: ClassReport[];
  /** Students whose parent agreed to the classroom camera, by id. */
  cameraConsent: string[];
  /** Classroom Bird: for leaders and the teacher's own classes. Observations need a person's review. */
  bird?: { coverage: ReturnType<typeof birdCoverage>; engagement: ReturnType<typeof birdEngagement>[]; observations: Observation[] };
  /** Admin and Head Master only. */
  audit?: AuditEntry[];
  /** Smart Bubble robots the admin linked to a student. The key itself is never sent. */
  bubbles?: { id: string; name: string; studentId: string; studentName: string; at: string; lastSeen?: string }[];
  /** Pop-up quizzes this person may see (a student's own class). */
  quizzes: QuizView[];
  scoring: PointScoring;
  /** A student's (or a parent's child's) quiz points and per-subject accuracy. */
  quizStats?: ReturnType<typeof quizSummary>;
  /** A student's own learning preferences (never for staff or other students). */
  learning?: StudentLearning;
  localAI: boolean;
}

/* ------------------------------------------------------------ Dates */

const pad = (n: number) => String(n).padStart(2, '0');
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
/** The weekday of a date written YYYY-MM-DD, the same anywhere in the world. */
export const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
export const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
export const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
export const planKey = (date: string, periodId: string) => `${date}|${periodId}`;

/** Weeks of a month for a calendar, Monday first, with blanks before the 1st. */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = `${year}-${pad(month + 1)}-01`;
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: (weekday(first) + 6) % 7 }, () => null);
  for (let d = 1; d <= days; d++) cells.push(`${year}-${pad(month + 1)}-${pad(d)}`);
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(i * 7, i * 7 + 7));
}

/* ------------------------------------------------------------ Timetable and topics */

/** How many times this period has met since the term began, before this date. Its next topic follows from it. */
export function meetingsBefore(period: Period, termStart: string, date: string): number {
  if (date <= termStart) return 0;
  const span = Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${termStart}T00:00:00Z`)) / 86_400_000);
  const first = (period.day - weekday(termStart) + 7) % 7;
  return first >= span ? 0 : Math.floor((span - 1 - first) / 7) + 1;
}

/**
 * The classes of one day, with the topic of each. A topic the Head Master or teacher planned for that date
 * wins; otherwise the syllabus is taught in order, one topic for each meeting of that class and subject.
 */
export function classesOn(date: string, input: { periods: Period[]; syllabus: Syllabus[]; plans: Record<string, string>; termStart: string; people: Person[] }): DayClass[] {
  const day = weekday(date);
  return input.periods.filter((p) => p.day === day).sort((a, b) => a.start.localeCompare(b.start) || a.className.localeCompare(b.className)).map((p) => {
    const topics = input.syllabus.find((s) => s.className === p.className && s.subject === p.subject)?.topics ?? [];
    // Every period of the same class and subject this week counts, so two maths periods a week move two topics.
    const sameSubject = input.periods.filter((q) => q.className === p.className && q.subject === p.subject);
    const before = sameSubject.reduce((sum, q) => sum + meetingsBefore(q, input.termStart, date), 0)
      + sameSubject.filter((q) => q.day === day && q.start < p.start).length * (date >= input.termStart ? 1 : 0);
    const planned = input.plans[planKey(date, p.id)];
    const topic = planned ?? topics[before] ?? (topics.length ? 'Revision' : 'Topic not set yet');
    return {
      periodId: p.id, date, start: p.start, end: p.end, className: p.className, subject: p.subject, teacherId: p.teacherId,
      teacherName: input.people.find((x) => x.id === p.teacherId)?.name ?? 'No teacher', topic,
      topicNumber: planned ? 0 : Math.min(before + 1, topics.length), totalTopics: topics.length, planned: Boolean(planned),
    };
  });
}

/** Whether two periods of one class or one teacher overlap on the same day. */
export function clash(periods: Period[], next: Omit<Period, 'id'>): Period | undefined {
  const from = minutesOf(next.start); const to = minutesOf(next.end);
  return periods.find((p) => p.day === next.day && (p.className === next.className || p.teacherId === next.teacherId) && minutesOf(p.start) < to && from < minutesOf(p.end));
}

/* ------------------------------------------------------------ Classroom report (SI-Monitor) */

const STOP = new Set('a an and are as at be by for from has have how in into is it its of on or that the this to was were what when which with you your we our they their them i he she can will do does did not no yes so if then than there here about also all any some more most very just like one two three'.split(' '));
const stems = (text: string) => new Set(text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.slice(0, 6)));

/** How much of the planned topic's words appear in what was taught (0 to 100). */
export function topicMatch(planned: string, taught: string): number {
  const want = stems(planned);
  if (!want.size || !taught.trim()) return 0;
  const said = stems(taught);
  const hit = [...want].filter((w) => said.has(w)).length;
  return Math.round((hit / want.size) * 100);
}

/** Notes made by rules when no AI is running: the board's lines as tidy points under the topic. */
export function basicNotes(topic: string, boardText: string): string {
  const lines = boardText.replace(/\r\n?/g, '\n').split(/\n|(?<=[.!?])\s+/).map((l) => l.replace(/^\s*(?:[-*•]+|\d{1,2}[.)](?!\d))\s*/, '').trim()).filter((l) => l.length > 1);
  const unique = [...new Set(lines)].slice(0, 30);
  return [`Topic: ${topic}`, '', ...(unique.length ? unique.map((l) => `• ${l}`) : ['• No board writing was captured for this class.'])].join('\n');
}

export interface ReportInput { plannedTopic: string; boardText: string; minutes: number; scheduledMinutes: number; presentMinutes: number; doubtsAnswered: number; doubtsWaiting: number; awayMinutes?: number }
/** A teacher or the Head Master saying a student took part well that day. One per student per day. */
export interface Praise { date: string; studentId: string; byId: string }

/** Signals for the Head Master to look at. They are measurements, not judgments about a person. */
export function reportSignals(input: ReportInput): { topicMatch: number; signals: string[] } {
  const match = topicMatch(input.plannedTopic, input.boardText);
  const signals: string[] = [];
  if (input.scheduledMinutes > 0 && input.minutes < input.scheduledMinutes * 0.6) signals.push(`Class ran ${input.minutes} of ${input.scheduledMinutes} planned minutes.`);
  if (input.minutes > 0 && input.presentMinutes < input.minutes * 0.6) signals.push(`The camera saw the teacher for ${input.presentMinutes} of ${input.minutes} minutes.`);
  if ((input.awayMinutes ?? 0) >= 5) signals.push(`Nobody was seen moving for ${input.awayMinutes} minutes in one stretch.`);
  if (!input.boardText.trim()) signals.push('No board writing was captured.');
  else if (match < 30) signals.push('What was written does not match the planned topic. It may have been a different topic, revision or an activity.');
  if (input.doubtsWaiting > 0) signals.push(`${input.doubtsWaiting} student doubt${input.doubtsWaiting > 1 ? 's are' : ' is'} still waiting for an answer.`);
  return { topicMatch: match, signals };
}

export const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

/** A student's attendance from the class registers: days present out of days marked. */
export function attendanceOf(studentId: string, className: string, registers: Attendance[]) {
  const marked = registers.filter((r) => r.className === className);
  const absent = marked.filter((r) => r.absent.includes(studentId)).map((r) => r.date).sort();
  return { days: marked.length, present: marked.length - absent.length, absent, percent: percent(marked.length - absent.length, marked.length) };
}

/** Average mark per subject for the S-Book, in percent. */
export function gradeBook(marks: Mark[]) {
  const by = new Map<string, Mark[]>();
  for (const m of marks) by.set(m.subject, [...(by.get(m.subject) ?? []), m]);
  return [...by.entries()].map(([subject, list]) => ({ subject, tests: list.length, average: Math.round(list.reduce((s, m) => s + (m.score / m.outOf) * 100, 0) / list.length) })).sort((a, b) => a.subject.localeCompare(b.subject));
}

/** Who a visitor can look around as in the one-click demo. */
export const DEMO_ROLES = { student: 'Student', teacher: 'Teacher', hm: 'Head Master', parent: 'Parent', admin: 'Institution admin' } as const;
export type DemoRole = keyof typeof DEMO_ROLES;

/* ------------------------------------------------------------ Leagues */

export const LEAGUES = [{ name: 'Bronze', from: 0 }, { name: 'Silver', from: 50 }, { name: 'Gold', from: 150 }] as const;
export interface Standing { points: number; league: (typeof LEAGUES)[number]['name']; next: { name: string; need: number } | null; parts: { label: string; count: number; each: number }[] }

/**
 * Points come from helping and taking part, never from marks, so a child is not ranked by scores. Easy farming is
 * closed off: doubts and posts count at most three a day, homework once each, and a project counts each other
 * person once, up to 10 likes and 5 commenters.
 */
export function standingOf(person: Person, all: { doubts: Doubt[]; posts: StoredPost[]; attendance: Attendance[]; homework: Homework[]; praise?: Praise[]; quizzes?: Quiz[]; scoring?: PointScoring }): Standing | null {
  if (!HAS_PROFILE.includes(person.role)) return null;
  const daily = (items: { at: string }[]) => {
    const days = new Map<string, number>();
    for (const item of items) days.set(item.at.slice(0, 10), Math.min(3, (days.get(item.at.slice(0, 10)) ?? 0) + 1));
    return [...days.values()].reduce((sum, n) => sum + n, 0);
  };
  const mine = all.posts.filter((p) => p.byId === person.id);
  const projects = mine.filter((p) => p.kind === 'project');
  const others = (ids: string[], most: number) => Math.min(most, new Set(ids.filter((id) => id !== person.id)).size);
  const posts = { label: 'School Media posts', count: daily(mine), each: 2 };
  const liked = { label: 'Likes on your projects', count: projects.reduce((sum, p) => sum + others(p.likes ?? [], 10), 0), each: 1 };
  const commented = { label: 'People who commented on your projects', count: projects.reduce((sum, p) => sum + others((p.comments ?? []).map((c) => c.byId), 5), 0), each: 2 };
  const parts = person.role === 'student'
    ? [
      { label: 'Homework submitted', count: all.homework.filter((h) => h.submissions.some((x) => x.studentId === person.id)).length, each: 8 },
      { label: 'Doubts asked', count: daily(all.doubts.filter((d) => d.fromId === person.id)), each: 5 },
      { label: 'Days present', count: all.attendance.filter((a) => a.className === person.className && !a.absent.includes(person.id)).length, each: 3 },
      { label: 'Good class work', count: (all.praise ?? []).filter((p) => p.studentId === person.id).length, each: 2 },
      { label: 'S-Book quiz points', count: quizSummary(person.id, all.quizzes ?? [], all.scoring ?? DEFAULT_SCORING).points, each: 1 },
      posts, liked, commented,
    ]
    : [{ label: 'Doubts solved', count: all.doubts.filter((d) => d.answeredById === person.id).length, each: 10 }, posts];
  const points = parts.reduce((sum, p) => sum + p.count * p.each, 0);
  const league = [...LEAGUES].reverse().find((l) => points >= l.from)!;
  const next = LEAGUES.find((l) => l.from > points);
  return { points, league: league.name, next: next ? { name: next.name, need: next.from - points } : null, parts };
}
