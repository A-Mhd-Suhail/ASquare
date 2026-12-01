/**
 * Starts the LIVE Groq test: real requests, charged to your Groq account. It
 * runs only when you ask for it by name, with a key and an explicit flag, and it
 * sends only made-up school questions and speech made by this computer.
 * It is never part of `npm test`, `npm run check` or any build.
 *
 * Run: GROQ_LIVE_TEST=1 npm run test:live:groq
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const setting = (name) => process.env[name]?.trim() ?? '';

if (!setting('GROQ_API_KEY')) {
  console.error('BLOCKED BY MISSING KEY: GROQ_API_KEY is empty, so no live test ran. Nothing was sent.\nAdd the key to .env.local (never to chat or git). This is not a pass.');
  process.exit(2);
}
if (setting('GROQ_LIVE_TEST') !== '1') {
  console.error('NOT RUN: live requests are charged, so they need an explicit flag. Nothing was sent.\nRun: GROQ_LIVE_TEST=1 npm run test:live:groq');
  process.exit(2);
}

const address = setting('GROQ_BASE_URL');
const real = !address || new URL(address).hostname === 'api.groq.com';
const speech = /^(1|true|yes)$/i.test(setting('GROQ_TTS_ENABLED'));
console.log(real ? 'LIVE run against api.groq.com.' : `IMITATION run: GROQ_BASE_URL points elsewhere (${new URL(address).host}). Results are NOT from Groq.`);
console.log(`
Calls that may be charged (list prices of 1 December 2026):
  - 1 model list request (free)
  - about 25 teaching requests with ${setting('GROQ_CHAT_MODEL') || 'openai/gpt-oss-120b'}, some cut off on purpose (about $0.015)
  - about 4 requests meant to be refused, such as a wrong key (not normally charged)
  - about 15 short transcriptions with ${setting('GROQ_STT_MODEL') || 'whisper-large-v3-turbo'}, each billed as 10 seconds (under $0.01)${setting('GROQ_LIVE_ACCURACY') === '1' ? '\n  - 8 more with the accuracy model (under $0.01)' : ''}
  - ${speech ? '1 English sentence of speech (about $0.002)' : 'no speech (GROQ_TTS_ENABLED is off)'}
The run stops itself after 50 requests.
Only made-up questions are sent. No child's data is used.
`);

const run = spawnSync(process.execPath, [path.resolve('node_modules/vitest/vitest.mjs'), 'run', '-c', 'vitest.groq.config.ts'], {
  stdio: 'inherit', env: { ...process.env, GROQ_LIVE_TEST: '1' },
});
console.log(`\nReport: test-results/live-groq/report.md`);
process.exit(run.status ?? 1);
