/** The question and answer setup: it records only what the grown-up actually answered. */
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { readConfig } from '@/lib/server/config';
import { apply, QUESTIONS } from '../../scripts/groq-setup.mjs';

const start = 'GROQ_API_KEY=gsk-secret\nGROQ_CHILD_APP_APPROVED=false\nGROQ_CHILD_USE_REVIEW=\nPRIVACY_APPROVED_PROVIDERS=sarvam\nPAID_APPROVED_PROVIDERS=groq,sarvam\nLIMIT_DAILY_USD=1\n';
const parse = (text: string) => Object.fromEntries(text.split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]));
const yes = QUESTIONS.map(() => true);
const when = new Date('2026-12-01T10:00:00Z');

describe('recording the answers', () => {
  it('opens Groq on the free plan only when every answer is yes', () => {
    const env = parse(apply(start, yes, 'A Parent', when));
    expect(env).toMatchObject({ GROQ_API_KEY: 'gsk-secret', GROQ_FREE_TIER_ONLY: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true', GROQ_CHILD_APP_APPROVED: 'true', PRIVACY_APPROVED_PROVIDERS: 'sarvam,groq', PAID_APPROVED_PROVIDERS: 'sarvam', LIMIT_DAILY_USD: '1' });
    expect(env.GROQ_CHILD_USE_REVIEW).toContain('A Parent, 2026-12-01');
    expect(readConfig(env).ai.provider).toBe('groq');
  });

  it.each(yes.map((_, i) => i))('keeps Groq off when answer %i is no', (no) => {
    const answers = yes.map((_, i) => i !== no);
    const env = parse(apply(start, answers, 'A Parent', when));
    expect(readConfig(env).ai.provider).toBeNull();
    expect(env.PRIVACY_APPROVED_PROVIDERS).toBe('sarvam');
    expect(env.GROQ_CHILD_APP_APPROVED).toBe('false');
  });

  it('sends no photos unless that is answered yes as well', () => {
    const read = (photos: boolean, answers = yes) => parse(apply(start, answers, 'A Parent', when, photos));
    expect(read(false).GROQ_VISION_ENABLED).toBe('false');
    expect(readConfig(read(false)).vision).toBeNull();
    expect(readConfig(read(true)).vision).toMatchObject({ model: 'qwen/qwen3.8-27b' });
    expect(readConfig(read(true, yes.map((_, i) => i !== 3))).vision).toBeNull();
  });

  it('keeps Groq off without a name', () => {
    expect(readConfig(parse(apply(start, yes, '  ', when))).ai.provider).toBeNull();
  });

  it('keeps every other line, and adds missing ones once', () => {
    const twice = apply(apply('# a comment\nOTHER=1\n', yes, 'A Parent', when), yes, 'A Parent', when);
    expect(twice).toContain('# a comment\nOTHER=1\n');
    expect(twice.match(/^GROQ_FREE_TIER_ONLY=/gm)).toHaveLength(1);
  });

  it('cannot be answered by a program: it needs a person at a keyboard', () => {
    const run = spawnSync('node', ['scripts/groq-setup.mjs'], { input: 'yes\nyes\nyes\nyes\nA\n', encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stdout + run.stderr).toContain('keyboard');
  });
});
