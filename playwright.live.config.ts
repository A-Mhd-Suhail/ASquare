/**
 * LIVE checks against the real Google Gemini API, using GEMINI_API_KEY from
 * .env.local. They send real questions and use your quota (about 5 to 12
 * requests per run). Claude is forced off. Read docs/SETUP-AI.md first,
 * including Google's terms about users under 18.
 */
import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

export const LIVE_URL = 'http://localhost:3204';

export default defineConfig({
  testDir: './tests/live',
  timeout: 240_000,
  expect: { timeout: 60_000 },
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: 'test-results/live',
  use: { ...devices['Desktop Chrome'], baseURL: LIVE_URL, screenshot: 'only-on-failure' },
  webServer: {
    command: 'npx next start -p 3204',
    url: `${LIVE_URL}/api/status`,
    reuseExistingServer: false,
    env: {
      AVT_DIST_DIR: '.next-live', AI_PRIMARY_PROVIDER: 'gemini',
      // Server voice is not part of this run.
      STT_PROVIDER: 'none', TTS_PROVIDER: 'none',
      // Claude cannot be reached from this run.
      AI_BACKUP_ENABLED: 'false', ANTHROPIC_API_KEY: '', ANTHROPIC_BASE_URL: '',
      ALLOW_ANONYMOUS_AI: '1', APP_ACCESS_CODE: '', ADMIN_PASSCODE: 'live-check-passcode', AVT_DATA_DIR: 'test-results/data-live',
      NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '',
    },
  },
});
