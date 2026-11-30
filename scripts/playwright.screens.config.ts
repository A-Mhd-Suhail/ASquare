import path from 'node:path';
import base from '../playwright.config';

const config = { ...base, testDir: '.', testMatch: new RegExp(`${process.env.AVT_SCRIPT ?? 'screenshots'}\\.spec`), outputDir: '../test-results/screens', reporter: 'list', projects: [{ name: 'screens', use: { viewport: { width: 1280, height: 800 } } }],
  webServer: (base.webServer as { cwd?: string }[]).map((s) => ({ ...s, cwd: path.resolve(import.meta.dirname, '..') })) };

export default config;
