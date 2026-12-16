/**
 * Institutions, their people, timetable, notes, attendance, doubts, marks and classroom reports. One record
 * per institution, kept in the server's database (or in files while developing). Nothing here is shared with
 * Nebula Network: the two never read each other's records.
 */
import { createHmac, randomBytes, randomInt, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  DATE, DOCUMENTS, EVERYONE, POST_KINDS, HAS_PROFILE, INSTITUTION_PATTERN, KINDS, LIMITS, MONITOR_NOTICE_VERSION, ROLES, TIME, basicNotes, clash, classesOn, minutesOf, planKey, reportSignals, standingOf,
  type Application, type Attendance, type ClassReport, type Doubt, type InstitutionKind, type InstitutionView, type Mark, type Monitor, type NoteSource,
  type Period, type Person, type PostKind, type SchoolNote, type StoredPost, type Homework, type Follow, type Profile, type Praise, type SchoolRole, type Syllabus,
} from '../institution';
import { redactPersonal } from '../teaching/safety';
import { textProblem } from './club';
import { StorageUnavailable, type SupabaseDocuments } from './documents';

interface Secret { salt: string; hash: string }
interface StoredPerson extends Person, Secret { at: string; parentConsent?: { granted: boolean; at: string } }
export interface Institution {
  application: Application;
  admin: Secret;
  termStart: string;
  people: StoredPerson[];
  periods: Period[];
  syllabus: Syllabus[];
  plans: Record<string, string>;
  notes: SchoolNote[];
  attendance: Attendance[];
  doubts: Doubt[];
  marks: Mark[];
  reports: ClassReport[];
  /** School Media. Missing on institutions made before it existed. */
  posts?: StoredPost[];
  homework?: Homework[];
  follows?: Follow[];
  praise?: Praise[];
  monitor: Monitor;
  counters: Record<string, number>;
}

const KEPT = { notes: 800, attendance: 4000, doubts: 800, marks: 6000, reports: 1500, plans: 3000, posts: 500, homework: 200, comments: 60, follows: 20000, praise: 6000 } as const;
const SESSION_SECONDS = 12 * 60 * 60;

export interface DocStore<T> {
  transact<R>(key: string, work: (doc: T | null, set: (next: T) => void) => R, write: boolean): Promise<R>;
  keys(): Promise<string[]>;
}

export function databaseDocs<T>(documents: SupabaseDocuments, namespace: string): DocStore<T> {
  return {
    transact: (key, work, write) => documents.transact<{ doc: T | null }, ReturnType<typeof work>>(namespace, key, () => ({ doc: null }), (box) => work(box.doc, (next) => { box.doc = next; }), write),
    keys: () => documents.keys(namespace),
  };
}

/** One file per record. Good for one server on one disk, which is what development is. */
export function fileDocs<T>(dir: string, namespace: string): DocStore<T> {
  let queue: Promise<unknown> = Promise.resolve();
  const file = (key: string) => path.join(dir, namespace, `${key}.json`);
  return {
    transact<R>(key: string, work: (doc: T | null, set: (next: T) => void) => R, write: boolean): Promise<R> {
      const run = queue.then(async () => {
        let doc: T | null = null;
        try { doc = JSON.parse(await readFile(file(key), 'utf8')) as T; } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new StorageUnavailable(); }
        const result = work(doc, (next) => { doc = next; });
        if (write && doc) {
          await mkdir(path.dirname(file(key)), { recursive: true });
          await writeFile(`${file(key)}.new`, JSON.stringify(doc), { mode: 0o600 });
          await rename(`${file(key)}.new`, file(key));
        }
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
    async keys() {
      try { return (await readdir(path.join(dir, namespace))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)); } catch { return []; }
    },
  };
}

export class SchoolError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const hashOf = (password: string, salt: string) => scryptSync(password.normalize('NFC'), salt, 32).toString('base64url');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const secretFor = (password: string): Secret => { const salt = randomBytes(16).toString('base64url'); return { salt, hash: hashOf(password, salt) }; };
const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const WORDS = ['kite', 'lamp', 'moon', 'leaf', 'star', 'boat', 'rain', 'bell', 'seed', 'wave', 'pearl', 'tiger', 'mango', 'river', 'cloud', 'chalk'];
/** A first password to hand over on paper. The person can change it after logging in. */
export const tempPassword = () => `${WORDS[randomInt(WORDS.length)]}-${randomInt(1000, 10000)}`;
const LOGGED_OUT = 'Log in to your institution.';

/** A short text for others in the institution: no phone numbers, links or unkind words. */
function said(text: string, most: number, what = 'Write something first.'): string {
  const words = tidy(text);
  if (!words) throw new SchoolError(what);
  if (words.length > most) throw new SchoolError(`Keep it under ${most} letters.`);
  const problem = textProblem(words, true);
  if (problem) throw new SchoolError(problem);
  return words;
}
const name = (text: string, label = 'a name') => {
  const n = tidy(text).replace(/\n/g, ' ');
  if (n.length < 2 || n.length > LIMITS.name) throw new SchoolError(`Give ${label} (2 to ${LIMITS.name} letters).`);
  if (redactPersonal(n) !== n) throw new SchoolError('Write the name only, without phone numbers or ID numbers.');
  return n;
};
const className = (text: string) => { const c = tidy(text).toUpperCase(); if (!/^[A-Z0-9][A-Z0-9 .-]{0,15}$/.test(c)) throw new SchoolError('Write the class like 8-A or BSc-1.'); return c; };

export interface Session { code: string; person: Person; parent: boolean }
const ADMIN_PERSON = (inst: Institution): Person => ({ id: 'ADMIN', role: 'admin', name: inst.application.contactName });
const PREFIX: Record<Exclude<SchoolRole, 'admin'>, [string, number]> = { hm: ['HM-', 2], teacher: ['T-', 3], student: ['S-', 4] };

export class Institutions {
  constructor(private readonly store: DocStore<Institution>, private readonly secret: string, private readonly askAI?: (system: string, prompt: string) => Promise<string | null>, private readonly newId: () => string = randomUUID) {}

  private read(code: string) { return INSTITUTION_PATTERN.test(code) ? this.store.transact(code, (doc) => doc, false) : Promise.resolve(null); }

  private change<R>(code: string, work: (inst: Institution) => R) {
    return this.store.transact(code, (doc) => {
      if (!doc) throw new SchoolError('No institution has that ID.', 404);
      return work(doc);
    }, true);
  }

  /* ------------------------------------------------------------ Registering and checking */

  async register(input: { name: string; kind: InstitutionKind; city: string; board: string; registration: string; contactName: string; email: string; phone: string; documents: string[]; password: string }, now = new Date()) {
    const email = input.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new SchoolError('Give the institution’s official email address.');
    if (!(input.kind in KINDS)) throw new SchoolError('Choose the kind of institution.');
    const registration = tidy(input.registration);
    if (registration.length < 4 || registration.length > 60) throw new SchoolError('Give the registration, affiliation or UDISE number.');
    const phone = input.phone.replace(/[^\d+]/g, '');
    if (phone.length < 8 || phone.length > 15) throw new SchoolError('Give the office phone number.');
    const documents = DOCUMENTS.filter((d) => input.documents.includes(d));
    if (documents.length < 2) throw new SchoolError('Tick at least the registration certificate and the ID proof you will show us.');
    if (input.password.length < 8) throw new SchoolError('Use a password of 8 letters or more.');
    const application: Application = {
      code: '', name: name(input.name, 'the institution’s name'), kind: input.kind, city: name(input.city, 'the city or town'), board: tidy(input.board).slice(0, 40) || 'Not given',
      registration, contactName: name(input.contactName, 'your name'), email, phone, documents, at: now.toISOString(), status: 'pending',
    };
    for (let tries = 0; tries < 10; tries++) {
      const code = `INS-${randomBytes(6).toString('base64url').toUpperCase().replace(/[^A-Z0-9]/g, '7').slice(0, 6)}`;
      const made = await this.store.transact(code, (doc, set) => {
        if (doc) return false;
        set({
          application: { ...application, code }, admin: secretFor(input.password), termStart: now.toISOString().slice(0, 10), people: [], periods: [], syllabus: [], plans: {},
          notes: [], attendance: [], doubts: [], marks: [], reports: [], posts: [], homework: [], follows: [], monitor: { enabled: false }, counters: {},
        });
        return true;
      }, true);
      if (made) return { code };
    }
    throw new SchoolError('Could not register now. Try again.', 503);
  }

  async applications(): Promise<Application[]> {
    const all = await Promise.all((await this.store.keys()).filter((k) => INSTITUTION_PATTERN.test(k)).map((k) => this.read(k)));
    return all.filter((i): i is Institution => i !== null).map((i) => i.application).sort((a, b) => b.at.localeCompare(a.at));
  }

  /** The site owner's decision after checking the documents. */
  async decide(code: string, status: 'approved' | 'rejected' | 'pending') {
    await this.change(code, (inst) => { inst.application.status = status; });
  }

  /* ------------------------------------------------------------ Logging in */

  private token(code: string, person: { id: string }, secret: Secret, parent: boolean, now = Date.now()) {
    const body = `${code}.${person.id}.${parent ? 'p' : 'm'}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
    return { token: `${body}.${createHmac('sha256', this.secret).update(`school|${body}|${secret.hash}`).digest('base64url')}`, maxAge: SESSION_SECONDS };
  }

  async logIn(code: string, id: string, password: string, parent = false) {
    const institution = code.trim().toUpperCase();
    const who = id.trim().toUpperCase();
    const inst = await this.read(institution);
    const wrong = new SchoolError('That institution ID, your ID and password do not match.', 401);
    if (!inst) throw wrong;
    const secret: Secret | undefined = who === 'ADMIN' ? inst.admin : inst.people.find((p) => p.id === who);
    if (!secret || !same(hashOf(password, secret.salt), secret.hash)) throw wrong;
    if (inst.application.status === 'pending') throw new SchoolError('Your institution is still being verified. We will write to your official email once it is approved.', 403);
    if (inst.application.status === 'rejected') throw new SchoolError('Your institution’s application was not approved. Write to the site’s team.', 403);
    const person = who === 'ADMIN' ? null : inst.people.find((p) => p.id === who)!;
    if (parent && person?.role !== 'student') throw new SchoolError('Parents log in with their child’s student ID and password.', 400);
    return this.token(institution, { id: who }, secret, parent);
  }

  /** Proves a student ID is the caller’s own, so their posts can be shown on the Nebula Network. */
  async shareable(code: string, id: string, password: string) {
    // A parent login works only for a student ID, which is the check needed here.
    await this.logIn(code, id, password, true);
    const inst = (await this.read(code.trim().toUpperCase()))!;
    const person = inst.people.find((p) => p.id === id.trim().toUpperCase())!;
    return { code: code.trim().toUpperCase(), id: person.id, name: person.name, institution: inst.application.name };
  }

  /** One student’s own School Media posts. Nothing once they have left, or if the ID now belongs to someone else. */
  async sharedPosts(link: { code: string; id: string; name: string }) {
    const inst = await this.read(link.code);
    if (!inst || inst.application.status !== 'approved' || !inst.people.some((p) => p.id === link.id && p.name === link.name && p.role === 'student')) return [];
    return (inst.posts ?? []).filter((p) => p.byId === link.id && p.role === 'student').slice(0, 20).map((p) => ({ text: p.text, at: p.at }));
  }

  async who(token: string | undefined, now = Date.now()): Promise<Session> {
    const [code, id, mode, expires, sig] = (token ?? '').split('.');
    const fail = new SchoolError(LOGGED_OUT, 401);
    if (!code || !id || !sig || !['p', 'm'].includes(mode) || Number(expires) * 1000 < now) throw fail;
    const inst = await this.read(code);
    if (!inst || inst.application.status !== 'approved') throw fail;
    const stored = id === 'ADMIN' ? null : inst.people.find((p) => p.id === id);
    const secret = id === 'ADMIN' ? inst.admin : stored;
    if (!secret || !same(sig, createHmac('sha256', this.secret).update(`school|${code}.${id}.${mode}.${expires}|${secret.hash}`).digest('base64url'))) throw fail;
    return { code, person: stored ? strip(stored) : ADMIN_PERSON(inst), parent: mode === 'p' };
  }

  async changePassword(s: Session, old: string, next: string) {
    if (next.length < 8) throw new SchoolError('Use a new password of 8 letters or more.');
    if (s.parent) throw new SchoolError('Only the student can change this password.', 403);
    await this.change(s.code, (inst) => {
      const target: Secret | undefined = s.person.id === 'ADMIN' ? inst.admin : inst.people.find((p) => p.id === s.person.id);
      if (!target || !same(hashOf(old, target.salt), target.hash)) throw new SchoolError('The old password is not right.', 401);
      Object.assign(target, secretFor(next));
    });
  }

  /* ------------------------------------------------------------ Who may do what */

  private static leader(s: Session) { if (s.parent || !['admin', 'hm'].includes(s.person.role)) throw new SchoolError('Only the institution admin or Head Master can do that.', 403); }
  private static staff(s: Session) { if (s.parent || s.person.role === 'student') throw new SchoolError('Only teachers and the Head Master can do that.', 403); }

  /** The classes a teacher teaches, from the timetable and their own class. */
  private static taught(inst: Institution, id: string) {
    return new Set([...inst.periods.filter((p) => p.teacherId === id).map((p) => p.className), ...inst.people.filter((p) => p.id === id && p.className).map((p) => p.className!)]);
  }
  private static mayTeach(inst: Institution, s: Session, cls: string) {
    if (['admin', 'hm'].includes(s.person.role)) return;
    if (s.person.role !== 'teacher' || !Institutions.taught(inst, s.person.id).has(cls)) throw new SchoolError(`You do not teach ${cls}.`, 403);
  }

  /* ------------------------------------------------------------ People */

  /** Gives a teacher, student or Head Master their ID and a first password, shown once. */
  async addPerson(s: Session, input: { role: Exclude<SchoolRole, 'admin'>; name: string; className?: string; subjects?: string[] }) {
    Institutions.leader(s);
    if (input.role === 'hm' && s.person.role !== 'admin') throw new SchoolError('Only the institution admin can add a Head Master.', 403);
    const password = tempPassword();
    const person = await this.change(s.code, (inst) => {
      if (inst.people.length >= LIMITS.people) throw new SchoolError('This institution has the most people allowed.');
      const [prefix, digits] = PREFIX[input.role];
      const n = (inst.counters[input.role] ?? 0) + 1;
      inst.counters[input.role] = n;
      const made: StoredPerson = {
        id: `${prefix}${String(n).padStart(digits, '0')}`, role: input.role, name: name(input.name),
        ...(input.className?.trim() ? { className: className(input.className) } : {}),
        ...(input.subjects?.length ? { subjects: [...new Set(input.subjects.map((x) => name(x, 'a subject')))].slice(0, 8) } : {}),
        ...secretFor(password), at: new Date().toISOString(),
      };
      if (input.role === 'student' && !made.className) throw new SchoolError('Give the student’s class, like 8-A.');
      inst.people.push(made);
      return strip(made);
    });
    return { person, password };
  }

  async resetPassword(s: Session, id: string) {
    Institutions.leader(s);
    const password = tempPassword();
    await this.change(s.code, (inst) => {
      const p = inst.people.find((x) => x.id === id);
      if (!p) throw new SchoolError('No one has that ID.', 404);
      if (p.role === 'hm' && s.person.role !== 'admin') throw new SchoolError('Only the institution admin can do that.', 403);
      Object.assign(p, secretFor(password));
    });
    return { password };
  }

  async removePerson(s: Session, id: string) {
    Institutions.leader(s);
    await this.change(s.code, (inst) => {
      const p = inst.people.find((x) => x.id === id);
      if (!p) throw new SchoolError('No one has that ID.', 404);
      if (p.role === 'hm' && s.person.role !== 'admin') throw new SchoolError('Only the institution admin can do that.', 403);
      inst.people = inst.people.filter((x) => x.id !== id);
      inst.periods = inst.periods.filter((x) => x.teacherId !== id);
      inst.follows = (inst.follows ?? []).filter((f) => f.from !== id && f.to !== id);
    });
  }

  /* ------------------------------------------------------------ Timetable and syllabus */

  async setTerm(s: Session, termStart: string) {
    Institutions.leader(s);
    if (!DATE.test(termStart)) throw new SchoolError('Choose the date the term began.');
    await this.change(s.code, (inst) => { inst.termStart = termStart; });
  }

  async setSyllabus(s: Session, input: { className: string; subject: string; topics: string[] }) {
    Institutions.leader(s);
    const cls = className(input.className);
    const subject = name(input.subject, 'the subject');
    const topics = input.topics.map((t) => tidy(t).replace(/\n/g, ' ')).filter(Boolean).slice(0, LIMITS.topics);
    for (const t of topics) if (t.length > LIMITS.topic) throw new SchoolError(`Keep each topic under ${LIMITS.topic} letters.`);
    const problem = textProblem(topics.join('\n'), true);
    if (problem) throw new SchoolError(problem);
    await this.change(s.code, (inst) => {
      inst.syllabus = [...inst.syllabus.filter((x) => !(x.className === cls && x.subject === subject)), ...(topics.length ? [{ className: cls, subject, topics }] : [])];
    });
  }

  async addPeriod(s: Session, input: Omit<Period, 'id'>) {
    Institutions.leader(s);
    if (!Number.isInteger(input.day) || input.day < 1 || input.day > 6) throw new SchoolError('Choose a day from Monday to Saturday.');
    if (!TIME.test(input.start) || !TIME.test(input.end) || minutesOf(input.end) <= minutesOf(input.start)) throw new SchoolError('Give a start time before the end time.');
    const next = { ...input, className: className(input.className), subject: name(input.subject, 'the subject') };
    return this.change(s.code, (inst) => {
      if (inst.periods.length >= LIMITS.periods) throw new SchoolError('The timetable is full.');
      const teacher = inst.people.find((p) => p.id === next.teacherId);
      if (!teacher || !['teacher', 'hm'].includes(teacher.role)) throw new SchoolError('Choose a teacher.');
      const other = clash(inst.periods, next);
      if (other) throw new SchoolError(`That time clashes with ${other.subject} for ${other.className} (${other.start} to ${other.end}).`, 409);
      const period = { id: this.newId().slice(0, 8), ...next };
      inst.periods.push(period);
      return period;
    });
  }

  async removePeriod(s: Session, id: string) {
    Institutions.leader(s);
    await this.change(s.code, (inst) => { inst.periods = inst.periods.filter((p) => p.id !== id); });
  }

  /** Sets the topic for one class on one date, ahead of the syllabus order. Empty goes back to the syllabus. */
  async planTopic(s: Session, date: string, periodId: string, topic: string) {
    Institutions.staff(s);
    if (!DATE.test(date)) throw new SchoolError('Choose a date.');
    await this.change(s.code, (inst) => {
      const period = inst.periods.find((p) => p.id === periodId);
      if (!period) throw new SchoolError('That class is not in the timetable.', 404);
      if (s.person.role === 'teacher' && period.teacherId !== s.person.id) throw new SchoolError('That is not your class.', 403);
      const key = planKey(date, periodId);
      if (!topic.trim()) { delete inst.plans[key]; return; }
      inst.plans[key] = said(topic, LIMITS.topic).replace(/\n/g, ' ');
      const keys = Object.keys(inst.plans).sort();
      for (const old of keys.slice(0, Math.max(0, keys.length - KEPT.plans))) delete inst.plans[old];
    });
  }

  /* ------------------------------------------------------------ Notes, attendance, doubts, marks */

  async addNote(s: Session, input: { date: string; className: string; subject: string; title: string; text: string }, source: NoteSource = 'teacher') {
    Institutions.staff(s);
    if (!DATE.test(input.date)) throw new SchoolError('Choose a date.');
    const cls = className(input.className);
    const note = { title: said(input.title, LIMITS.topic, 'Give the notes a title.').replace(/\n/g, ' '), text: said(input.text, LIMITS.note) };
    return this.change(s.code, (inst) => {
      Institutions.mayTeach(inst, s, cls);
      const made: SchoolNote = { id: this.newId(), date: input.date, className: cls, subject: name(input.subject, 'the subject'), teacherId: s.person.id, teacherName: s.person.name, ...note, source, at: new Date().toISOString() };
      inst.notes = [made, ...inst.notes].slice(0, KEPT.notes);
      return made;
    });
  }

  async markAttendance(s: Session, input: { date: string; className: string; absent: string[] }) {
    Institutions.staff(s);
    if (!DATE.test(input.date)) throw new SchoolError('Choose a date.');
    const cls = className(input.className);
    await this.change(s.code, (inst) => {
      Institutions.mayTeach(inst, s, cls);
      const students = new Set(inst.people.filter((p) => p.role === 'student' && p.className === cls).map((p) => p.id));
      if (!students.size) throw new SchoolError(`No students are in ${cls} yet.`);
      const register: Attendance = { date: input.date, className: cls, absent: [...new Set(input.absent)].filter((id) => students.has(id)), by: s.person.name, at: new Date().toISOString() };
      inst.attendance = [register, ...inst.attendance.filter((r) => !(r.date === input.date && r.className === cls))].slice(0, KEPT.attendance);
    });
  }

  /** Marks who took part well on a day. Sending the list again for that class and day replaces the marker's own. */
  async praise(s: Session, input: { date: string; className: string; students: string[] }) {
    Institutions.staff(s);
    if (!DATE.test(input.date)) throw new SchoolError('Choose a date.');
    const cls = className(input.className);
    await this.change(s.code, (inst) => {
      Institutions.mayTeach(inst, s, cls);
      const inClass = new Set(inst.people.filter((p) => p.role === 'student' && p.className === cls).map((p) => p.id));
      const rest = (inst.praise ?? []).filter((p) => !(p.date === input.date && p.byId === s.person.id && inClass.has(p.studentId)));
      const taken = new Set(rest.filter((p) => p.date === input.date).map((p) => p.studentId));
      const added = [...new Set(input.students)].filter((id) => inClass.has(id) && !taken.has(id)).map((studentId) => ({ date: input.date, studentId, byId: s.person.id }));
      inst.praise = [...added, ...rest].slice(0, KEPT.praise);
    });
  }

  /** A student asks a teacher of their class, or a teacher asks a student they teach. */
  async askDoubt(s: Session, toId: string, text: string) {
    if (s.parent) throw new SchoolError('Parents cannot send doubts here.', 403);
    const words = said(text, LIMITS.doubt);
    await this.change(s.code, (inst) => {
      const to = toId === EVERYONE ? undefined : inst.people.find((p) => p.id === toId);
      if (!to && toId !== EVERYONE) throw new SchoolError('No one has that ID.', 404);
      let cls: string | undefined;
      if (toId === EVERYONE) {
        cls = s.person.className;
        if (s.person.role !== 'student' || !cls) throw new SchoolError('Only a student can post to Doubt Media.', 403);
        inst.doubts = [{ id: this.newId(), className: cls, fromId: s.person.id, fromName: s.person.name, toId: EVERYONE, toName: 'Everyone', text: words, at: new Date().toISOString() }, ...inst.doubts].slice(0, KEPT.doubts);
        return;
      }
      if (s.person.role === 'student') {
        cls = s.person.className;
        if (!to || !['teacher', 'hm'].includes(to.role) || !cls || !Institutions.taught(inst, to.id).has(cls)) throw new SchoolError('Ask a teacher who teaches your class.', 403);
      } else {
        if (!to || to.role !== 'student' || !to.className) throw new SchoolError('Choose a student.', 400);
        cls = to.className;
        Institutions.mayTeach(inst, s, cls);
      }
      inst.doubts = [{ id: this.newId(), className: cls, fromId: s.person.id, fromName: s.person.name, toId: to!.id, toName: to!.name, text: words, at: new Date().toISOString() }, ...inst.doubts].slice(0, KEPT.doubts);
    });
  }

  async answerDoubt(s: Session, id: string, text: string) {
    if (s.parent) throw new SchoolError('Parents cannot answer doubts here.', 403);
    const words = said(text, LIMITS.note);
    await this.change(s.code, (inst) => {
      const doubt = inst.doubts.find((d) => d.id === id);
      if (!doubt || (doubt.toId !== s.person.id && doubt.toId !== EVERYONE)) throw new SchoolError('That doubt was not sent to you.', 404);
      if (doubt.toId === EVERYONE) {
        Institutions.staff(s);
        Institutions.mayTeach(inst, s, doubt.className);
        if (doubt.answer) throw new SchoolError('That doubt is already answered.', 409);
      }
      doubt.answer = words;
      doubt.answeredAt = new Date().toISOString();
      doubt.answeredById = s.person.id;
      doubt.answeredByName = s.person.name;
    });
  }

  async addMark(s: Session, input: { studentId: string; subject: string; title: string; score: number; outOf: number; remark: string; date: string }) {
    Institutions.staff(s);
    if (!DATE.test(input.date)) throw new SchoolError('Choose a date.');
    if (!(input.outOf > 0 && input.outOf <= 1000) || !(input.score >= 0 && input.score <= input.outOf)) throw new SchoolError('Give a mark between 0 and the total.');
    await this.change(s.code, (inst) => {
      const student = inst.people.find((p) => p.id === input.studentId && p.role === 'student');
      if (!student?.className) throw new SchoolError('Choose a student.');
      Institutions.mayTeach(inst, s, student.className);
      const mark: Mark = {
        id: this.newId(), studentId: student.id, subject: name(input.subject, 'the subject'), title: said(input.title, 80, 'Name the test.').replace(/\n/g, ' '),
        score: Math.round(input.score * 10) / 10, outOf: Math.round(input.outOf * 10) / 10, remark: input.remark.trim() ? said(input.remark, 300) : '', date: input.date, by: s.person.name,
      };
      inst.marks = [mark, ...inst.marks].slice(0, KEPT.marks);
    });
  }

  /* ------------------------------------------------------------ School Media */

  /** A short post everyone in the institution can read: something learnt, something done, or an event. */
  async addPost(s: Session, kind: PostKind, text: string) {
    if (s.parent) throw new SchoolError('Parents can read School Media but not post.', 403);
    if (!(kind in POST_KINDS)) throw new SchoolError('Choose what the post is about.');
    if (kind === 'event') Institutions.staff(s);
    const words = said(text, LIMITS.doubt);
    await this.change(s.code, (inst) => {
      inst.posts = [{ id: this.newId(), kind, text: words, byId: s.person.id, byName: s.person.name, role: s.person.role, at: new Date().toISOString() }, ...(inst.posts ?? [])].slice(0, KEPT.posts);
    });
  }

  /** The writer, a teacher or a leader can take a post down. A teacher cannot remove another adult's post. */
  async removePost(s: Session, id: string) {
    if (s.parent) throw new SchoolError('Parents cannot remove posts.', 403);
    await this.change(s.code, (inst) => {
      const post = (inst.posts ?? []).find((p) => p.id === id);
      if (!post) throw new SchoolError('That post is gone already.', 404);
      const mine = post.byId === s.person.id;
      const leader = s.person.role === 'admin' || s.person.role === 'hm';
      if (!mine && !leader && !(s.person.role === 'teacher' && post.role === 'student')) throw new SchoolError('You cannot remove that post.', 403);
      inst.posts = inst.posts!.filter((p) => p.id !== id);
    });
  }

  /** One like from each person, never on their own post. Sending it again takes it back. */
  async likePost(s: Session, id: string) {
    if (s.parent) throw new SchoolError('Parents can read School Media but not like or comment.', 403);
    await this.change(s.code, (inst) => {
      const post = (inst.posts ?? []).find((p) => p.id === id);
      if (!post) throw new SchoolError('That post is gone.', 404);
      if (post.byId === s.person.id) throw new SchoolError('You cannot like your own post.', 403);
      const likes = post.likes ?? [];
      post.likes = likes.includes(s.person.id) ? likes.filter((x) => x !== s.person.id) : [...likes, s.person.id];
    });
  }

  async addComment(s: Session, id: string, text: string) {
    if (s.parent) throw new SchoolError('Parents can read School Media but not like or comment.', 403);
    const words = said(text, 200);
    await this.change(s.code, (inst) => {
      const post = (inst.posts ?? []).find((p) => p.id === id);
      if (!post) throw new SchoolError('That post is gone.', 404);
      const comments = post.comments ?? [];
      if (comments.filter((c) => c.byId === s.person.id).length >= 5) throw new SchoolError('You have said enough on this post.', 429);
      if (comments.length >= KEPT.comments) throw new SchoolError('This post has the most comments allowed.', 429);
      post.comments = [...comments, { id: this.newId(), text: words, byId: s.person.id, byName: s.person.name, role: s.person.role, at: new Date().toISOString() }];
    });
  }

  /** The writer, a leader, or a teacher for a student's words. */
  async removeComment(s: Session, id: string, comment: string) {
    if (s.parent) throw new SchoolError('Parents cannot remove comments.', 403);
    await this.change(s.code, (inst) => {
      const post = (inst.posts ?? []).find((p) => p.id === id);
      const found = post?.comments?.find((c) => c.id === comment);
      if (!post || !found) throw new SchoolError('That comment is gone already.', 404);
      const leader = s.person.role === 'admin' || s.person.role === 'hm';
      if (found.byId !== s.person.id && !leader && !(s.person.role === 'teacher' && found.role === 'student')) throw new SchoolError('You cannot remove that comment.', 403);
      post.comments = post.comments!.filter((c) => c.id !== comment);
    });
  }

  /* ------------------------------------------------------------ Following */

  /** The ids of everyone whose name this person can already see on a post, a comment or a doubt. */
  private static seen(inst: Institution, s: Session) {
    const posts = inst.posts ?? [];
    const taught = Institutions.taught(inst, s.person.id);
    const doubts = inst.doubts.filter((d) => ['admin', 'hm'].includes(s.person.role) || d.fromId === s.person.id || d.toId === s.person.id || (d.toId === EVERYONE && (s.person.role === 'teacher' ? taught.has(d.className) : d.className === s.person.className)));
    return new Set([
      s.person.id,
      ...posts.map((p) => p.byId), ...posts.flatMap((p) => (p.comments ?? []).map((c) => c.byId)),
      ...doubts.flatMap((d) => [d.fromId, d.answeredById ?? d.toId]),
      ...(inst.follows ?? []).filter((f) => f.from === s.person.id).map((f) => f.to),
    ]);
  }

  async follow(s: Session, to: string, on: boolean) {
    if (s.parent || !HAS_PROFILE.includes(s.person.role)) throw new SchoolError('Only students, teachers and the Head Master can follow.', 403);
    if (to === s.person.id) throw new SchoolError('You cannot follow yourself.', 400);
    await this.change(s.code, (inst) => {
      const person = inst.people.find((p) => p.id === to);
      if (!person || !HAS_PROFILE.includes(person.role) || !Institutions.seen(inst, s).has(to)) throw new SchoolError('No such person.', 404);
      const rest = (inst.follows ?? []).filter((f) => !(f.from === s.person.id && f.to === to));
      inst.follows = on ? [...rest, { from: s.person.id, to }].slice(-KEPT.follows) : rest;
    });
  }

  /** Who may send a photo of the board to be read: staff, at a school that has switched the camera on. */
  async mayReadBoard(s: Session, periodId: string) {
    Institutions.staff(s);
    const inst = await this.read(s.code);
    if (!inst) throw new SchoolError(LOGGED_OUT, 401);
    if (!inst.monitor.enabled || inst.monitor.noticeVersion !== MONITOR_NOTICE_VERSION) throw new SchoolError('The institution has not switched on the classroom camera. The admin or Head Master can do it after reading the notice.', 403);
    const period = inst.periods.find((p) => p.id === periodId);
    if (!period) throw new SchoolError('That class is not in the timetable.', 404);
    if (s.person.role === 'teacher' && period.teacherId !== s.person.id) throw new SchoolError('That is not your class.', 403);
  }

  /* ------------------------------------------------------------ Homework */

  async addHomework(s: Session, input: { className: string; subject: string; text: string; due: string }) {
    Institutions.staff(s);
    if (!DATE.test(input.due)) throw new SchoolError('Choose the date it is due.');
    const cls = className(input.className);
    const text = said(input.text, 600, 'Write the homework.');
    await this.change(s.code, (inst) => {
      Institutions.mayTeach(inst, s, cls);
      inst.homework = [{ id: this.newId(), className: cls, subject: name(input.subject, 'the subject'), text, due: input.due, teacherId: s.person.id, teacherName: s.person.name, at: new Date().toISOString(), submissions: [] }, ...(inst.homework ?? [])].slice(0, KEPT.homework);
    });
  }

  /** A student's answer. Sending again replaces it; the points are counted once. */
  async submitHomework(s: Session, id: string, text: string) {
    if (s.parent || s.person.role !== 'student') throw new SchoolError('Only a student can submit homework.', 403);
    const words = said(text, 1000, 'Write your answer.');
    await this.change(s.code, (inst) => {
      const homework = (inst.homework ?? []).find((h) => h.id === id);
      if (!homework || homework.className !== s.person.className) throw new SchoolError('That homework is not for your class.', 404);
      homework.submissions = [...homework.submissions.filter((x) => x.studentId !== s.person.id), { studentId: s.person.id, studentName: s.person.name, text: words, at: new Date().toISOString() }];
    });
  }

  async removeHomework(s: Session, id: string) {
    Institutions.staff(s);
    await this.change(s.code, (inst) => {
      const homework = (inst.homework ?? []).find((h) => h.id === id);
      if (!homework) throw new SchoolError('That homework is gone already.', 404);
      if (homework.teacherId !== s.person.id && !['admin', 'hm'].includes(s.person.role)) throw new SchoolError('Only its teacher or the Head Master can remove it.', 403);
      inst.homework = inst.homework!.filter((h) => h.id !== id);
    });
  }

  /* ------------------------------------------------------------ Classroom camera (SI-Monitor) */

  /** The institution's own decision to use classroom cameras, after reading the notice. */
  async setMonitor(s: Session, enabled: boolean) {
    Institutions.leader(s);
    await this.change(s.code, (inst) => {
      inst.monitor = enabled ? { enabled, by: s.person.name, at: new Date().toISOString(), noticeVersion: MONITOR_NOTICE_VERSION } : { enabled: false, by: s.person.name, at: new Date().toISOString() };
    });
  }

  /** A parent's yes or no for their child being in view of the classroom camera. */
  async setParentConsent(s: Session, granted: boolean) {
    if (!s.parent) throw new SchoolError('Only a parent can decide this.', 403);
    await this.change(s.code, (inst) => {
      const child = inst.people.find((p) => p.id === s.person.id);
      if (!child) throw new SchoolError('No such student.', 404);
      child.parentConsent = { granted, at: new Date().toISOString() };
    });
  }

  /**
   * Ends a monitored class. The camera picture never reaches the server: the browser sends only numbers it
   * measured (minutes, minutes the teacher was seen) and the board words the teacher confirmed. The server
   * turns those into notes for the students and a report for the Head Master.
   */
  async classReport(s: Session, input: { date: string; periodId: string; minutes: number; presentMinutes: number; boardText: string; awayMinutes?: number }) {
    Institutions.staff(s);
    if (!DATE.test(input.date)) throw new SchoolError('Choose a date.');
    const inst = await this.read(s.code);
    if (!inst) throw new SchoolError(LOGGED_OUT, 401);
    if (!inst.monitor.enabled || inst.monitor.noticeVersion !== MONITOR_NOTICE_VERSION) throw new SchoolError('The institution has not switched on the classroom camera. The admin or Head Master can do it after reading the notice.', 403);
    const period = inst.periods.find((p) => p.id === input.periodId);
    if (!period) throw new SchoolError('That class is not in the timetable.', 404);
    if (s.person.role === 'teacher' && period.teacherId !== s.person.id) throw new SchoolError('That is not your class.', 403);
    const day = classesOn(input.date, { ...inst, people: inst.people }).find((c) => c.periodId === period.id);
    const plannedTopic = day?.topic ?? 'Topic not set yet';
    const board = input.boardText.trim() ? said(input.boardText, LIMITS.note) : '';
    const minutes = Math.max(0, Math.min(600, Math.round(input.minutes)));
    const presentMinutes = Math.max(0, Math.min(minutes, Math.round(input.presentMinutes)));
    const forPeriod = inst.doubts.filter((d) => (d.toId === period.teacherId || d.answeredById === period.teacherId) && d.className === period.className);
    const doubtsAnswered = forPeriod.filter((d) => d.answeredAt?.startsWith(input.date)).length;
    const doubtsWaiting = forPeriod.filter((d) => !d.answer).length;
    const scheduledMinutes = minutesOf(period.end) - minutesOf(period.start);
    const { topicMatch, signals } = reportSignals({ plannedTopic, boardText: board, minutes, scheduledMinutes, presentMinutes, doubtsAnswered, doubtsWaiting, awayMinutes: Math.max(0, Math.min(minutes, Math.round(input.awayMinutes ?? 0))) });

    // Notes for students: the local AI when it runs on this computer, otherwise the board's own lines.
    let made: ClassReport['made'] = 'basic';
    let text = basicNotes(plannedTopic, board);
    if (board && this.askAI) {
      const ai = await this.askAI(
        'You write short, correct class notes for school students in simple English. Use only the board writing given. Use a title line, then 4 to 8 bullet points starting with "• ", then one line "Remember:" with the key idea. No greetings.',
        `Class ${period.className}, subject ${period.subject}, topic "${plannedTopic}".\nBoard writing:\n${board.slice(0, 3000)}`,
      ).catch(() => null);
      // A small local model can run on and repeat itself, so only the first lines are kept.
      const clean = ai ? [...new Set(tidy(ai).split('\n').map((l) => l.trim()).filter(Boolean))].slice(0, 10).join('\n').slice(0, LIMITS.note) : '';
      if (clean && !textProblem(clean, true)) { text = clean; made = 'local-ai'; }
    }
    const summary = `${period.subject} for ${period.className}: planned “${plannedTopic}”. Taught ${minutes} of ${scheduledMinutes} minutes, teacher in view ${presentMinutes} minutes, topic match ${topicMatch}%.`;
    const teacher = inst.people.find((p) => p.id === period.teacherId);
    return this.change(s.code, (live) => {
      const report: ClassReport = {
        id: this.newId(), date: input.date, periodId: period.id, teacherId: period.teacherId, teacherName: teacher?.name ?? s.person.name, className: period.className, subject: period.subject,
        plannedTopic, minutes, scheduledMinutes, presentMinutes, topicMatch, doubtsAnswered, signals, summary, made, at: new Date().toISOString(),
      };
      live.reports = [report, ...live.reports.filter((r) => !(r.date === report.date && r.periodId === report.periodId))].slice(0, KEPT.reports);
      if (board) {
        const note: SchoolNote = {
          id: this.newId(), date: input.date, className: period.className, subject: period.subject, teacherId: period.teacherId, teacherName: report.teacherName,
          title: `${plannedTopic} (class notes)`, text, source: made === 'local-ai' ? 'camera-ai' : 'camera-basic', at: report.at,
        };
        live.notes = [note, ...live.notes.filter((n) => !(n.date === note.date && n.className === note.className && n.subject === note.subject && n.source !== 'teacher'))].slice(0, KEPT.notes);
      }
      return report;
    });
  }

  /* ------------------------------------------------------------ The student's assistant */

  /** Answers a student's question with their own timetable, notes, attendance and marks. Only ever the local AI. */
  async assistant(s: Session, question: string, today: string): Promise<{ answer: string; made: 'local-ai' | 'basic' }> {
    if (s.person.role !== 'student') throw new SchoolError('The assistant is for students.', 403);
    const asked = said(question, 400);
    const view = await this.view(s);
    const cls = s.person.className ?? '';
    const todays = classesOn(today, { ...view, termStart: view.institution.termStart });
    const mine = todays.filter((c) => c.className === cls);
    const notes = view.notes.slice(0, 6).map((n) => `${n.date} ${n.subject}: ${n.title}`).join('\n');
    const absent = view.attendance.filter((a) => a.absent.includes(s.person.id)).length;
    const marks = view.marks.slice(0, 8).map((m) => `${m.subject} ${m.title}: ${m.score}/${m.outOf}`).join('\n');
    const records = `Student class ${cls}. Today (${today}): ${mine.map((c) => `${c.start} ${c.subject} – ${c.topic}`).join('; ') || 'no classes'}.\nRecent notes:\n${notes || 'none'}\nDays absent: ${absent} of ${view.attendance.length} marked.\nMarks:\n${marks || 'none yet'}`;
    if (this.askAI) {
      const ai = await this.askAI('You are a kind study assistant for one school student. Answer in simple English in under 120 words. Use the student records given when they help. If you do not know, say so and suggest asking the teacher.', `${records}\n\nQuestion: ${asked}`).catch(() => null);
      const clean = ai ? tidy(ai).slice(0, 1500) : '';
      if (clean && !textProblem(clean, true)) return { answer: clean, made: 'local-ai' };
    }
    const lower = asked.toLowerCase();
    if (/today|class|period|timetable|schedule/.test(lower)) return { answer: mine.length ? `Today you have: ${mine.map((c) => `${c.start} ${c.subject} (${c.topic})`).join(', ')}.` : 'You have no classes today.', made: 'basic' };
    if (/attend|absent|present/.test(lower)) return { answer: `You were absent on ${absent} of ${view.attendance.length} days marked.`, made: 'basic' };
    if (/mark|score|test|grade/.test(lower)) return { answer: marks ? `Your recent marks:\n${marks}` : 'No marks are recorded yet.', made: 'basic' };
    if (/note/.test(lower)) return { answer: notes ? `Your latest notes:\n${notes}` : 'No notes yet.', made: 'basic' };
    return { answer: 'The AI assistant is not running right now. I can tell you about today’s classes, your notes, attendance or marks. For a subject doubt, use “Ask a doubt” to ask your teacher.', made: 'basic' };
  }

  /* ------------------------------------------------------------ What each person sees */

  private static record(inst: Institution) {
    return { doubts: inst.doubts, posts: inst.posts ?? [], attendance: inst.attendance, homework: inst.homework ?? [], praise: inst.praise ?? [] };
  }

  /** Leaders see all of it, a teacher their own, a student their class's with only their own answer. */
  private static homeworkFor(inst: Institution, s: Session): Homework[] {
    const all = inst.homework ?? [];
    if (!s.parent && ['admin', 'hm'].includes(s.person.role)) return all;
    if (!s.parent && s.person.role === 'teacher') return all.filter((h) => h.teacherId === s.person.id);
    return all.filter((h) => h.className === s.person.className).map((h) => ({ ...h, submissions: h.submissions.filter((x) => x.studentId === s.person.id) }));
  }

  private static profiles(inst: Institution, s: Session): Profile[] {
    const seen = Institutions.seen(inst, s);
    const record = Institutions.record(inst);
    const follows = inst.follows ?? [];
    return inst.people.filter((p) => seen.has(p.id) && HAS_PROFILE.includes(p.role)).map((p) => {
      const standing = standingOf(strip(p), record)!;
      return {
        id: p.id, name: p.name, role: p.role, ...(p.className ? { className: p.className } : {}), points: standing.points, league: standing.league,
        followers: follows.filter((f) => f.to === p.id).length, following: follows.filter((f) => f.from === p.id).length,
        followed: !s.parent && follows.some((f) => f.from === s.person.id && f.to === p.id),
      };
    });
  }

  async view(s: Session, localAI = false): Promise<InstitutionView> {
    const inst = await this.read(s.code);
    if (!inst) throw new SchoolError(LOGGED_OUT, 401);
    const role = s.person.role;
    const leader = !s.parent && (role === 'admin' || role === 'hm');
    const people = inst.people.map(strip);
    const classes = [...new Set([...people.filter((p) => p.className).map((p) => p.className!), ...inst.periods.map((p) => p.className)])].sort();
    let visible = { people, periods: inst.periods, notes: inst.notes, attendance: inst.attendance, doubts: inst.doubts, marks: inst.marks, reports: inst.reports as ClassReport[] };
    if (!leader) {
      const mine = role === 'teacher' && !s.parent ? Institutions.taught(inst, s.person.id) : new Set([s.person.className ?? '']);
      const student = role === 'student';
      visible = {
        // Students and parents see the names of teachers only; teachers also see the students they teach.
        people: people.filter((p) => p.id === s.person.id || ['teacher', 'hm'].includes(p.role) || (!student && p.role === 'student' && mine.has(p.className ?? ''))),
        periods: inst.periods.filter((p) => mine.has(p.className) || p.teacherId === s.person.id),
        notes: inst.notes.filter((n) => mine.has(n.className)),
        attendance: inst.attendance.filter((a) => mine.has(a.className)).map((a) => (student ? { ...a, absent: a.absent.filter((id) => id === s.person.id) } : a)),
        // Open doubts reach the whole class and its teachers. Parents see only their own child's.
        doubts: inst.doubts.filter((d) => d.fromId === s.person.id || d.toId === s.person.id || (!s.parent && d.toId === EVERYONE && mine.has(d.className))),
        marks: inst.marks.filter((m) => (student ? m.studentId === s.person.id : mine.has(people.find((p) => p.id === m.studentId)?.className ?? ''))),
        // Reports about teachers are for the Head Master, and a teacher's own.
        reports: role === 'teacher' && !s.parent ? inst.reports.filter((r) => r.teacherId === s.person.id) : [],
      };
    }
    const cameraConsent = inst.people.filter((p) => p.role === 'student' && p.parentConsent?.granted && (leader || visible.people.some((v) => v.id === p.id))).map((p) => p.id);
    return {
      institution: { code: inst.application.code, name: inst.application.name, kind: inst.application.kind, city: inst.application.city, termStart: inst.termStart },
      // The admin sees what was sent for verification.
      ...(role === 'admin' && !s.parent ? { application: inst.application } : {}),
      me: { ...s.person, parent: s.parent }, monitor: inst.monitor, classes, syllabus: inst.syllabus, plans: inst.plans, cameraConsent, localAI, ...visible,
      posts: (inst.posts ?? []).map(({ likes = [], comments = [], ...p }) => ({ ...p, likes: likes.length, liked: !s.parent && likes.includes(s.person.id), comments })),
      homework: Institutions.homeworkFor(inst, s),
      // Students and parents see their own marks only; staff see the marks they gave.
      praise: (inst.praise ?? []).filter((p) => (!s.parent && (role === 'admin' || role === 'hm')) || (!s.parent && role === 'teacher' ? p.byId === s.person.id : p.studentId === s.person.id)),
      profiles: Institutions.profiles(inst, s),
      // Worked out from the whole record, so it is the same whoever asks.
      standing: standingOf(s.person, Institutions.record(inst)),
    };
  }
}

function strip(p: StoredPerson): Person {
  return { id: p.id, role: p.role, name: p.name, ...(p.className ? { className: p.className } : {}), ...(p.subjects ? { subjects: p.subjects } : {}) };
}

export const roleName = (role: SchoolRole) => ROLES[role];
