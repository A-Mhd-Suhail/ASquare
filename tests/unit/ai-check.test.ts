/** The key check for Groq (scripts/ai-check.mjs), run as a real process against a local imitation of Groq. */
import { execFile } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createFakeGroq } from '../fakes/groq-fake.mjs';

interface Entry { method: string; path: string; headers: Record<string, string>; body: unknown; abandoned: boolean }
const fake = createFakeGroq({ delays: { firstToken: 1, chunk: 1 } }) as { server: import('node:http').Server; log: Entry[]; queue: unknown[] };
const SCRIPT = fileURLToPath(new URL('../../scripts/ai-check.mjs', import.meta.url));
const KEY = 'gsk-ai-check-test-key-0123456789';
const REVIEW = 'Reviewed by the parent, 2026-12-01, terms read';
let base = '';
let cwd = '';

beforeAll(async () => {
  await new Promise<void>((r) => fake.server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(fake.server.address() as AddressInfo).port}/openai/v1`;
  // A fresh folder with no .env.local, so nothing from the developer's machine is loaded.
  cwd = mkdtempSync(join(tmpdir(), 'ai-check-'));
});
afterAll(() => {
  fake.server.closeAllConnections();
  fake.server.close();
  rmSync(cwd, { recursive: true, force: true });
});
beforeEach(() => { fake.log.length = 0; fake.queue.length = 0; });

interface RunResult { code: number; output: string }

function run(env: Record<string, string>): Promise<RunResult> {
  return new Promise((resolve) => {
    const settings = { PATH: process.env.PATH ?? '', ...env } as unknown as NodeJS.ProcessEnv;
    execFile(process.execPath, [SCRIPT], { cwd, env: settings, timeout: 30_000 }, (error, stdout, stderr) => {
      const code = error ? (typeof error.code === 'number' ? error.code : 1) : 0;
      resolve({ code, output: `${stdout}\n${stderr}` });
    });
  });
}

const groqEnv = (extra: Record<string, string> = {}) => ({ AI_PRIMARY_PROVIDER: 'groq', GROQ_API_KEY: KEY, GROQ_BASE_URL: base, ...extra });
const approved = { GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: REVIEW, PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq' };

describe('ai:check for Groq', () => {
  it('a key alone sends nothing and exits 1', async () => {
    const result = await run(groqEnv());
    expect(result.code).toBe(1);
    expect(fake.log).toHaveLength(0);
    expect(result.output).toContain('GROQ_API_KEY: filled in');
    expect(result.output).toContain('GROQ_CHILD_APP_APPROVED: false');
    expect(result.output).toContain('Groq is switched off');
    expect(result.output).toContain('docs/API-KEY-SETUP.md');
    expect(result.output).toContain('Nothing was generated.');
    expect(result.output).not.toContain(KEY);
  });

  it('with everything approved, lists the models for this key and exits 0', async () => {
    const result = await run(groqEnv(approved));
    expect(result.code).toBe(0);
    expect(result.output).toContain('OK  Teaching: openai/gpt-oss-120b is listed for this key.');
    expect(result.output).toContain('OK  Speech to text: whisper-large-v3-turbo is listed for this key.');
    expect(result.output).toContain('Nothing was generated.');
    expect(fake.log).toHaveLength(1);
    expect(fake.log[0].method).toBe('GET');
    expect(fake.log[0].path).toBe('/models');
    expect(fake.log[0].headers.authorization).toBe(`Bearer ${KEY}`);
    expect(result.output).not.toContain(KEY);
    expect(result.output).not.toContain(REVIEW);
  });

  it('exits 1 when the chosen chat model is not listed', async () => {
    const result = await run(groqEnv({ ...approved, GROQ_CHAT_MODEL: 'no-such-model' }));
    expect(result.code).toBe(1);
    expect(result.output).toContain('FAILED  Teaching: no-such-model is not listed. Set GROQ_CHAT_MODEL to a listed model.');
    expect(result.output).toContain('OK  Speech to text');
    expect(result.output).not.toContain(KEY);
  });
});
