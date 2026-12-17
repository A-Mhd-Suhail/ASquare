/** Accounts, posts, projects and certificates of Nebula Network, kept in the server's database (or in files while developing). */
import { createHash, createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  AVATARS, EXAM_PASS, EXAM_QUESTIONS, MOST_SKILLS, PROJECT_LANGUAGES, PROJECT_LIMITS, SKILLS, TEXT_LIMITS, levelOf, nebulaScore,
  type Certificate, type ClubView, type Earned, type Exam, type ExamResult, type FeedItem, type Friend, type Message, type NoteKind, type PostKind, type Project,
} from '../club';
import type { AdminOverview, AdminReport } from '../admin';
import { ORG, type GuardianView, type Interest, type InterestKind, type OrgDetails, type OrgKind, type Role, type SchoolLink, type TalentPost, type ScoutAccount, type ScoutView, type Talent } from '../talent';
import { matchPeers, type Connection } from '../matching';
import { SKILL_ID, buildSkillCard, makeSkillId, normaliseSkillId, skillKey, type SkillCard } from '../skillcard';
import { courseById, type CourseId } from '../courses';
import { findTopic } from '../curriculum';
import { redactPersonal, screenQuestion } from '../teaching/safety';
import { StorageUnavailable, type SupabaseDocuments } from './documents';
import { EXAMS } from './exams';

interface StoredComment { id: string; by: string; avatar: string; text: string; at: string; reports: string[] }
interface StoredPost { id: string; kind: PostKind; text: string; project?: Project; at: string; likes: string[]; comments: StoredComment[]; reports: string[]; hidden?: boolean }
interface StoredNote { id: string; kind: NoteKind; by: string; avatar: string; at: string; read?: boolean }
export interface Member {
  username: string; avatar: string; salt: string; hash: string; skills: string[];
  friends: string[]; incoming: string[]; outgoing: string[]; blocked: string[];
  streak: number; lessons: number; posts: StoredPost[]; certificates: Certificate[]; examsTaken: string[];
  notes: StoredNote[]; seenAt: string; canChat: boolean; suspended?: boolean;
  /** A parent switched this on: recruiters may see certificates, projects and score. */
  listed?: boolean; interests?: Interest[];
  /** A parent switched this on: verified sponsors may see the same things and offer support. */
  sponsorable?: boolean;
  /** Recruiters and investors may also read their posts, and their own posts at a school. */
  showPosts?: boolean; school?: SchoolLink;
  /** Skill Bank ID, made the first time the student opens their Skill Card. */
  skillId?: string;
  /** The student chose to let anyone with the ID see the Skill Card (needs a parent's listing too). */
  skillPublic?: boolean;
  /** Nebula Global: the student says they want to collaborate, and on what. Off until they switch it on. */
  collab?: { open: boolean; interests: string[]; goals: string };
}
export interface Scout extends Partial<OrgDetails> { id: string; email: string; company: string; person: string; salt: string; hash: string; at: string; approved: boolean; kind?: OrgKind; roles?: Role[] }
interface StoredMessage { id: string; by: string; text: string; at: string }
type Slot = { member: Member | null; chat?: StoredMessage[]; reportedBy?: string[]; scout?: Scout; /** For a Skill Bank ID: the member it belongs to. */ skillOf?: string };

const KEPT_POSTS = 60;
const KEPT_COMMENTS = 50;
const KEPT_MESSAGES = 200;
const KEPT_NOTES = 40;
const MOST_FRIENDS = 100;
const SESSION_SECONDS = 30 * 24 * 60 * 60;
const EXAM_SECONDS = 30 * 60;
/** Something this many students report is hidden from everyone but its maker. */
const HIDE_AT = 2;

export interface ClubStore {
  transact<R>(key: string, work: (slot: Slot) => R, write: boolean): Promise<R>;
  remove(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export const databaseStore = (documents: SupabaseDocuments): ClubStore => ({
  transact: (key, work, write) => documents.transact<Slot, ReturnType<typeof work>>('club', key, () => ({ member: null }), work, write),
  remove: (key) => documents.remove('club', key),
  keys: () => documents.keys('club'),
});

/** One file per member or conversation. Good for one server on one disk, which is what development is. */
export function fileStore(dir: string): ClubStore {
  let queue: Promise<unknown> = Promise.resolve();
  const file = (key: string) => path.join(dir, 'club', `${key}.json`);
  return {
    transact<R>(key: string, work: (slot: Slot) => R, write: boolean): Promise<R> {
      const run = queue.then(async () => {
        let slot: Slot = { member: null };
        try { slot = JSON.parse(await readFile(file(key), 'utf8')) as Slot; } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new StorageUnavailable(); }
        const result = work(slot);
        if (write) {
          await mkdir(path.dirname(file(key)), { recursive: true });
          await writeFile(`${file(key)}.new`, JSON.stringify(slot));
          await rename(`${file(key)}.new`, file(key));
        }
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
    remove: (key) => rm(file(key), { force: true }),
    async keys() {
      try { return (await readdir(path.join(dir, 'club'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)); } catch { return []; }
    },
  };
}

export class ClubError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const keyOf = (username: string) => username.toLowerCase();
const hashOf = (password: string, salt: string) => scryptSync(password.normalize('NFC'), salt, 32).toString('base64url');
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const LOGGED_OUT = 'Log in to Nebula Network.';

const UNKIND = /\b(f+u+c+k\w*|sh[i1]t\w*|bitch\w*|bastard|asshole|slut|whore|idiot|stupid|moron|loser|ugly|hate you)\b/i;
const LINK = /https?:\/\/|\bwww\.|\b[a-z0-9-]+\.(com|in|net|org|io|me|app)\b/i;

/** Why words a student typed may not be shown to other students, if they may not. */
export function textProblem(text: string, isCode = false): string | null {
  if (redactPersonal(text) !== text) return 'Remove phone numbers, email addresses, home addresses and ID numbers.';
  if (LINK.test(text)) return 'Web links are not allowed.';
  if (UNKIND.test(text)) return 'Use kind words only.';
  // Program code says "kill" and "die" for ordinary things, so it is only held to the rules above.
  if (!isCode && screenQuestion(text, 'c10').action !== 'allow') return 'That is not something to share here.';
  return null;
}

/** Signed with the password's hash too, so a new account under an old name never inherits a session. */
const signature = (secret: string, body: string, member: Member) => createHmac('sha256', secret).update(`club|${body}|${member.hash}`).digest('base64url');
export const sessionToken = (secret: string, member: Member, now = Date.now()) => {
  const body = `${keyOf(member.username)}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
  return { token: `${body}.${signature(secret, body, member)}`, maxAge: SESSION_SECONDS };
};

const shown = <T extends { reports: string[]; hidden?: boolean }>(item: T) => !item.hidden && item.reports.length < HIDE_AT;
const earnedBy = (m: Member): Earned => ({
  streak: m.streak, lessons: m.lessons, certificates: m.certificates.length, projects: m.posts.filter((p) => p.kind === 'project' && shown(p)).length,
  cheers: m.posts.reduce((sum, p) => sum + p.likes.length, 0),
});
/** A member saved by an earlier version may lack the newer fields. */
const full = (m: Member): Member => ({
  ...m, skills: m.skills ?? [], friends: m.friends ?? [], incoming: m.incoming ?? [], outgoing: m.outgoing ?? [], blocked: m.blocked ?? [],
  streak: m.streak ?? 0, lessons: m.lessons ?? 0, posts: (m.posts ?? []).filter((p) => p.kind), certificates: m.certificates ?? [], examsTaken: m.examsTaken ?? [],
  notes: m.notes ?? [], seenAt: m.seenAt ?? '', canChat: m.canChat ?? true, listed: m.listed ?? false, interests: m.interests ?? [], sponsorable: m.sponsorable ?? false,
});
const without = (list: string[], key: string) => list.filter((k) => k !== key);
const withOne = (list: string[], key: string) => [...without(list, key), key];
const chatKey = (a: string, b: string) => `dm-${[a, b].sort().join('-')}`;
/** Recruiters keep the key they always had; a sponsor with the same email is a separate account. */
const scoutKey = (email: string, kind: OrgKind = 'recruiter') => `scout-${createHash('sha256').update(`${kind === 'sponsor' ? 'sponsor:' : ''}${email.trim().toLowerCase()}`).digest('hex').slice(0, 32)}`;
const tidy = (text: string) => text.replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();

/** Words to be shown to another student, or the reason they may not be. */
function accepted(text: string, most: number): string {
  const said = tidy(text);
  if (!said) throw new ClubError('Write something first.');
  if (said.length > most) throw new ClubError(`Keep it under ${most} letters.`);
  const problem = textProblem(said);
  if (problem) throw new ClubError(problem);
  return said;
}

export class Club {
  constructor(private readonly store: ClubStore, private readonly secret: string) {}

  private read(key: string) { return this.store.transact(key, (slot) => (slot.member ? full(slot.member) : null), false); }

  private change<R>(key: string, work: (current: Member) => R, gone = new ClubError(LOGGED_OUT, 401)) {
    return this.store.transact(key, (slot) => {
      if (!slot.member) throw gone;
      slot.member = full(slot.member);
      return work(slot.member);
    }, true);
  }

  private mine<R>(member: Member, work: (m: Member) => R) { return this.change(keyOf(member.username), work); }

  private note(m: Member, kind: NoteKind, from: Member) {
    const by = from.username;
    // One line for each person and kind, so ten messages are one alert.
    m.notes = [{ id: randomUUID(), kind, by, avatar: from.avatar, at: new Date().toISOString() }, ...m.notes.filter((n) => !(n.kind === kind && n.by === by))].slice(0, KEPT_NOTES);
  }

  async join(username: string, password: string, avatar: string, canChat = true) {
    const salt = randomBytes(16).toString('base64url');
    const member = full({ username, avatar: (AVATARS as readonly string[]).includes(avatar) ? avatar : AVATARS[0], salt, hash: hashOf(password, salt), canChat } as Member);
    const made = await this.store.transact(keyOf(username), (slot) => {
      if (slot.member) return false;
      slot.member = member;
      return true;
    }, true);
    if (!made) throw new ClubError('That username is taken. Try another.', 409);
    return sessionToken(this.secret, member);
  }

  async logIn(username: string, password: string) {
    const member = await this.read(keyOf(username));
    if (!member || !same(hashOf(password, member.salt), member.hash)) throw new ClubError('That username and password do not match.', 401);
    if (member.suspended) throw new ClubError('This profile is paused. Ask a parent to write to the app’s team.', 403);
    return sessionToken(this.secret, member);
  }

  /** The member a session cookie belongs to. */
  async who(token: string | undefined, now = Date.now()): Promise<Member> {
    const [key, expires, sig] = (token ?? '').split('.');
    const fail = new ClubError(LOGGED_OUT, 401);
    if (!key || !sig || !/^[a-z0-9_]{3,20}$/.test(key) || Number(expires) * 1000 < now) throw fail;
    const member = await this.read(key);
    if (!member || member.suspended || !same(sig, signature(this.secret, `${key}.${expires}`, member))) throw fail;
    return member;
  }

  /** The streak and lessons are counted on the student's device, so they are only taken up to what is possible. */
  async sync(member: Member, streak: number, lessons: number) {
    const whole = (n: number, most: number) => Math.max(0, Math.min(most, Math.floor(n) || 0));
    await this.mine(member, (m) => { m.streak = whole(streak, 3650); m.lessons = Math.max(m.lessons, whole(lessons, 5000)); });
  }

  setSkills(member: Member, skills: string[]) {
    return this.mine(member, (m) => { m.skills = [...new Set(skills.filter((s) => (SKILLS as readonly string[]).includes(s)))].slice(0, MOST_SKILLS); });
  }

  seen(member: Member) { return this.mine(member, (m) => { m.seenAt = new Date().toISOString(); }); }

  /* ------------------------------------------------------------ Connecting */

  private async other(member: Member, username: string) {
    const key = keyOf(username);
    if (key === keyOf(member.username)) throw new ClubError('That is you.');
    const them = /^[a-z0-9_]{3,20}$/.test(key) ? await this.read(key) : null;
    // Someone who blocked you looks the same as nobody, so a block is never announced.
    if (!them || them.suspended || them.blocked.includes(keyOf(member.username))) throw new ClubError('No member has that username. Check the spelling.', 404);
    return { key, them };
  }

  /** Asks to connect. If they have already asked you, you are connected. */
  async connect(member: Member, username: string) {
    const { key, them } = await this.other(member, username);
    const mine = keyOf(member.username);
    if (member.friends.includes(key)) throw new ClubError('You are already connected.');
    if (member.blocked.includes(key)) throw new ClubError('Unblock them first.');
    if (member.friends.length >= MOST_FRIENDS || them.friends.length >= MOST_FRIENDS) throw new ClubError('One of you has the most connections allowed.');
    const accept = member.incoming.includes(key);
    await this.mine(member, (m) => {
      if (accept) { m.friends = withOne(m.friends, key); m.incoming = without(m.incoming, key); }
      else m.outgoing = withOne(m.outgoing, key);
    });
    await this.change(key, (m) => {
      if (accept) { m.friends = withOne(m.friends, mine); m.outgoing = without(m.outgoing, mine); this.note(m, 'accepted', member); }
      else { m.incoming = withOne(m.incoming, mine).slice(-MOST_FRIENDS); this.note(m, 'request', member); }
    });
  }

  /** Ends a connection or a request, from either side. */
  async disconnect(member: Member, username: string) {
    const key = keyOf(username);
    const mine = keyOf(member.username);
    const cut = (m: Member, k: string) => { m.friends = without(m.friends, k); m.incoming = without(m.incoming, k); m.outgoing = without(m.outgoing, k); m.notes = m.notes.filter((n) => n.by.toLowerCase() !== k); };
    await this.mine(member, (m) => cut(m, key));
    if (await this.read(key)) await this.change(key, (m) => cut(m, mine));
  }

  async block(member: Member, username: string) {
    const key = keyOf(username);
    if (key === keyOf(member.username)) throw new ClubError('That is you.');
    await this.disconnect(member, username);
    await this.mine(member, (m) => { m.blocked = withOne(m.blocked, key); });
  }

  unblock(member: Member, username: string) { return this.mine(member, (m) => { m.blocked = without(m.blocked, keyOf(username)); }); }

  /** The key of someone whose things you may see and answer: yourself or a connection. */
  private friendKey(member: Member, author: string) {
    const key = keyOf(author);
    if (key !== keyOf(member.username) && !member.friends.includes(key)) throw new ClubError('Connect with them first.', 403);
    return key;
  }

  /* ------------------------------------------------------------ Posts */

  private add(m: Member, kind: PostKind, text: string, now: Date, project?: Project) {
    m.posts = [{ id: randomUUID(), kind, text, project, at: now.toISOString(), likes: [], comments: [], reports: [] }, ...m.posts].slice(0, KEPT_POSTS);
  }

  async post(member: Member, kind: 'thought' | 'lesson' | 'streak', text: string, now = new Date()) {
    await this.mine(member, (m) => {
      if (kind === 'thought') return this.add(m, kind, accepted(text, TEXT_LIMITS.post), now);
      if (kind === 'streak') {
        if (m.streak < 1) throw new ClubError('Play one game first to start your streak.');
        return this.add(m, kind, `On a ${m.streak} day streak.`, now);
      }
      const topic = findTopic(text);
      if (!topic) throw new ClubError('Choose a lesson you have completed.');
      this.add(m, kind, `Completed the lesson “${topic.title}”.`, now);
    });
  }

  async shareProject(member: Member, input: { title: string; about: string; language: string; code: string }, now = new Date()) {
    const title = input.title.trim();
    const about = tidy(input.about);
    const code = input.code.replace(/\r\n?/g, '\n').trimEnd();
    if (title.length < 3 || about.length < 10) throw new ClubError('Give your project a name and say in a sentence what it does.');
    if (title.length > PROJECT_LIMITS.title || about.length > PROJECT_LIMITS.about || code.length > PROJECT_LIMITS.code) throw new ClubError('That is too long.');
    if (!(PROJECT_LANGUAGES as readonly string[]).includes(input.language)) throw new ClubError('Choose what it is made with.');
    const problem = textProblem(`${title}\n${about}`) ?? textProblem(code, true);
    if (problem) throw new ClubError(problem);
    await this.mine(member, (m) => {
      if (m.posts.filter((p) => p.kind === 'project').length >= PROJECT_LIMITS.kept) throw new ClubError(`You can keep ${PROJECT_LIMITS.kept} projects. Delete one first.`);
      this.add(m, 'project', '', now, { title, about, language: input.language, code });
    });
  }

  deletePost(member: Member, id: string) { return this.mine(member, (m) => { m.posts = m.posts.filter((p) => p.id !== id); }); }

  private async onPost(member: Member, author: string, id: string, work: (post: StoredPost, owner: Member) => void) {
    const gone = new ClubError('That post is gone.', 404);
    await this.change(this.friendKey(member, author), (owner) => {
      const post = owner.posts.find((p) => p.id === id);
      if (!post) throw gone;
      work(post, owner);
    }, gone);
  }

  /** Pressing like again takes it back. */
  like(member: Member, author: string, id: string) {
    const mine = keyOf(member.username);
    return this.onPost(member, author, id, (post, owner) => {
      if (post.likes.includes(mine)) post.likes = without(post.likes, mine);
      else {
        post.likes = [...post.likes, mine].slice(-200);
        if (keyOf(owner.username) !== mine) this.note(owner, 'like', member);
      }
    });
  }

  async comment(member: Member, author: string, id: string, text: string) {
    const said = accepted(text, TEXT_LIMITS.comment);
    await this.onPost(member, author, id, (post, owner) => {
      post.comments = [...post.comments, { id: randomUUID(), by: member.username, avatar: member.avatar, text: said, at: new Date().toISOString(), reports: [] }].slice(-KEPT_COMMENTS);
      if (keyOf(owner.username) !== keyOf(member.username)) this.note(owner, 'comment', member);
    });
  }

  /** Your own comment, or any comment under your own post. */
  deleteComment(member: Member, author: string, id: string, comment: string) {
    const mine = keyOf(member.username);
    return this.onPost(member, author, id, (post, owner) => {
      post.comments = post.comments.filter((c) => !(c.id === comment && (keyOf(c.by) === mine || keyOf(owner.username) === mine)));
    });
  }

  report(member: Member, author: string, id: string, comment?: string) {
    const mine = keyOf(member.username);
    return this.onPost(member, author, id, (post) => {
      const item = comment ? post.comments.find((c) => c.id === comment) : post;
      if (item && !item.reports.includes(mine)) item.reports.push(mine);
    });
  }

  /* ------------------------------------------------------------ Chat */

  private async partner(member: Member, username: string) {
    const key = this.friendKey(member, username);
    if (key === keyOf(member.username)) throw new ClubError('That is you.');
    const them = await this.read(key);
    if (!them) throw new ClubError('They have left the Nebula Network.', 404);
    if (!member.canChat || !them.canChat) throw new ClubError(member.canChat ? 'Chat is switched off for them.' : 'Chat is switched off for your profile.', 403);
    return { key, them };
  }

  async chat(member: Member, username: string): Promise<Message[]> {
    const { key } = await this.partner(member, username);
    const mine = keyOf(member.username);
    const messages = await this.store.transact(chatKey(mine, key), (slot) => slot.chat ?? [], false);
    // Opening a chat reads its alert.
    const waiting = (n: StoredNote) => n.kind === 'message' && keyOf(n.by) === key && !n.read;
    if (member.notes.some(waiting)) await this.mine(member, (m) => { for (const n of m.notes) if (waiting(n)) n.read = true; });
    return messages.map((m) => ({ id: m.id, mine: m.by === mine, text: m.text, at: m.at }));
  }

  async message(member: Member, username: string, text: string) {
    const said = accepted(text, TEXT_LIMITS.message);
    const { key } = await this.partner(member, username);
    const mine = keyOf(member.username);
    await this.store.transact(chatKey(mine, key), (slot) => {
      slot.chat = [...(slot.chat ?? []), { id: randomUUID(), by: mine, text: said, at: new Date().toISOString() }].slice(-KEPT_MESSAGES);
    }, true);
    await this.change(key, (m) => this.note(m, 'message', member));
  }

  async reportChat(member: Member, username: string) {
    const key = this.friendKey(member, username);
    const mine = keyOf(member.username);
    await this.store.transact(chatKey(mine, key), (slot) => { slot.reportedBy = withOne(slot.reportedBy ?? [], mine); }, true);
  }

  /** The questions of a sitting follow from its code alone, so nothing about the answers leaves the server. */
  private paper(course: CourseId, nonce: string) {
    let drawn = 0;
    const pick = (below: number) => createHmac('sha256', this.secret).update(`exam|${course}|${nonce}|${drawn++}`).digest().readUInt32BE(0) % below;
    const shuffle = <T,>(list: T[]) => { for (let i = list.length - 1; i > 0; i--) { const j = pick(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
    return shuffle([...EXAMS[course]]).slice(0, EXAM_QUESTIONS).map(([question, right, ...wrong]) => {
      const choices = shuffle([right, ...wrong]);
      return { question, choices, answer: choices.indexOf(right) };
    });
  }

  private examSign(member: Member, course: CourseId, nonce: string, expires: string) {
    return createHmac('sha256', this.secret).update(`sitting|${keyOf(member.username)}|${course}|${nonce}|${expires}`).digest('base64url');
  }

  exam(member: Member, course: CourseId, now = Date.now()): Exam {
    const nonce = randomBytes(12).toString('base64url');
    const expires = String(Math.floor(now / 1000) + EXAM_SECONDS);
    return {
      token: `${course}.${nonce}.${expires}.${this.examSign(member, course, nonce, expires)}`,
      title: courseById(course)!.title,
      questions: this.paper(course, nonce).map(({ question, choices }) => ({ question, choices })),
    };
  }

  async submit(member: Member, token: string, answers: number[], now = new Date()): Promise<ExamResult> {
    const [id, nonce, expires, sig] = token.split('.');
    const course = courseById(id);
    if (!course || !nonce || !sig || !same(sig, this.examSign(member, course.id, nonce, expires))) throw new ClubError('Start the exam again.');
    if (Number(expires) * 1000 < now.getTime()) throw new ClubError('The time for this exam is over. Start again.');
    const paper = this.paper(course.id, nonce);
    const right = paper.filter((q, i) => answers[i] === q.answer).length;
    const passed = right >= EXAM_PASS;
    return this.change(keyOf(member.username), (m) => {
      // A sitting is marked once, so the score cannot be used to find the answers one by one.
      if (m.examsTaken.includes(nonce)) throw new ClubError('This exam is already marked. Start a new one.');
      m.examsTaken = [...m.examsTaken, nonce].slice(-50);
      const old = m.certificates.find((c) => c.course === course.id);
      if (!passed) return { passed, right, total: paper.length, certificate: old };
      if (old) return { passed, right, total: paper.length, certificate: old };
      const certificate: Certificate = { id: `NEB-${randomBytes(5).toString('hex').toUpperCase()}`, course: course.id, title: course.title, right, total: paper.length, at: now.toISOString() };
      m.certificates = [...m.certificates, certificate];
      this.add(m, 'certificate', `Earned the Nebula certificate in ${course.title}.`, now);
      return { passed, right, total: paper.length, certificate };
    });
  }

  async view(member: Member): Promise<ClubView> {
    const mine = keyOf(member.username);
    const me = (await this.read(mine)) ?? member;
    const people = async (keys: string[]) => (await Promise.all(keys.map((k) => this.read(k)))).filter((m): m is Member => m !== null && !m.suspended);
    const others = await people(me.friends);
    const feed: FeedItem[] = [me, ...others].flatMap((m) => {
      const own = keyOf(m.username) === mine;
      return m.posts.filter((p) => own || (shown(p) && !p.reports.includes(mine))).map((p) => ({
        id: p.id, by: m.username, avatar: m.avatar, at: p.at, kind: p.kind, text: p.text, project: p.project,
        likes: p.likes.length, liked: p.likes.includes(mine), mine: own,
        comments: p.comments.filter((c) => shown(c) && !c.reports.includes(mine) && !me.blocked.includes(keyOf(c.by)))
          .map((c) => ({ id: c.id, by: c.by, avatar: c.avatar, text: c.text, at: c.at, mine: keyOf(c.by) === mine })),
      }));
    }).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 80);
    const friends: Friend[] = others
      .map((m) => ({ username: m.username, avatar: m.avatar, score: nebulaScore(earnedBy(m)), skills: m.skills, streak: m.streak, certificates: m.certificates.map((c) => c.title) }))
      .sort((a, b) => b.score - a.score);
    const requests = (await people(me.incoming)).map((m) => ({ username: m.username, avatar: m.avatar }));
    const earned = earnedBy(me);
    return {
      me: { username: me.username, avatar: me.avatar, skills: me.skills, score: nebulaScore(earned), earned, certificates: me.certificates, canChat: me.canChat, listed: Boolean(me.listed), sharing: { listed: Boolean(me.listed), sponsorable: Boolean(me.sponsorable), posts: Boolean(me.showPosts), school: me.school?.institution ?? null } },
      friends, requests, sent: me.outgoing, blocked: me.blocked, feed,
      notes: me.notes.map(({ read, ...n }) => ({ ...n, unread: !read && n.at > me.seenAt })),
    };
  }

  /* ------------------------------------------------------------ Nebula Global: find students who share my interests */

  /** What a student says about what they like and want to build. Words other students see are checked like posts. */
  async setCollab(member: Member, input: { open: boolean; interests: string[]; goals: string }) {
    const interests = [...new Set(input.interests.map((i) => tidy(i).toLowerCase()).filter(Boolean))].slice(0, 8);
    for (const text of [...interests, input.goals]) if (text && textProblem(text)) throw new ClubError(textProblem(text)!);
    if (interests.some((i) => i.length > 30) || input.goals.length > 200) throw new ClubError('Keep each interest under 30 letters and goals under 200.');
    await this.mine(member, (m) => { m.collab = { open: input.open, interests, goals: tidy(input.goals) }; });
  }

  /**
   * Students who share my interests and want to collaborate. Only students who switched collaboration on appear,
   * never anyone blocked either way, a friend already, or a paused profile. Only a username, avatar, level and the
   * shared interests are shown: no posts, no chats, no school, no real name.
   */
  async peers(member: Member): Promise<{ me: { open: boolean; interests: string[]; goals: string }; found: (Connection & { avatar: string; level: string })[] }> {
    const me = (await this.read(keyOf(member.username)))!;
    const mine = me.collab ?? { open: false, interests: [], goals: '' };
    if (!mine.open) return { me: mine, found: [] };
    const keys = (await this.store.keys()).filter((k) => !k.includes('-') && !k.startsWith('skill_')).slice(0, 2000);
    const all = (await Promise.all(keys.map((k) => this.read(k)))).filter((m): m is Member => m !== null && !m.suspended && Boolean(m.collab?.open));
    const projects = (m: Member) => m.posts.filter((p) => p.kind === 'project' && p.project && shown(p)).map((p) => `${p.project!.title} ${p.project!.language}`);
    const seeker = (m: Member) => ({ username: m.username, skills: m.skills, goals: m.collab?.goals ?? '', interests: m.collab?.interests ?? [], projects: projects(m), open: true });
    const blockedMe = new Set(all.filter((o) => o.blocked.includes(keyOf(me.username))).map((o) => keyOf(o.username)));
    const found = matchPeers(seeker(me), all.filter((o) => !blockedMe.has(keyOf(o.username))).map(seeker), me.blocked, [...me.friends, ...me.outgoing, ...me.incoming])
      .slice(0, 12).map((c) => { const o = all.find((x) => x.username === c.username)!; return { ...c, avatar: o.avatar, level: levelOf(nebulaScore(earnedBy(o))).name }; });
    return { me: mine, found };
  }

  /** The student's own Skill Card, with its Skill Bank ID (made on first use). */
  async skillCard(member: Member): Promise<{ card: SkillCard; public: boolean; listed: boolean }> {
    let id = (await this.read(keyOf(member.username)))?.skillId;
    while (!id) {
      const candidate = makeSkillId();
      const taken = await this.store.transact(skillKey(candidate), (slot) => { if (slot.skillOf) return true; slot.skillOf = keyOf(member.username); return false; }, true);
      if (taken) continue;
      id = candidate;
      await this.mine(member, (m) => { m.skillId = candidate; });
    }
    const me = (await this.read(keyOf(member.username)))!;
    return { card: this.cardOf(me, id), public: Boolean(me.skillPublic), listed: Boolean(me.listed) };
  }

  private cardOf(m: Member, id: string): SkillCard {
    const score = nebulaScore(earnedBy(m));
    return buildSkillCard(id, m, score, levelOf(score).name, m.posts.filter((p) => p.kind === 'project' && p.project && shown(p)).map((p) => p.project!));
  }

  /** Making the card public needs the student's choice and a parent's listing; either can switch it off at once. */
  async setSkillPublic(member: Member, on: boolean) {
    await this.skillCard(member);
    await this.mine(member, (m) => {
      if (on && !m.listed) throw new ClubError('A parent must switch on listing in the Parent area first.', 403);
      m.skillPublic = on;
    });
  }

  /** Anyone's lookup by ID. A card that is private, switched off or missing all answer the same, so IDs reveal nothing. */
  async lookupSkillCard(text: string): Promise<SkillCard> {
    const gone = new ClubError('No public Skill Card has that ID.', 404);
    const id = normaliseSkillId(text);
    if (!id || !SKILL_ID.test(id)) throw gone;
    const owner = await this.store.transact(skillKey(id), (slot) => slot.skillOf ?? null, false);
    const m = owner ? await this.read(owner) : null;
    if (!m || m.skillId !== id || !m.skillPublic || !m.listed || m.suspended) throw gone;
    return this.cardOf(m, id);
  }

  /** Deleting a profile also takes it, and its chats, away from everyone else. */
  async remove(member: Member) {
    const own = (await this.read(keyOf(member.username)))?.skillId;
    if (own) await this.store.remove(skillKey(own));
    const mine = keyOf(member.username);
    const me = (await this.read(mine)) ?? member;
    for (const other of new Set([...me.friends, ...me.incoming, ...me.outgoing])) {
      await this.disconnect(me, other);
      await this.store.remove(chatKey(mine, other));
    }
    await this.store.remove(mine);
  }

  /** The person running the app deletes a profile, as its owner could. */
  async removeMember(username: string) {
    const member = await this.read(keyOf(username));
    if (!member) throw new ClubError('No such member.', 404);
    await this.remove(member);
  }

  /* ------------------------------------------------------------ Parents and recruiters */

  /** The parent proves whose profile it is with the student's own password. */
  private async owner(username: string, password: string) {
    const member = /^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(username) ? await this.read(keyOf(username)) : null;
    if (!member || !same(hashOf(password, member.salt), member.hash)) throw new ClubError('That username and password do not match a Nebula Network profile.', 401);
    return member;
  }

  async guardian(username: string, password: string): Promise<GuardianView> {
    const member = await this.owner(username, password);
    return { listed: Boolean(member.listed), sponsorable: Boolean(member.sponsorable), interests: member.interests ?? [] };
  }

  /** Switching off also throws away what those organisations had sent. */
  async list(username: string, password: string, listed: boolean, who: OrgKind = 'recruiter'): Promise<GuardianView> {
    const member = await this.owner(username, password);
    await this.mine(member, (m) => {
      if (who === 'sponsor') m.sponsorable = listed; else m.listed = listed;
      if (!listed) m.interests = (m.interests ?? []).filter((i) => (i.from ?? 'recruiter') !== who);
      // Hidden from everyone again: what was chosen for them is forgotten too.
      if (!m.listed && !m.sponsorable) { delete m.showPosts; delete m.school; }
    });
    return this.guardian(username, password);
  }

  /** The student’s own choice, agreed by a parent, of what listed adults may also read. */
  async share(member: Member, choice: { posts?: boolean; school?: SchoolLink | null }) {
    await this.mine(member, (m) => {
      if (choice.posts !== undefined) m.showPosts = choice.posts;
      if (choice.school === null) delete m.school;
      else if (choice.school) m.school = choice.school;
    });
  }

  private readScout(key: string) { return this.store.transact(key, (slot) => slot.scout ?? null, false); }

  private scoutToken(scout: Scout, now = Date.now()) {
    const body = `${scout.id}.${Math.floor(now / 1000) + SESSION_SECONDS}`;
    return { token: `${body}.${createHmac('sha256', this.secret).update(`scout|${body}|${scout.hash}`).digest('base64url')}`, maxAge: SESSION_SECONDS };
  }

  /**
   * An organisation applies. To keep out fake jobs and fake offers it gives details the site owner can check
   * (website, company registration number, city): nothing is seen until the owner has checked them.
   */
  async applyScout(input: { company: string; person: string; email: string; password: string; kind?: OrgKind } & Partial<OrgDetails>) {
    const kind = input.kind ?? 'recruiter';
    const company = input.company.trim(); const person = input.person.trim(); const email = input.email.trim().toLowerCase();
    if (company.length < 2 || person.length < 2) throw new ClubError('Give your organisation and your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ClubError('Give your work email address.');
    const website = (input.website ?? '').trim().toLowerCase();
    if (!/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/.test(website)) throw new ClubError('Give your organisation’s website, like company.com.');
    const registration = (input.registration ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9/-]{6,25}$/.test(registration)) throw new ClubError('Give your company registration number (CIN, LLPIN, GSTIN or trust or society number).');
    const city = (input.city ?? '').trim();
    if (city.length < 2 || city.length > 60) throw new ClubError('Give the city of your office.');
    const about = (input.about ?? '').trim().slice(0, 400);
    if (about.length < 10) throw new ClubError(kind === 'sponsor' ? 'Say in a sentence why you want to support students.' : 'Say in a sentence what your organisation does and which roles you hire for.');
    if (textProblem(about, true)) throw new ClubError('Describe your organisation in plain words, without links or phone numbers.');
    if (input.password.length < 8) throw new ClubError('Use a password of 8 letters or more.');
    const salt = randomBytes(16).toString('base64url');
    const id = scoutKey(email, kind);
    const scout: Scout = { id, email, company, person, salt, hash: hashOf(input.password, salt), at: new Date().toISOString(), approved: false, kind, website, registration, city, about, roles: [] };
    const made = await this.store.transact(id, (slot) => { if (slot.scout) return false; slot.scout = scout; return true; }, true);
    if (!made) throw new ClubError('That email already has an account. Log in instead.', 409);
    return this.scoutToken(scout);
  }

  async scoutLogIn(email: string, password: string, kind: OrgKind = 'recruiter') {
    const scout = await this.readScout(scoutKey(email, kind));
    if (!scout || !same(hashOf(password, scout.salt), scout.hash)) throw new ClubError('That email and password do not match.', 401);
    return this.scoutToken(scout);
  }

  async whoScout(token: string | undefined, now = Date.now()): Promise<Scout> {
    const [key, expires, sig] = (token ?? '').split('.');
    const fail = new ClubError('Log in to the Talent Hub.', 401);
    if (!key || !sig || !/^scout-[a-f0-9]{32}$/.test(key) || Number(expires) * 1000 < now) throw fail;
    const scout = await this.readScout(key);
    if (!scout || !same(sig, createHmac('sha256', this.secret).update(`scout|${key}.${expires}|${scout.hash}`).digest('base64url'))) throw fail;
    return scout;
  }

  private approvedOnly(scout: Scout) {
    if (!scout.approved) throw new ClubError('Your account is waiting for approval.', 403);
  }

  /**
   * Only what shows a student's work, and posts they chose to show. Never friends, chats, class, school name
   * or anything about who they are.
   */
  async talent(scout: Scout, schoolPosts?: (link: SchoolLink) => Promise<TalentPost[]>): Promise<ScoutView> {
    const kind = scout.kind ?? 'recruiter';
    const me = { company: scout.company, person: scout.person, email: scout.email, approved: scout.approved, kind, roles: scout.roles ?? [] };
    if (!scout.approved) return { me, students: [] };
    const keys = (await this.store.keys()).filter((k) => !k.includes('-'));
    const members = await Promise.all(keys.map((k) => this.read(k)));
    const shownTo = (m: Member) => (kind === 'sponsor' ? Boolean(m.sponsorable) : Boolean(m.listed));
    const students: Talent[] = await Promise.all(members.filter((m): m is Member => m !== null && shownTo(m) && !m.suspended).map(async (m) => {
      const score = nebulaScore(earnedBy(m));
      return {
        username: m.username, avatar: m.avatar, score, level: levelOf(score).name, skills: m.skills, streak: m.streak, lessons: m.lessons, certificates: m.certificates,
        projects: m.posts.filter((p) => p.kind === 'project' && p.project && shown(p)).map((p) => p.project!),
        interested: (m.interests ?? []).some((i) => i.email === scout.email && (i.from ?? 'recruiter') === kind),
        // Present only when switched on.
        ...(m.showPosts ? { posts: m.posts.filter((p) => p.kind !== 'project' && shown(p)).map((p) => ({ text: p.text, at: p.at })).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 20) } : {}),
        ...(m.school && schoolPosts ? { schoolPosts: await schoolPosts(m.school) } : {}),
      };
    }));
    students.sort((a, b) => b.score - a.score).splice(200);
    return { me, students };
  }

  /** Goes to the parent area only. One from each recruiter: a newer one replaces the older. */
  async interest(scout: Scout, username: string, kind: InterestKind, message: string) {
    this.approvedOnly(scout);
    const from = scout.kind ?? 'recruiter';
    if (!(kind in ORG[from].offers)) throw new ClubError('Choose one of the offers on the list.');
    const said = accepted(message, 400);
    const gone = new ClubError('That student is not listed.', 404);
    await this.change(keyOf(username), (m) => {
      if (!(from === 'sponsor' ? m.sponsorable : m.listed) || m.suspended) throw gone;
      const sent: Interest = { id: randomUUID(), kind, company: scout.company, person: scout.person, email: scout.email, message: said, at: new Date().toISOString(), from };
      m.interests = [sent, ...(m.interests ?? []).filter((i) => !(i.email === scout.email && (i.from ?? 'recruiter') === from))].slice(0, 30);
    }, gone);
  }

  /** A role the recruiter wants filled, to rank listed students by matching skills and score. */
  async addRole(scout: Scout, input: { title: string; skills: string[]; minScore: number }) {
    this.approvedOnly(scout);
    const title = input.title.trim();
    if (title.length < 3 || title.length > 80) throw new ClubError('Give the role a name of 3 to 80 letters.');
    if (textProblem(title, true)) throw new ClubError('Name the role in plain words.');
    const role: Role = { id: randomUUID().slice(0, 8), title, skills: [...new Set(input.skills.filter((x) => (SKILLS as readonly string[]).includes(x)))].slice(0, 8), minScore: Math.max(0, Math.min(10000, Math.floor(input.minScore) || 0)) };
    await this.store.transact(scout.id, (slot) => {
      if (!slot.scout) throw new ClubError('Log in again.', 401);
      slot.scout.roles = [role, ...(slot.scout.roles ?? [])].slice(0, 20);
    }, true);
  }

  async removeRole(scout: Scout, id: string) {
    await this.store.transact(scout.id, (slot) => { if (slot.scout) slot.scout.roles = (slot.scout.roles ?? []).filter((r) => r.id !== id); }, true);
  }

  async scouts(): Promise<ScoutAccount[]> {
    const all = await Promise.all((await this.store.keys()).filter((k) => k.startsWith('scout-')).map((k) => this.readScout(k)));
    return all.filter((s): s is Scout => s !== null).map(({ id, company, person, email, at, approved, kind, website, registration, city, about }) => ({
      id, company, person, email, at, approved, kind: kind ?? 'recruiter', website: website ?? '', registration: registration ?? '', city: city ?? '', about: about ?? '',
    })).sort((a, b) => b.at.localeCompare(a.at));
  }

  async approveScout(id: string, approved: boolean) {
    const found = await this.store.transact(id, (slot) => { if (!slot.scout) return false; slot.scout.approved = approved; return true; }, true);
    if (!found) throw new ClubError('No such recruiter.', 404);
  }

  /* ------------------------------------------------------------ Looking after the place */

  /** What an administrator sees: counts and what students reported. Never passwords or private chats. */
  async overview(): Promise<AdminOverview> {
    const keys = await this.store.keys();
    const reports: AdminReport[] = [];
    const members: AdminOverview['members'] = [];
    let chats = 0;
    for (const key of keys) {
      const slot = await this.store.transact(key, (s) => ({ member: s.member ? full(s.member) : null, reportedBy: s.reportedBy ?? [] }), false);
      if (key.startsWith('dm-')) {
        chats++;
        if (slot.reportedBy.length) reports.push({ kind: 'chat', username: key.slice(3).split('-').join(' and '), id: key, text: 'A private chat was reported. Its words are not shown here.', reports: slot.reportedBy.length, hidden: false });
        continue;
      }
      const m = slot.member;
      if (!m) continue;
      members.push({ username: m.username, score: nebulaScore(earnedBy(m)), posts: m.posts.length, suspended: Boolean(m.suspended) });
      for (const p of m.posts) {
        const text = p.project ? `${p.project.title}: ${p.project.about}` : p.text;
        if (p.reports.length) reports.push({ kind: 'post', username: m.username, id: p.id, text, reports: p.reports.length, hidden: Boolean(p.hidden) });
        for (const c of p.comments) if (c.reports.length) reports.push({ kind: 'comment', username: c.by, id: `${m.username}/${p.id}/${c.id}`, text: c.text, reports: c.reports.length, hidden: c.reports.length >= HIDE_AT });
      }
    }
    return { members: members.sort((a, b) => b.score - a.score), reports, chats, scouts: await this.scouts() };
  }

  async hidePost(username: string, id: string, hidden: boolean) {
    await this.change(keyOf(username), (m) => { const post = m.posts.find((p) => p.id === id); if (post) post.hidden = hidden; }, new ClubError('No such member.', 404));
  }

  async suspend(username: string, suspended: boolean) {
    await this.change(keyOf(username), (m) => { m.suspended = suspended; }, new ClubError('No such member.', 404));
  }
}
