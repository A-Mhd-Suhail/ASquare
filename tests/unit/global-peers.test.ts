/** Nebula Global: matching students who want to collaborate, respecting their privacy settings. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Club, fileStore } from '@/lib/server/club';

let dir = '';
let club: Club;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), 'peers-')); club = new Club(fileStore(dir), 'test-secret'); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });
const join = async (name: string) => club.who((await club.join(name, '1', '🐼')).token);
const again = async (name: string) => club.who((await club.logIn(name, '1')).token);
const setup = async (name: string, open: boolean, skills: string[], interests: string[], goals: string) => {
  await join(name);
  await club.setSkills(await again(name), skills);
  await club.setCollab(await again(name), { open, interests, goals });
};

describe('Nebula Global peers', () => {
  it('finds students who share interests, skills and goals, and only those who are open', async () => {
    await setup('asha_1', true, ['Python', 'Chess'], ['robots'], 'build a robot for the science fair');
    await setup('ravi_1', true, ['Python'], ['robots'], 'win the science fair with a robot');
    await setup('shy_1', false, ['Python', 'Chess'], ['robots'], 'robot science fair');
    await setup('mira_1', true, ['Music'], ['poems'], 'sing');
    const { found } = await club.peers(await again('asha_1'));
    expect(found.map((f) => f.username)).toEqual(['ravi_1']);
    expect(found[0].reasons.join(' ')).toMatch(/both like/);
    expect(Object.keys(found[0]).sort()).toEqual(['avatar', 'level', 'reasons', 'score', 'shared', 'username']);
  });

  it('shows nothing until the student switches it on, and nobody sees them after it is switched off', async () => {
    await setup('asha_1', false, ['Python'], ['robots'], 'robots');
    await setup('ravi_1', true, ['Python'], ['robots'], 'robots');
    expect((await club.peers(await again('asha_1'))).found).toEqual([]);
    expect((await club.peers(await again('ravi_1'))).found).toEqual([]);
    await club.setCollab(await again('asha_1'), { open: true, interests: ['robots'], goals: 'robots' });
    expect((await club.peers(await again('ravi_1'))).found.map((f) => f.username)).toEqual(['asha_1']);
    await club.setCollab(await again('asha_1'), { open: false, interests: ['robots'], goals: 'robots' });
    expect((await club.peers(await again('ravi_1'))).found).toEqual([]);
  });

  it('respects blocks in both directions, existing friends and paused profiles', async () => {
    await setup('asha_1', true, ['Python'], ['robots'], 'robots');
    for (const n of ['blocked_1', 'blocker_1', 'friend_1', 'paused_1']) await setup(n, true, ['Python'], ['robots'], 'robots');
    await club.block(await again('asha_1'), 'blocked_1');
    await club.block(await again('blocker_1'), 'asha_1');
    await club.connect(await again('friend_1'), 'asha_1');
    await club.connect(await again('asha_1'), 'friend_1');
    await club.suspend('paused_1', true);
    expect((await club.peers(await again('asha_1'))).found).toEqual([]);
  });

  it('keeps unkind words, contact details and links out of what other students see', async () => {
    await join('asha_1');
    const me = await again('asha_1');
    await expect(club.setCollab(me, { open: true, interests: ['robots'], goals: 'call me on 98765 43210' })).rejects.toThrow();
    await expect(club.setCollab(me, { open: true, interests: ['see www.example.com'], goals: '' })).rejects.toThrow('links');
    await expect(club.setCollab(me, { open: true, interests: ['x'.repeat(31)], goals: '' })).rejects.toThrow('under 30');
  });
});
