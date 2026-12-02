/** The Gemini question and answer setup: it records only what the grown-up actually answered. */
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { readConfig } from '@/lib/server/config';
import { apply, hasKey, QUESTIONS, validReference } from '../../scripts/gemini-setup.mjs';

const start = 'GROQ_API_KEY=gsk-secret\nGROQ_FREE_TIER_ONLY=true\nGROQ_ACCOUNT_HOLDER_ADULT=true\nGROQ_CHILD_APP_APPROVED=true\nGROQ_CHILD_USE_REVIEW="a long enough review note"\nPRIVACY_APPROVED_PROVIDERS=groq\nPAID_APPROVED_PROVIDERS=\nGEMINI_API_KEY=g-secret\nTTS_PROVIDER=gemini\nGEMINI_CHILD_APP_APPROVED=false\nGEMINI_CHILD_USE_PERMISSION=\n';
const parse = (text: string) => Object.fromEntries(text.split('\n').filter((l) => l.includes('=') && !l.startsWith('#')).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/^"|"$/g, '')]));
const yes = QUESTIONS.map(() => true);
const when = new Date('2026-12-02T10:00:00Z');
const reference = 'Google letter, case 123, dated 2027-02-01';

describe('what counts as a written reference', () => {
  it('needs a real description with a date, not a placeholder', () => {
    expect(validReference(reference)).toBe(true);
    for (const bad of ['yes', '<link and date>', 'link and date', 'ok', 'https://x.example, <date>', '']) expect(validReference(bad), bad).toBe(false);
  });
});

describe('recording the answers', () => {
  it('opens Gemini beside Groq only when every answer is yes, with a reference and a name', () => {
    const env = parse(apply(start, yes, reference, 'A Parent', when));
    expect(env).toMatchObject({ GROQ_API_KEY: 'gsk-secret', GROQ_FREE_TIER_ONLY: 'true', GEMINI_CHILD_APP_APPROVED: 'true', PRIVACY_APPROVED_PROVIDERS: 'groq,gemini', PAID_APPROVED_PROVIDERS: 'gemini' });
    expect(env.GEMINI_CHILD_USE_PERMISSION).toContain('A Parent, 2026-12-02');
    const config = readConfig(env);
    expect(config.tts).toMatchObject({ provider: 'gemini' });
    expect(config.ai.provider).toBe('groq');
  });

  it.each(yes.map((_, i) => i))('keeps Gemini off when answer %i is no, and leaves Groq alone', (no) => {
    const env = parse(apply(start, yes.map((_, i) => i !== no), reference, 'A Parent', when));
    expect(readConfig(env).tts).toBeNull();
    expect(env.PRIVACY_APPROVED_PROVIDERS).toBe('groq');
    expect(env.PAID_APPROVED_PROVIDERS).toBe('');
    expect(readConfig(env).ai.provider).toBe('groq');
  });

  it('keeps Gemini off without a name or with a placeholder reference', () => {
    expect(readConfig(parse(apply(start, yes, reference, '  ', when))).tts).toBeNull();
    expect(readConfig(parse(apply(start, yes, '<link and date>', 'A Parent', when))).tts).toBeNull();
  });

  it('switches Gemini off again on a later no, keeping the other providers listed', () => {
    const on = apply(start, yes, reference, 'A Parent', when);
    const off = parse(apply(on, [false], '', '', when));
    expect(off).toMatchObject({ GEMINI_CHILD_APP_APPROVED: 'false', GEMINI_CHILD_USE_PERMISSION: '', PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: '' });
  });

  it('never reads out or changes the keys', () => {
    expect(hasKey(start)).toBe(true);
    expect(hasKey('GEMINI_API_KEY=\n')).toBe(false);
    expect(apply(start, yes, reference, 'A Parent', when)).toContain('GEMINI_API_KEY=g-secret\n');
  });

  it('cannot be answered by a program: it needs a person at a keyboard', () => {
    const run = spawnSync('node', ['scripts/gemini-setup.mjs'], { input: 'yes\nyes\nyes\nx\nyes\nA\n', encoding: 'utf8' });
    expect(run.status).toBe(1);
    expect(run.stdout + run.stderr).toContain('keyboard');
  });
});
