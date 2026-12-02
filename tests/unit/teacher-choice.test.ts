/** A parent chooses Groq or Gemini for each student, and the server then uses that one for that student. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as notice, POST as agree } from '@/app/api/consent/route';
import { readConfig } from '@/lib/server/config';
import { NOTICE_VERSION } from '@/lib/server/consent';
import { runtime } from '@/lib/server/runtime';
import { teacherFor } from '@/lib/server/teacher';

let directory: string;
const ASHA = 'student-asha-0001';
const RAVI = 'student-ravi-0001';

const BOTH = {
  AI_PRIMARY_PROVIDER: 'groq', GROQ_API_KEY: 'gsk-test', GROQ_FREE_TIER_ONLY: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true',
  GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'unit test review note',
  GEMINI_API_KEY: 'g-test', GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_CHILD_USE_PERMISSION: 'Google letter 123 dated 2027-02-01',
  PRIVACY_APPROVED_PROVIDERS: 'groq,gemini', PAID_APPROVED_PROVIDERS: 'gemini',
};

function start(env: Record<string, string> = {}) {
  const settings = { ...BOTH, STT_PROVIDER: '', TTS_PROVIDER: '', APP_ACCESS_CODE: '', ADMIN_PASSCODE: '', NEXT_PUBLIC_SUPABASE_URL: '', AVT_DATA_DIR: directory, ...env };
  for (const [key, value] of Object.entries(settings)) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
}
beforeEach(async () => { directory = await mkdtemp(path.join(os.tmpdir(), 'avt-teacher-')); start(); });
afterEach(async () => { vi.unstubAllEnvs(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

const view = async (ref: string, teacher = '') => (await (await notice(new Request(`http://localhost/api/consent?studentRef=${ref}${teacher}`))).json()) as {
  teachers: { id: string; name: string }[]; teacher: string | null; granted: string[]; items: { purpose: string; provider: string }[];
};
const give = (ref: string, teacher: string | undefined, purposes = ['teaching', 'tests', 'materials']) => agree(new Request('http://localhost/api/consent', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ studentRef: ref, purposes, relationship: 'parent', adult: true, version: NOTICE_VERSION, ...(teacher ? { teacher } : {}) }),
}));
const request = () => new Request('http://localhost/api/teach');

describe('which teachers can be chosen', () => {
  it('are the ones with their own key and approvals, whatever the main teacher is', () => {
    const config = readConfig({ ...BOTH, AVT_DATA_DIR: directory });
    expect(config.teachers.groq.provider).toBe('groq');
    expect(config.teachers.gemini.provider).toBe('gemini');
    expect(readConfig({ ...BOTH, GEMINI_API_KEY: '' }).teachers.gemini.provider).toBeNull();
    for (const missing of ['GEMINI_CHILD_APP_APPROVED', 'GEMINI_CHILD_USE_PERMISSION', 'PAID_APPROVED_PROVIDERS']) {
      expect(readConfig({ ...BOTH, [missing]: '' }).teachers.gemini.provider, missing).toBeNull();
    }
    expect(readConfig({ ...BOTH, PRIVACY_APPROVED_PROVIDERS: 'groq' }).teachers.gemini.provider).toBeNull();
  });
});

describe('what the parent sees and saves', () => {
  it('offers the choice only when there is one', async () => {
    expect((await view(ASHA)).teachers.map((t) => t.id)).toEqual(['groq', 'gemini']);
    start({ GEMINI_API_KEY: '' });
    expect(await view(ASHA)).toMatchObject({ teachers: [], teacher: null });
  });

  it('describes whichever teacher is being looked at, and shows its own permission state', async () => {
    expect(await view(ASHA)).toMatchObject({ teacher: 'groq', granted: [] });
    const gemini = await view(ASHA, '&teacher=gemini');
    expect(gemini.teacher).toBe('gemini');
    expect(gemini.items.filter((i) => ['teaching', 'tests', 'materials'].includes(i.purpose)).map((i) => i.provider)).toEqual(['Google Gemini', 'Google Gemini', 'Google Gemini']);
  });

  it('saves the choice for that student only', async () => {
    expect((await give(ASHA, 'gemini')).status).toBe(200);
    expect((await give(RAVI, 'groq')).status).toBe(200);
    expect(await view(ASHA)).toMatchObject({ teacher: 'gemini', granted: ['teaching', 'tests', 'materials'] });
    expect(await view(RAVI)).toMatchObject({ teacher: 'groq', granted: ['teaching', 'tests', 'materials'] });
    // Permission given for one teacher is not permission for the other.
    expect((await view(ASHA, '&teacher=groq')).granted).toEqual([]);
  });

  it('refuses a teacher that is not set up', async () => {
    start({ GEMINI_API_KEY: '' });
    const refused = await give(ASHA, 'gemini');
    expect(refused.status).toBe(400);
    expect(await refused.json()).toMatchObject({ error: expect.stringContaining('not set up') });
  });
});

describe('which teacher answers', () => {
  it('is the one saved for that student', async () => {
    await give(ASHA, 'gemini');
    await give(RAVI, 'groq');
    const asha = await teacherFor(request(), ASHA);
    const ravi = await teacherFor(request(), RAVI);
    expect([asha.provider?.id, asha.config.ai.model]).toEqual(['gemini', 'gemini-3.1-flash-lite']);
    expect([ravi.provider?.id, ravi.config.ai.model]).toEqual(['groq', 'openai/gpt-oss-120b']);
    // Each service is paused, counted and cached on its own.
    expect(asha.config.ai.identity.startsWith('gemini:')).toBe(true);
    expect(ravi.config.ai.identity.startsWith('groq:')).toBe(true);
  });

  it('is the main teacher when nothing is saved, or when the saved one is no longer usable', async () => {
    expect((await teacherFor(request(), ASHA)).provider?.id).toBe('groq');
    await give(ASHA, 'gemini');
    start({ GEMINI_API_KEY: '' });
    expect((await teacherFor(request(), ASHA)).provider?.id).toBe('groq');
  });

  it('gives a Gemini student another Gemini model for an outage, and never a Groq one', async () => {
    await give(ASHA, 'gemini');
    expect((await teacherFor(request(), ASHA)).backup).toMatchObject({ id: 'gemini', model: 'gemini-3.5-flash-lite' });
    start({ GEMINI_TEACHING_FALLBACK_MODEL: 'none' });
    expect((await teacherFor(request(), ASHA)).backup).toBeNull();
    start();
    await give(RAVI, 'groq');
    expect((await teacherFor(request(), RAVI)).backup).toMatchObject({ id: 'groq', model: 'openai/gpt-oss-20b' });
  });
});

describe('when Gemini\'s free allowance is used up', () => {
  const allowBoth = async (ref: string) => {
    await runtime().consents.grant({ studentRef: ref, relationship: 'parent', method: 'local-development', purposes: { teaching: 'gemini+groq' } });
  };
  const usedUp = async () => {
    const { config, ledger } = runtime();
    await ledger.setPause(config.teachers.gemini.identity, new Date(Date.now() + 3_600_000), 'quota');
  };

  it('moves a child whose parent also allowed Groq over to Groq', async () => {
    await allowBoth(ASHA);
    expect((await teacherFor(request(), ASHA)).provider?.id).toBe('gemini');
    await usedUp();
    expect((await teacherFor(request(), ASHA)).provider?.id).toBe('groq');
  });

  it('keeps a Gemini-only child on Gemini, so nothing is sent to Groq without permission', async () => {
    await give(ASHA, 'gemini');
    await usedUp();
    const teacher = await teacherFor(request(), ASHA);
    expect(teacher.provider?.id).toBe('gemini');
    expect(teacher.backup?.id).not.toBe('groq');
  });
});
