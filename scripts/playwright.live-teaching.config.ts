import { defineConfig, devices } from '@playwright/test';

/** Real-AI teaching check. Needs a server already running on port 3010 and AVT_LIVE_TEACHING=1. Costs requests. */
export default defineConfig({
  testDir: './live', testMatch: /live-teaching.*\.spec\.ts/, timeout: 3_600_000, workers: 1, fullyParallel: false, reporter: [['list']],
  use: { baseURL: 'http://localhost:3010', ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
});
