import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

/** The LIVE Groq test. It costs money. Start it only with: GROQ_LIVE_TEST=1 npm run test:live:groq */
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  // GROQ_LIVE_VERIFY=1 runs only the six request check.
  test: { include: [process.env.GROQ_LIVE_VERIFY === '1' ? 'tests/live/groq/verify.check.ts' : 'tests/live/groq/groq.check.ts'],environment: 'node', testTimeout: 180_000, fileParallelism: false, disableConsoleIntercept: true },
});
