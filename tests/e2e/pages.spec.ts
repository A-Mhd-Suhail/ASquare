import { expect, test } from '@playwright/test';
import { ask, room, withLearners } from './helpers';

/** Every page opens cleanly, fits a phone, and never sits on a loading message forever. */
const ROUTES = ['/', '/about', '/delete-account', '/books', '/classroom', '/curriculum', '/dashboard', '/onboarding', '/parent', '/privacy', '/progress', '/test', '/test/written'];

for (const route of ROUTES) {
  test(`page ${route} opens without errors and fits a phone`, async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text().slice(0, 140)}`); });
    page.on('pageerror', (e) => problems.push(`exception: ${e.message.slice(0, 140)}`));
    page.on('requestfailed', (r) => problems.push(`request failed: ${new URL(r.url()).pathname}`));
    page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/')) problems.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`); });
    await page.setViewportSize({ width: 375, height: 800 });
    const response = await page.goto(route);
    expect(response?.status(), route).toBeLessThan(400);
    await page.waitForLoadState('networkidle');
    // A loading message that never goes away is a stuck page.
    await expect(page.getByText(/^(Loading|Opening the classroom)/)).toHaveCount(0, { timeout: 10_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `${route} overflows sideways`).toBe(true);
    expect(problems, route).toEqual([]);
  });
}

test('an unknown page shows a helpful message, not a blank screen or a stack trace', async ({ page }) => {
  const response = await page.goto('/this-page-does-not-exist');
  expect(response?.status()).toBe(404);
  await expect(page.locator('body')).not.toContainText(/at .*\.(js|ts):\d+|node_modules/);
  await expect(page.getByRole('link').first()).toBeVisible();
});

test('a question asked while offline ends in a message the child can act on, not a stuck screen', async ({ page, context }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await expect(room(page)).toBeVisible();
  await context.setOffline(true);
  await ask(page, 'Why do plants need sunlight?');
  await expect(room(page)).toHaveAttribute('data-phase', 'error', { timeout: 30_000 });
  await expect(page.getByTestId('error').getByRole('button').first()).toBeVisible();
  await expect(page.getByTestId('caption')).not.toContainText(/TypeError|Failed to fetch|undefined/);
  await context.setOffline(false);
  await page.getByTestId('error').getByRole('button').first().click();
  await expect(room(page)).not.toHaveAttribute('data-phase', 'error', { timeout: 30_000 });
});
