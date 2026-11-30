import { existsSync } from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

/** LIVE checks against real providers. They cost money. Never part of `npm test`. */
export default defineConfig({
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  test: { include: ['tests/live/**/*.live.ts'], environment: 'node', testTimeout: 180_000, fileParallelism: false },
});
