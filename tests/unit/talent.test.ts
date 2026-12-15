import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Club, fileStore } from '@/lib/server/club';

let dir: string;
let club: Club;
beforeAll(async () => { dir = await mkdtemp(path.join(tmpdir(), 'talent-')); club = new Club(fileStore(dir), 'secret'); });
afterAll(() => rm(dir, { recursive: true, force: true }));

const apply = async (email: string) => club.whoScout((await club.applyScout({ company: 'Acme', person: 'Priya', email, password: 'long-enough', website: 'acme.example', registration: 'U12345TN2020PTC1', city: 'Chennai', about: 'We build apps and hire Python interns.' })).token);

describe('Talent Hub keeps students safe', () => {
  it('shows nobody until the parent switches it on and the recruiter is approved', async () => {
    await club.join('asha_1', 'pw', '🦊');
    await club.join('ravi_1', 'pw', '🐼');
    let scout = await apply('hr@acme.example');
    expect((await club.talent(scout)).students).toEqual([]);
    await club.list('asha_1', 'pw', true);
    expect((await club.talent(scout)).students).toEqual([]);
    await expect(club.interest(scout, 'asha_1', 'internship', 'We liked your project.')).rejects.toThrow('waiting');

    await club.approveScout(scout.id, true);
    scout = await apply('second@acme.example').then(() => club.scoutLogIn('HR@acme.example', 'long-enough')).then((s) => club.whoScout(s.token));
    const { students } = await club.talent(scout);
    expect(students.map((s) => s.username)).toEqual(['asha_1']);
    expect(Object.keys(students[0]).sort()).toEqual(['avatar', 'certificates', 'interested', 'lessons', 'level', 'projects', 'score', 'skills', 'streak', 'username']);
  });

  it('sends interest to the parent only, without links or phone numbers', async () => {
    const scout = await club.whoScout((await club.scoutLogIn('hr@acme.example', 'long-enough')).token);
    await expect(club.interest(scout, 'asha_1', 'internship', 'Call 9876543210')).rejects.toThrow('phone');
    await expect(club.interest(scout, 'ravi_1', 'internship', 'We liked your project.')).rejects.toThrow('not listed');
    await club.interest(scout, 'asha_1', 'internship', 'We liked your project.');
    await club.interest(scout, 'asha_1', 'scholarship', 'We liked your certificate.');
    const parent = await club.guardian('asha_1', 'pw');
    expect(parent.interests).toMatchObject([{ kind: 'scholarship', company: 'Acme' }]);
    const view = await club.view(await club.who((await club.logIn('asha_1', 'pw')).token));
    expect(view.me.listed).toBe(true);
    expect(JSON.stringify(view)).not.toContain('Acme');
  });

  it('needs the student’s password, and switching off removes the student and the offers', async () => {
    await expect(club.list('asha_1', 'wrong', false)).rejects.toThrow('do not match');
    expect(await club.list('asha_1', 'pw', false)).toEqual({ listed: false, sponsorable: false, interests: [] });
    const scout = await club.whoScout((await club.scoutLogIn('hr@acme.example', 'long-enough')).token);
    expect((await club.talent(scout)).students).toEqual([]);
    await club.approveScout(scout.id, false);
    expect((await club.talent(await club.whoScout((await club.scoutLogIn('hr@acme.example', 'long-enough')).token))).me.approved).toBe(false);
  });

  it('refuses forged sessions, and counts no recruiter as a student', async () => {
    await expect(club.whoScout('scout-0000.9999999999.x')).rejects.toThrow('Log in');
    const overview = await club.overview();
    expect(overview.members.map((m) => m.username).sort()).toEqual(['asha_1', 'ravi_1']);
    expect(overview.scouts).toHaveLength(2);
  });
});
