/** The live Groq test must never run, or look as if it passed, without a key and an explicit flag. */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const SCRIPT = path.resolve(import.meta.dirname, '../../scripts/groq-live.mjs');
let empty = '';
beforeAll(() => { empty = mkdtempSync(path.join(os.tmpdir(), 'avt-live-gate-')); });
afterAll(() => rmSync(empty, { recursive: true, force: true }));
// An empty folder, so no .env.local is read.
const run = (env: Record<string, string>) => spawnSync(process.execPath, [SCRIPT], { cwd: empty, env: { PATH: process.env.PATH ?? '', ...env } as unknown as NodeJS.ProcessEnv, encoding: 'utf8' });

describe('starting the live Groq test', () => {
  it('reports a missing key as blocked, not passed', () => {
    const result = run({ GROQ_LIVE_TEST: '1' });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('BLOCKED BY MISSING KEY');
  });

  it('does not run on a key alone', () => {
    const result = run({ GROQ_API_KEY: 'gsk-test' });
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('GROQ_LIVE_TEST=1');
    expect(`${result.stdout}${result.stderr}`).not.toContain('gsk-test');
  });

  it('is not part of any other command', () => {
    const { scripts } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, '../../package.json'), 'utf8')) as { scripts: Record<string, string> };
    expect(scripts['test:live:groq']).toBe('node scripts/groq-live.mjs');
    for (const [name, command] of Object.entries(scripts)) if (name !== 'test:live:groq') expect(command).not.toMatch(/groq-live|vitest\.groq|test:live:groq/);
  });
});
