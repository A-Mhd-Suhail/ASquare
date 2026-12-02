import { defineConfig, devices } from '@playwright/test';

/**
 * Browser checks for the teaching animations, on their own port and build:
 *   AVT_DIST_DIR=.next-anim npx next build --webpack
 *   npx playwright test -c playwright.anim.config.ts
 * The AI is the labelled mock. No real provider is contacted.
 */
export const ANIM_URL = 'http://localhost:3401';

const off = Object.fromEntries([
  'AI_PROVIDER', 'GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'GROQ_API_KEY', 'AI_API_KEY', 'AI_BASE_URL', 'SARVAM_API_KEY', 'AZURE_SPEECH_KEY',
  'STT_PROVIDER', 'TTS_PROVIDER', 'STT_API_KEY', 'TTS_API_KEY', 'GROQ_TTS_ENABLED', 'GROQ_FREE_TIER_ONLY', 'AI_BACKUP_ENABLED', 'APP_ACCESS_CODE',
  'NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'ANIMATION_PLANNER', 'TEACHING_MODE',
].map((name) => [name, '']));

export default defineConfig({
  testDir: 'tests/e2e-anim',
  outputDir: 'test-results/anim',
  workers: 3,
  timeout: 90_000,
  reporter: [['list']],
  use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: ANIM_URL },
  webServer: {
    command: 'npx next start -p 3401',
    url: `${ANIM_URL}/api/status`,
    reuseExistingServer: false,
    env: {
      ...off, AVT_DIST_DIR: '.next-anim', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1', ALLOW_ANONYMOUS_AI: '1',
      ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-anim',
      LIMIT_PER_MINUTE: '10000', LIMIT_DAILY_REQUESTS: '100000', LIMIT_PER_STUDENT_DAILY: '10000',
    },
  },
});
