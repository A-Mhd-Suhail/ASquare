/** Skill Card and Skill Bank ID: unique, server-recorded facts, public only with the student's and a parent's yes. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Club, fileStore } from '@/lib/server/club';
import { EXAMS } from '@/lib/server/exams';
import { SKILL_ID, makeSkillId, normaliseSkillId } from '@/lib/skillcard';

let dir = '';
let club: Club;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), 'skill-')); club = new Club(fileStore(dir), 'test-secret'); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });
const join = async (name: string) => club.who((await club.join(name, '1', '🐼')).token);
const again = async (name: string) => club.who((await club.logIn(name, '1')).token);

describe('Skill Bank ID', () => {
  it('is readable, well formed and different every time', () => {
    const ids = new Set(Array.from({ length: 500 }, () => makeSkillId()));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(SKILL_ID);
    expect(normaliseSkillId('sb ab-cd 2345')).toBe('SB-ABCD-2345');
    expect(normaliseSkillId('abcd2345')).toBe('SB-ABCD-2345');
    expect(normaliseSkillId('SB-ABCD-234')).toBeNull();
    expect(normaliseSkillId('SB-ABCD-2O45')).toBeNull();
    expect(normaliseSkillId('<script>')).toBeNull();
  });
});

describe('Skill Card', () => {
  it('keeps one ID per student, built from what the server recorded', async () => {
    const asha = await join('asha_1');
    await club.setSkills(asha, ['Python', 'Maths']);
    const first = await club.skillCard(await again('asha_1'));
    const second = await club.skillCard(await again('asha_1'));
    expect(first.card.id).toBe(second.card.id);
    expect(first.card.id).toMatch(SKILL_ID);
    expect(first.card.skills).toEqual(['Python', 'Maths']);
    expect(first.public).toBe(false);
    expect((await club.skillCard(await join('ravi_1'))).card.id).not.toBe(first.card.id);
  });

  it('shows a certificate the server marked, with its number', async () => {
    const asha = await join('asha_1');
    const exam = club.exam(asha, 'python');
    const answers = exam.questions.map((q) => q.choices.indexOf(EXAMS.python.find((r) => r[0] === q.question)![1]));
    const passed = await club.submit(asha, exam.token, answers);
    const { card } = await club.skillCard(await again('asha_1'));
    expect(card.certificates).toHaveLength(1);
    expect(card.certificates[0]).toMatchObject({ id: passed.certificate!.id, right: 10, total: 10 });
    expect(card.basis).toMatch(/marked by Nebula/);
  });

  it('cannot be made public without a parent’s listing, and the lookup never says why a card is hidden', async () => {
    await join('asha_1');
    const id = (await club.skillCard(await again('asha_1'))).card.id;
    await expect(club.setSkillPublic(await again('asha_1'), true)).rejects.toThrow('parent must switch on listing');
    for (const text of [id, 'SB-ZZZZ-ZZZZ', 'nonsense']) await expect(club.lookupSkillCard(text)).rejects.toThrow('No public Skill Card has that ID.');
  });

  it('is found by anyone once public, shows no name or contact, and goes dark again when switched off or deleted', async () => {
    await join('asha_1');
    await club.list('asha_1', '1', true);
    await club.setSkillPublic(await again('asha_1'), true);
    const id = (await club.skillCard(await again('asha_1'))).card.id;
    const found = await club.lookupSkillCard(id.toLowerCase().replace(/-/g, ' '));
    expect(found.id).toBe(id);
    expect(JSON.stringify(found)).not.toMatch(/asha|email|school|hash|salt/i);
    // A parent taking listing away hides it at once.
    await club.list('asha_1', '1', false);
    await expect(club.lookupSkillCard(id)).rejects.toThrow('No public Skill Card');
    await club.list('asha_1', '1', true);
    expect((await club.lookupSkillCard(id)).id).toBe(id);
    await club.setSkillPublic(await again('asha_1'), false);
    await expect(club.lookupSkillCard(id)).rejects.toThrow('No public Skill Card');
    await club.setSkillPublic(await again('asha_1'), true);
    await club.remove(await again('asha_1'));
    await expect(club.lookupSkillCard(id)).rejects.toThrow('No public Skill Card');
  });
});
