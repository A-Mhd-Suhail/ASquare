import { defineConfig, devices } from '@playwright/test';

/**
 * Two servers from one production build:
 *  - "mock": the real pipeline with a clearly labelled mock AI provider.
 *  - "bare": no AI credentials at all, to prove what works and how failures look.
 *  - "gemini": the real Gemini adapter pointed at a local imitation of Google's
 *    API, with Claude configured but switched off.
 *  - "providers": the OpenAI compatible and Sarvam adapters pointed at a local
 *    imitation, for voice, concurrency and privacy checks.
 *  - "unapproved": keys present but approvals missing, to prove nothing is sent.
 *  - "gemini voice": teaching, listening and speaking all through the Gemini
 *    adapters against the imitation, with a parent giving permission first.
 *  - "groq": the planned setup through the real Groq adapters against a local
 *    imitation, with the experimental English voice switched on.
 *  - "groq free": the same adapters in free-tier-only mode, as the owner runs them.
 * No real AI or voice provider is ever contacted. Every provider setting is
 * overridden here, so keys in .env.local are not used.
 */
export const MOCK_URL = 'http://localhost:3201';
export const BARE_URL = 'http://localhost:3202';
export const GEMINI_URL = 'http://localhost:3203';
export const FAKE_GEMINI_URL = 'http://127.0.0.1:3299';
export const PROVIDERS_URL = 'http://localhost:3205';
export const UNAPPROVED_URL = 'http://localhost:3206';
export const FAKE_PROVIDERS_URL = 'http://127.0.0.1:3298';
export const GEMINI_VOICE_URL = 'http://localhost:3204';
export const FAKE_GEMINI_VOICE_URL = 'http://127.0.0.1:3297';
export const GROQ_URL = 'http://localhost:3207';
export const FAKE_GROQ_URL = 'http://127.0.0.1:3296';
/** The owner's setup: free-tier-only mode, with device voices. */
export const FREE_URL = 'http://localhost:3208';
export const FAKE_FREE_URL = 'http://127.0.0.1:3295';
/** The family code of the "gemini voice" and "groq" servers. */
export const FAMILY_CODE = 'e2e-family-code';
/** Recognisable stand-ins for keys, so a test can prove they never reach the browser. */
export const CANARY = { gemini: 'avt-canary-gemini', claude: 'avt-canary-claude', groq: 'avt-canary-groq' };
/** Calls allowed to run at once on the "providers" server. */
export const AT_ONCE = { chat: 3, stt: 2, tts: 3 };

const NO_PROVIDERS = {
  // The test servers imitate paid providers, so the zero-billing default for a live server is off here. tests/unit/zero-billing.test.ts covers it.
  ZERO_BILLING_MODE: 'false',
  AI_PRIMARY_PROVIDER: '', AI_PROVIDER: '', GEMINI_API_KEY: '', GEMINI_MODEL: '', GEMINI_BASE_URL: '', AI_BACKUP_ENABLED: '', AI_BACKUP_PROVIDER: '',
  ANTHROPIC_MODEL: '', AI_DAILY_CALL_LIMIT: '', AI_CALLS_PER_MINUTE: '', AI_EFFORT: '', AI_TIMEOUT_MS: '', TEACHING_MODE: '', APP_SECRET: '', TRUST_PROXY: '',
  ANTHROPIC_API_KEY: '', ANTHROPIC_BASE_URL: '', AI_API_KEY: '', AI_BASE_URL: '', AI_MODEL: '',
  STT_BASE_URL: '', STT_API_KEY: '', STT_MODEL: '', TTS_BASE_URL: '', TTS_API_KEY: '', TTS_MODEL: '', TTS_VOICE: '',
  NEXT_PUBLIC_SUPABASE_URL: '', NEXT_PUBLIC_SUPABASE_ANON_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '', APP_ACCESS_CODE: '', ALLOW_ANONYMOUS_AI: '',
  STT_PROVIDER: '', TTS_PROVIDER: '', SARVAM_API_KEY: '', SARVAM_BASE_URL: '', AZURE_SPEECH_KEY: '', AZURE_SPEECH_ENDPOINT: '', AZURE_SPEECH_REGION: '', AZURE_SPEECH_TTS_URL: '',
  PRIVACY_APPROVED_PROVIDERS: '', PAID_APPROVED_PROVIDERS: '', GEMINI_CHILD_USE_PERMISSION: '', BROWSER_CLOUD_SPEECH_APPROVED: '',
  AI_MAX_CONCURRENT: '', STT_MAX_CONCURRENT: '', TTS_MAX_CONCURRENT: '', QUEUE_WAIT_MS: '', ANIMATION_PLANNER: '',
  GEMINI_CHILD_APP_APPROVED: '', GEMINI_FREE_PLAN: '', GEMINI_TEACHING_MODEL: '', GEMINI_STT_MODEL: '', GEMINI_STT_LIVE_MODEL: '', GEMINI_TTS_MODEL: '', GEMINI_TTS_VOICE: '',
  AZURE_SPEECH_ENABLED: '', ANTHROPIC_ENABLED: '', DATA_RETENTION_DAYS: '',
  GROQ_API_KEY: '', GROQ_BASE_URL: '', GROQ_CHILD_APP_APPROVED: '', GROQ_CHILD_USE_REVIEW: '', GROQ_CHAT_MODEL: '', GROQ_FALLBACK_MODEL: '', GROQ_STT_MODEL: '', GROQ_STT_ACCURACY_MODEL: '',
  GROQ_STT_ACCURACY_LANGUAGES: '', GROQ_TTS_ENABLED: '', GROQ_TTS_MODEL: '', GROQ_TTS_VOICE: '', GROQ_MAX_COMPLETION_TOKENS: '', GROQ_FREE_TIER_ONLY: '', GROQ_ACCOUNT_HOLDER_ADULT: '', GROQ_VISION_ENABLED: '', GROQ_VISION_MODEL: '',
};

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 4,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: { baseURL: MOCK_URL, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } }, testIgnore: /cross-browser|voice-activity|gemini|providers|groq/ },
    { name: 'groq-free', testMatch: /groq-free\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: FREE_URL } },
    { name: 'groq', testMatch: /groq\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: GROQ_URL } },
    { name: 'gemini-voice', testMatch: /gemini-voice\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: GEMINI_VOICE_URL } },
    // One server whose request log is part of what is tested, so these run in order.
    { name: 'providers', testMatch: /providers\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: PROVIDERS_URL } },
    // Shares one server whose quota state is part of what is tested, so these run in order.
    { name: 'gemini', testMatch: /(^|\/)gemini\.spec/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, baseURL: GEMINI_URL } },
    { name: 'voice-activity', testMatch: /voice-activity/, use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', testMatch: /cross-browser/, use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', testMatch: /cross-browser/, use: { ...devices['Desktop Safari'] } },
    { name: 'phone', testMatch: /cross-browser/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: [
    {
      command: 'npx next start -p 3201',
      url: `${MOCK_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', AI_PRIMARY_PROVIDER: 'mock', AVT_ALLOW_MOCK: '1', ALLOW_ANONYMOUS_AI: '1',
        ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-mock', RECRUITER_APPROVAL_CODE: 'e2e-recruiter-code',
        // The speech test double stands in for a browser that recognises speech through its maker.
        BROWSER_CLOUD_SPEECH_APPROVED: 'true', APP_SECRET: 'e2e-only-secret',
        LIMIT_PER_MINUTE: '10000', LIMIT_DAILY_REQUESTS: '100000', LIMIT_PER_STUDENT_DAILY: '10000',
      },
    },
    {
      command: 'npx next start -p 3202',
      url: `${BARE_URL}/api/status`,
      reuseExistingServer: false,
      env: { ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-bare' },
    },
    { command: 'node tests/fakes/gemini-fake.mjs 3299', url: `${FAKE_GEMINI_URL}/__log`, reuseExistingServer: false },
    { command: 'node tests/fakes/providers-fake.mjs 3298', url: `${FAKE_PROVIDERS_URL}/__log`, reuseExistingServer: false },
    {
      command: 'npx next start -p 3205',
      url: `${PROVIDERS_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', AI_PRIMARY_PROVIDER: 'openai-compatible', AI_BASE_URL: `${FAKE_PROVIDERS_URL}/v1`, AI_MODEL: 'fake-teacher', AI_API_KEY: CANARY.claude,
        STT_PROVIDER: 'sarvam', TTS_PROVIDER: 'sarvam', SARVAM_API_KEY: CANARY.gemini, SARVAM_BASE_URL: FAKE_PROVIDERS_URL,
        // Approvals for the local imitation only. Nothing leaves this machine.
        PRIVACY_APPROVED_PROVIDERS: '127.0.0.1,sarvam', PAID_APPROVED_PROVIDERS: 'sarvam',
        AI_MAX_CONCURRENT: String(AT_ONCE.chat), STT_MAX_CONCURRENT: String(AT_ONCE.stt), TTS_MAX_CONCURRENT: String(AT_ONCE.tts), QUEUE_WAIT_MS: '30000',
        ALLOW_ANONYMOUS_AI: '1', ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-providers',
        LIMIT_PER_MINUTE: '10000', LIMIT_DAILY_REQUESTS: '100000', LIMIT_PER_STUDENT_DAILY: '10000', LIMIT_DAILY_USD: '100', LIMIT_MONTHLY_USD: '1000',
      },
    },
    {
      command: 'npx next start -p 3206',
      url: `${UNAPPROVED_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e',
        // Gemini with privacy and spending approval but no permission for children.
        AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: CANARY.gemini, GEMINI_BASE_URL: `${FAKE_PROVIDERS_URL}/blocked`,
        // Claude and both speech services with keys but no approval at all.
        AI_BACKUP_ENABLED: 'true', ANTHROPIC_API_KEY: CANARY.claude, ANTHROPIC_BASE_URL: `${FAKE_PROVIDERS_URL}/blocked`,
        STT_PROVIDER: 'sarvam', SARVAM_API_KEY: CANARY.gemini, SARVAM_BASE_URL: `${FAKE_PROVIDERS_URL}/blocked`,
        TTS_PROVIDER: 'azure', AZURE_SPEECH_KEY: CANARY.claude, AZURE_SPEECH_TTS_URL: `${FAKE_PROVIDERS_URL}/blocked/text-to-speech`,
        PRIVACY_APPROVED_PROVIDERS: 'gemini', PAID_APPROVED_PROVIDERS: 'gemini',
        ALLOW_ANONYMOUS_AI: '1', ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-unapproved',
      },
    },
    { command: 'node tests/fakes/groq-fake.mjs 3296', url: `${FAKE_GROQ_URL}/__log`, reuseExistingServer: false },
    {
      command: 'npx next start -p 3207',
      url: `${GROQ_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        // No provider is named: Groq is what the app chooses by itself.
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', GROQ_API_KEY: CANARY.groq, GROQ_BASE_URL: `${FAKE_GROQ_URL}/openai/v1`, GROQ_TTS_ENABLED: 'true',
        // Approvals for the local imitation only. Nothing reaches Groq.
        GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'local imitation only, no Groq calls', PRIVACY_APPROVED_PROVIDERS: 'groq', PAID_APPROVED_PROVIDERS: 'groq',
        APP_ACCESS_CODE: FAMILY_CODE, ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-groq',
        LIMIT_PER_MINUTE: '10000', LIMIT_PER_STUDENT_DAILY: '10000', LIMIT_PER_SESSION: '10000', LIMIT_DAILY_USD: '100', LIMIT_MONTHLY_USD: '1000',
      },
    },
    { command: 'node tests/fakes/groq-fake.mjs 3295', url: `${FAKE_FREE_URL}/__log`, reuseExistingServer: false },
    {
      command: 'npx next start -p 3208',
      url: `${FREE_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', GROQ_API_KEY: CANARY.groq, GROQ_BASE_URL: `${FAKE_FREE_URL}/openai/v1`,
        // The answers "Groq Setup.command" records, for the local imitation only. No approval to be charged.
        GROQ_FREE_TIER_ONLY: 'true', GROQ_ACCOUNT_HOLDER_ADULT: 'true', GROQ_CHILD_APP_APPROVED: 'true', GROQ_CHILD_USE_REVIEW: 'local imitation only, no Groq calls', PRIVACY_APPROVED_PROVIDERS: 'groq',
        APP_ACCESS_CODE: FAMILY_CODE, ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-free',
      },
    },
    { command: 'node tests/fakes/gemini-fake.mjs 3297', url: `${FAKE_GEMINI_VOICE_URL}/__log`, reuseExistingServer: false },
    {
      command: 'npx next start -p 3204',
      url: `${GEMINI_VOICE_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', GEMINI_API_KEY: CANARY.gemini, GEMINI_BASE_URL: FAKE_GEMINI_VOICE_URL,
        AI_PRIMARY_PROVIDER: 'gemini', STT_PROVIDER: 'gemini', TTS_PROVIDER: 'gemini',
        // Approvals for the local imitation only. Nothing reaches Google.
        GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_FREE_PLAN: 'false', GEMINI_CHILD_USE_PERMISSION: 'local imitation only, no Google calls', PRIVACY_APPROVED_PROVIDERS: 'gemini', PAID_APPROVED_PROVIDERS: 'gemini',
        APP_ACCESS_CODE: FAMILY_CODE, ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-gemini-voice', LIMIT_DAILY_USD: '100', LIMIT_MONTHLY_USD: '1000',
      },
    },
    {
      command: 'npx next start -p 3203',
      url: `${GEMINI_URL}/api/status`,
      reuseExistingServer: false,
      env: {
        ...NO_PROVIDERS, AVT_DIST_DIR: '.next-e2e', AI_PRIMARY_PROVIDER: 'gemini', GEMINI_API_KEY: CANARY.gemini, GEMINI_BASE_URL: FAKE_GEMINI_URL,
        // Approvals for the local imitation only. Nothing reaches Google.
        GEMINI_CHILD_APP_APPROVED: 'true', GEMINI_FREE_PLAN: 'false', GEMINI_CHILD_USE_PERMISSION: 'local imitation only, no Google calls', PRIVACY_APPROVED_PROVIDERS: 'gemini', PAID_APPROVED_PROVIDERS: 'gemini',
        // This server is about teaching. Voice through Gemini has its own server.
        STT_PROVIDER: 'none', TTS_PROVIDER: 'none', BROWSER_CLOUD_SPEECH_APPROVED: 'true',
        ANTHROPIC_API_KEY: CANARY.claude, ANTHROPIC_BASE_URL: `${FAKE_GEMINI_URL}/anthropic`, AI_BACKUP_PROVIDER: 'anthropic', AI_BACKUP_ENABLED: 'false',
        ALLOW_ANONYMOUS_AI: '1', ADMIN_PASSCODE: 'e2e-admin-passcode', AVT_DATA_DIR: 'test-results/data-gemini',
        LIMIT_PER_MINUTE: '10000', LIMIT_DAILY_REQUESTS: '100000', LIMIT_PER_STUDENT_DAILY: '10000', LIMIT_PER_SESSION: '10000', LIMIT_DAILY_USD: '100', LIMIT_MONTHLY_USD: '1000',
      },
    },
  ],
});
