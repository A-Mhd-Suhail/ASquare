/** Free-text matching: no fixed occupations, reasons and evidence, privacy respected. */
import { describe, expect, it } from 'vitest';
import { matchPeers, matchRequirement, words } from '@/lib/matching';
import type { Talent } from '@/lib/talent';

const student = (username: string, extra: Partial<Talent> = {}): Talent => ({ username, avatar: '🦊', score: 100, level: 'Bronze', skills: [], streak: 0, lessons: 0, certificates: [], projects: [], interested: false, ...extra });
const cert = (title: string) => ({ id: `C-${title}`, course: 'python' as const, title, right: 9, total: 10, at: '2026-12-01T00:00:00Z' });

const pool = [
  student('asha', { skills: ['Python', 'Maths'], certificates: [cert('Python basics')], projects: [{ title: 'Times table', about: 'prints tables', language: 'Python', code: '' }], score: 400 }),
  student('ravi', { skills: ['Drawing', 'Web design'], projects: [{ title: 'My site', about: 'a small website about birds', language: 'HTML and CSS', code: '' }] }),
  student('mira', { skills: ['Music', 'Chess'], posts: [{ text: 'I played in a chess club today', at: '' }] }),
  student('zed', { skills: ['Sports'] }),
];

describe('free-text requirement matching', () => {
  it('works for any wording, not a list of occupations', () => {
    expect(matchRequirement('someone who can build a small website', pool)[0].username).toBe('ravi');
    expect(matchRequirement('a python programmer', pool)[0].username).toBe('asha');
    expect(matchRequirement('chess coach for juniors', pool)[0].username).toBe('mira');
    expect(matchRequirement('a quantum botanist', pool)).toEqual([]);
  });

  it('gives reasons and evidence from the student’s own record', () => {
    const [top] = matchRequirement('python programmer', pool);
    expect(top.reasons.join(' ')).toMatch(/Passed the Python basics exam, marked by Nebula \(9 of 10\)/);
    expect(top.evidence).toEqual(expect.arrayContaining(['Skill: python', 'Certificate C-Python basics: Python basics, 9 of 10', 'Project: Times table']));
    expect(top.score).toBeGreaterThan(0);
    expect(top.score).toBeLessThanOrEqual(100);
  });

  it('leaves out students with no overlap instead of inventing a score, and ignores empty text', () => {
    const names = matchRequirement('web design', pool).map((m) => m.username);
    expect(names).toEqual(['ravi']);
    expect(matchRequirement('   ', pool)).toEqual([]);
    expect(matchRequirement('the a an', pool)).toEqual([]);
    expect(words('Looking for a STRONG Python coder!')).toEqual(['python', 'coder']);
  });

  it('only ever ranks the students it is given (the server lists only those a parent listed)', () => {
    expect(matchRequirement('python', [pool[1]])).toEqual([]);
  });
});

describe('Nebula Global: students who share my interests', () => {
  const me = { username: 'asha', skills: ['Python', 'Chess'], interests: ['robots'], goals: 'build a robot for the science fair', projects: ['robot arm'], open: true };
  const others = [
    { username: 'ravi', skills: ['Python'], interests: ['robots'], goals: 'win the science fair with a robot', projects: ['robot car'], open: true },
    { username: 'mira', skills: ['Music'], interests: [], goals: 'sing', projects: [], open: true },
    { username: 'shy', skills: ['Python', 'Chess'], interests: ['robots'], goals: 'robot science fair', projects: ['robot'], open: false },
    { username: 'blocked_one', skills: ['Python'], interests: ['robots'], goals: 'robot', projects: [], open: true },
    { username: 'friend_one', skills: ['Python'], interests: [], goals: '', projects: [], open: true },
  ];

  it('matches on interests, skills, goals and projects, with reasons', () => {
    const found = matchPeers(me, others, ['blocked_one'], ['friend_one']);
    expect(found.map((f) => f.username)).toEqual(['ravi']);
    expect(found[0].shared).toEqual(expect.arrayContaining(['python', 'robots']));
    expect(found[0].reasons.join(' ')).toMatch(/both like/);
  });

  it('never offers a student who is not open, someone blocked, a friend already, or yourself', () => {
    const names = matchPeers(me, [...others, { ...me }], ['blocked_one'], ['friend_one']).map((f) => f.username);
    expect(names).not.toContain('shy');
    expect(names).not.toContain('blocked_one');
    expect(names).not.toContain('friend_one');
    expect(names).not.toContain('asha');
  });
});
