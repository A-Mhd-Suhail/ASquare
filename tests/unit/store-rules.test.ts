/** What an app store asks for: reporting AI answers to the people who run the app, and deleting an account from inside it. */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as readInbox, POST as sendReport } from '@/app/api/report/route';
import { DELETE as deleteAccount } from '@/app/api/account/route';
import { ADMIN_COOKIE, issueToken } from '@/lib/server/auth';
import { runtime } from '@/lib/server/runtime';

let directory: string;

beforeEach(async () => {
  directory = await mkdtemp(path.join(os.tmpdir(), 'avt-store-'));
  for (const [key, value] of Object.entries({ AVT_DATA_DIR: directory, AVT_STATE_STORE: 'file', ADMIN_PASSCODE: 'admin-test-passcode', NEXT_PUBLIC_SUPABASE_URL: '', SUPABASE_SERVICE_ROLE_KEY: '' })) vi.stubEnv(key, value);
  delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime;
});
afterEach(async () => { vi.unstubAllEnvs(); delete (globalThis as { __avtRuntime?: unknown }).__avtRuntime; await rm(directory, { recursive: true, force: true }); });

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/report', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
const asAdmin = () => new Request('http://localhost/api/report', { headers: { cookie: `${ADMIN_COOKIE}=${issueToken(runtime().config, 'admin', 600)}` } });
const answer = { title: 'Plants', question: 'Call me on 9876543210', answer: 'Plants eat rocks.' };

describe('reporting an AI answer', () => {
  it('reaches the person running the app, without phone numbers', async () => {
    expect((await sendReport(post(answer))).status).toBe(200);
    const { reports } = await (await readInbox(asAdmin())).json();
    expect(reports).toHaveLength(1);
    expect(reports[0].answer).toBe('Plants eat rocks.');
    expect(reports[0].question).not.toContain('9876543210');
  });

  it('shows reports to the administrator only', async () => {
    expect((await readInbox(new Request('http://localhost/api/report'))).status).toBe(401);
  });

  it('refuses another site, an incomplete report and a flood', async () => {
    expect((await sendReport(post(answer, { origin: 'https://elsewhere.example' }))).status).toBe(403);
    expect((await sendReport(post({ title: 'x' }))).status).toBe(400);
    let last = 200;
    for (let i = 0; i < 25; i++) last = (await sendReport(post(answer))).status;
    expect(last).toBe(429);
  });
});

describe('deleting the parent account', () => {
  it('needs a signed-in parent', async () => {
    const response = await deleteAccount(new Request('http://localhost/api/account', { method: 'DELETE' }));
    expect(response.status).toBe(401);
  });
});
