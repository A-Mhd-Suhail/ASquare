/** Captures screens for visual review. Not part of the test suite. */
import { test } from '@playwright/test';
import { GEMINI_VOICE_URL } from '../playwright.config';
import { ask, open, withLearners } from '../tests/e2e/helpers';

const dir = 'docs/screenshots';
const shot = (page: import('@playwright/test').Page, name: string, full = false) => page.screenshot({ path: `${dir}/${name}.png`, fullPage: full });
const skipTo = async (page: import('@playwright/test').Page, n: number) => {
  for (let i = 0; i < n; i++) {
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'Skip', exact: true }).click({ timeout: 150 }).catch(() => undefined);
    await page.getByRole('button', { name: 'Next step' }).click({ timeout: 800 }).catch(() => undefined);
  }
  await page.waitForTimeout(3000);
};

test('screens', async ({ page, browser }) => {
  test.setTimeout(180_000);
  await withLearners(page, [{ grade: 'lkg', nickname: 'Asha' }]);
  await page.goto('/'); await page.getByRole('button', { name: 'Watch Tara explain' }).click(); await page.waitForTimeout(9000); await shot(page, '01-landing', true);
  await open(page, 'Teach me A, B, C'); await skipTo(page, 3); await shot(page, '02-letters');
  await page.goto('/dashboard'); await page.waitForTimeout(600); await shot(page, '03-dashboard', true);

  const older = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await withLearners(older, [{ grade: 'c3', nickname: 'Ravi' }]);
  await open(older, 'Teach me addition'); await skipTo(older, 4); await ask(older, 'What is a triangle?'); await older.waitForTimeout(5000); await shot(older, '04-interruption');
  await open(older, 'Why do plants need sunlight?'); await older.waitForTimeout(5000); await shot(older, '05-mock-ai');
  await open(older, 'Teach me fractions'); await skipTo(older, 8); await shot(older, '06-fractions');
  await open(older, 'What is 42 divided by 6?'); await skipTo(older, 2); await shot(older, '07-division');
  await open(older, 'What is 478 + 256?'); await skipTo(older, 3); await shot(older, '08-column');
  await older.goto('/curriculum'); await older.waitForTimeout(500); await shot(older, '09-curriculum');
  await older.goto('/onboarding'); await older.waitForTimeout(500); await shot(older, '10-onboarding', true);

  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await withLearners(phone, [{ grade: 'c1', nickname: 'Meena' }]);
  await open(phone, 'Teach me numbers from 1 to 10'); await skipTo(phone, 4); await shot(phone, '11-phone-classroom');
  await phone.goto('/dashboard'); await phone.waitForTimeout(500); await shot(phone, '12-phone-dashboard');

  // The parent's screens, on the server where Gemini is set up against a local imitation.
  const parent = await browser.newPage({ viewport: { width: 1280, height: 800 }, baseURL: GEMINI_VOICE_URL });
  await withLearners(parent, [{ grade: 'c3', nickname: 'Meena' }]);
  await parent.goto('/parent?tab=privacy');
  await parent.getByLabel('PIN', { exact: true }).fill('2468');
  await parent.getByLabel('PIN again').fill('2468');
  await parent.getByRole('button', { name: 'Create PIN' }).click();
  await parent.getByTestId('consent').getByRole('group').waitFor();
  await shot(parent, '13-parent-permission', true);
  await parent.getByRole('tab', { name: 'Setup and status' }).click();
  await parent.getByTestId('system-status').waitFor(); await shot(parent, '14-parent-setup', true);
  await parent.setViewportSize({ width: 390, height: 844 });
  await parent.getByRole('tab', { name: 'Permission and privacy' }).click();
  await parent.getByTestId('consent').getByRole('group').waitFor(); await shot(parent, '15-phone-permission', true);
});
