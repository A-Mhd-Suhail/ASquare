/**
 * Measures interface response times in headless Chromium against the local
 * production build, using built-in lessons. AI and real speech engine latency
 * are NOT covered: they need live providers and real voices.
 */
import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ask, room, withLearners } from '../tests/e2e/helpers';

test('response times', async ({ page }) => {
  test.setTimeout(300_000);
  await withLearners(page, [{ grade: 'c2' }]);
  for (let run = 0; run < 20; run++) {
    await page.goto('/classroom');
    await ask(page, `Teach me the table of ${(run % 9) + 2}`);
    await expect(page.locator('[data-section="s1"] [data-element]').first()).toBeVisible();
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
    await page.waitForTimeout(250);
    await page.getByTestId('pause').click();
    await page.waitForTimeout(100);
    await page.getByTestId('continue').click();
    await page.waitForTimeout(150);
    await ask(page, 'What is 2 + 3?');
    await expect(page.locator('[data-section="s2"] [data-element]').first()).toBeAttached({ timeout: 20_000 });
    await page.waitForTimeout(150);
  }
  const metrics = await page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:metrics') ?? '[]') as { name: string; ms: number }[]);
  const names = [...new Set(metrics.map((m) => m.name))];
  const summary = names.map((name) => {
    const values = metrics.filter((m) => m.name === name).map((m) => m.ms).sort((a, b) => a - b);
    return { name, samples: values.length, medianMs: values[Math.floor(values.length / 2)], p95Ms: values[Math.min(values.length - 1, Math.floor(values.length * 0.95))], maxMs: values.at(-1) };
  });
  console.table(summary);
  writeFileSync('docs/performance.json', JSON.stringify({ measuredAt: new Date().toISOString(), environment: 'headless Chromium, local production build, built-in lessons, speech test double', summary }, null, 2));
});
