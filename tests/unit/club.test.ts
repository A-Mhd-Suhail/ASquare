import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EXAM_QUESTIONS, levelOf, nebulaScore } from '@/lib/club';
import { COURSE_IDS } from '@/lib/courses';
import { Club, fileStore, textProblem } from '@/lib/server/club';
import { EXAMS } from '@/lib/server/exams';

let dir = '';
let club: Club;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), 'club-')); club = new Club(fileStore(dir), 'test-secret'); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const join = async (name: string) => club.who((await club.join(name, '1', '🐼')).token);
const again = async (name: string) => club.who((await club.logIn(name, '1')).token);
const view = async (name: string) => club.view(await again(name));
/** Two members who both said yes. */
const pair = async (a = 'asha', b = 'ravi') => {
  await join(a);
  await club.connect(await join(b), a);
  await club.connect(await again(a), b);
};
const loops = { title: 'My times table', about: 'It prints the table of any number.', language: 'Python', code: 'n = 7\nfor i in range(1, 11):\n    print(n * i)' };

describe('Nebula Network', () => {
  it('takes any password, keeps only its hash, and refuses a taken name or a wrong password', async () => {
    const { token } = await club.join('Asha', 'a', '🐼');
    expect((await club.who(token)).username).toBe('Asha');
    expect((await club.who(token)).hash).not.toBe('a');
    await expect(club.join('asha', 'b', '🐼')).rejects.toThrow('taken');
    await expect(club.logIn('Asha', 'b')).rejects.toThrow('do not match');
    await expect(club.who(`${token}x`)).rejects.toThrow('Log in');
  });

  it('shows nothing until both agree to connect, then posts, likes and comments', async () => {
    const asha = await join('asha');
    await club.post(asha, 'thought', 'I learnt about magnets today.');
    const ravi = await join('ravi');
    await club.connect(ravi, 'asha');
    expect((await view('ravi')).feed).toHaveLength(0);
    expect((await view('asha')).requests).toMatchObject([{ username: 'ravi' }]);
    await expect(club.comment(await again('ravi'), 'asha', 'x', 'hello')).rejects.toThrow('Connect');
    await club.connect(await again('asha'), 'ravi');
    const [post] = (await view('ravi')).feed;
    await club.like(await again('ravi'), 'asha', post.id);
    await club.comment(await again('ravi'), 'asha', post.id, 'Magnets are fun!');
    const mine = await view('asha');
    expect(mine.feed[0]).toMatchObject({ likes: 1, comments: [{ by: 'ravi', text: 'Magnets are fun!', mine: false }] });
    expect(mine.notes.map((n) => n.kind)).toEqual(['comment', 'like', 'request']);
    expect(mine.notes.every((n) => n.unread)).toBe(true);
    await club.seen(await again('asha'));
    expect((await view('asha')).notes.every((n) => !n.unread)).toBe(true);
    expect((await view('ravi')).notes.map((n) => n.kind)).toEqual(['accepted']);
  });

  it('lets only connections chat, and blocking ends it without saying so', async () => {
    await pair();
    await club.message(await again('asha'), 'ravi', 'Shall we study fractions?');
    expect((await view('ravi')).notes[0]).toMatchObject({ kind: 'message', unread: true });
    expect(await club.chat(await again('ravi'), 'asha')).toMatchObject([{ mine: false, text: 'Shall we study fractions?' }]);
    expect((await view('ravi')).notes[0]).toMatchObject({ kind: 'message', unread: false });
    await expect(club.message(await again('asha'), 'ravi', 'call 9876543210')).rejects.toThrow('phone');
    await expect(club.message(await again('asha'), 'ravi', 'you idiot')).rejects.toThrow('kind');
    await club.block(await again('ravi'), 'asha');
    await expect(club.message(await again('asha'), 'ravi', 'hello')).rejects.toThrow('Connect');
    await expect(club.connect(await again('asha'), 'ravi')).rejects.toThrow('No member');
    await club.unblock(await again('ravi'), 'asha');
    expect((await view('ravi')).friends).toHaveLength(0);
  });

  it('adds a friend’s like to the score once, and takes it back with the like', async () => {
    await pair();
    await club.post(await again('asha'), 'thought', 'Plants make food from light.');
    const before = (await view('asha')).me.score;
    const [post] = (await view('ravi')).feed;
    await club.like(await again('ravi'), 'asha', post.id);
    expect((await view('asha')).me.score).toBe(before + 5);
    await club.like(await again('ravi'), 'asha', post.id);
    expect((await view('asha')).me.score).toBe(before);
  });

  it('keeps chat off when it is switched off', async () => {
    await club.join('asha', '1', '🐼', false);
    await club.connect(await join('ravi'), 'asha');
    await club.connect(await again('asha'), 'ravi');
    await expect(club.message(await again('ravi'), 'asha', 'hello')).rejects.toThrow('switched off');
    expect((await view('asha')).me.canChat).toBe(false);
  });

  it('shares projects without contact details, hides what two students report, and tells the admin', async () => {
    const asha = await join('asha');
    await expect(club.shareProject(asha, { ...loops, about: 'Call me on 9876543210 to see it.' })).rejects.toThrow('phone');
    await expect(club.shareProject(asha, { ...loops, code: 'print("you are stupid")' })).rejects.toThrow('kind');
    await club.shareProject(asha, loops);
    for (const name of ['ravi', 'mala', 'kavi']) { await club.connect(await join(name), 'asha'); await club.connect(await again('asha'), name); }
    const [item] = (await view('ravi')).feed;
    expect(item).toMatchObject({ kind: 'project', project: { code: loops.code } });
    await club.report(await again('ravi'), 'asha', item.id);
    expect((await view('ravi')).feed).toHaveLength(0);
    expect((await view('kavi')).feed).toHaveLength(1);
    await club.report(await again('mala'), 'asha', item.id);
    expect((await view('kavi')).feed).toHaveLength(0);
    expect((await view('asha')).feed).toHaveLength(1);
    const admin = await club.overview();
    expect(admin.members).toHaveLength(4);
    expect(admin.reports).toMatchObject([{ kind: 'post', username: 'asha', reports: 2 }]);
    expect(JSON.stringify(admin)).not.toContain('hash');
    await club.suspend('asha', true);
    await expect(club.logIn('asha', '1')).rejects.toThrow('paused');
    expect((await view('kavi')).friends).toHaveLength(0);
  });

  it('gives a certificate only for a passed exam, marks a sitting once, and adds to the Nebula Score', async () => {
    const asha = await join('asha');
    const answersTo = (questions: { question: string; choices: string[] }[]) => questions.map((q) => q.choices.indexOf(EXAMS.python.find((r) => r[0] === q.question)![1]));
    const first = club.exam(asha, 'python');
    expect(first.questions).toHaveLength(EXAM_QUESTIONS);
    expect(JSON.stringify(first.questions)).not.toContain('answer');
    expect(await club.submit(asha, first.token, [])).toMatchObject({ passed: false, right: 0 });
    await expect(club.submit(asha, first.token, answersTo(first.questions))).rejects.toThrow('already marked');
    await expect(club.submit(await join('ravi'), club.exam(asha, 'python').token, [])).rejects.toThrow('Start the exam again');
    const second = club.exam(asha, 'python');
    expect(await club.submit(asha, second.token, answersTo(second.questions))).toMatchObject({ passed: true, right: 10, certificate: { course: 'python' } });
    await club.sync(asha, 3, 4);
    await club.setSkills(asha, ['Python', 'not a skill']);
    const mine = await view('asha');
    expect(mine.me.score).toBe(200 + 3 * 10 + 4 * 5);
    expect(mine.me.skills).toEqual(['Python']);
    expect(mine.feed[0]).toMatchObject({ kind: 'certificate', text: 'Earned the Nebula certificate in Python.' });
  });

  it('takes a deleted profile away from everyone', async () => {
    await pair();
    await club.remove(await again('asha'));
    expect((await view('ravi')).friends).toHaveLength(0);
    expect((await club.overview()).chats).toBe(0);
  });

  it('has a full, unambiguous exam for every course', () => {
    for (const id of COURSE_IDS) {
      expect(EXAMS[id].length, id).toBeGreaterThanOrEqual(EXAM_QUESTIONS);
      expect(new Set(EXAMS[id].map((r) => r[0])).size, id).toBe(EXAMS[id].length);
      for (const [question, ...choices] of EXAMS[id]) expect(new Set(choices).size, question).toBe(4);
    }
  });

  it('scores only up to the most of each thing and names a level', () => {
    expect(nebulaScore({ streak: 1000, lessons: 0, certificates: 0, projects: 0, cheers: 0 })).toBe(1000);
    expect(levelOf(0)).toMatchObject({ name: 'Starter', next: 'Explorer', toNext: 200 });
    expect(levelOf(9999).next).toBeUndefined();
    expect(textProblem('I made a kite')).toBeNull();
  });
});
