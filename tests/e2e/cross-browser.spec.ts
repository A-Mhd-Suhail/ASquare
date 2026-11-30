import { expect, test } from '@playwright/test';
import { ask, fastForward, room, sections, withLearners } from './helpers';

test('a built-in lesson, an interruption and a resume work', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await withLearners(page, [{ grade: 'c1' }]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(page.locator('[data-element="ex1-set"]')).toBeVisible({ timeout: 40_000 });
  await page.getByTestId('pause').click();
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  await ask(page, 'What is 2 + 2?');
  await expect(sections(page)).toHaveCount(2);
  await fastForward(page);
  expect(errors).toEqual([]);
});

test('nothing overflows sideways', async ({ page }) => {
  await withLearners(page, [{ grade: 'c4' }]);
  for (const path of ['/', '/onboarding', '/dashboard', '/curriculum', '/progress', '/privacy', '/classroom?q=Teach%20me%20multiplication']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, path).toBeLessThanOrEqual(1);
  }
  // The board keeps a useful share of the screen.
  const board = (await page.getByTestId('board').boundingBox())!;
  const height = page.viewportSize()!.height;
  expect(board.height / height).toBeGreaterThan(0.35);
});

test('without browser speech recognition the child is told, and can type', async ({ page, browserName }) => {
  test.skip(browserName !== 'firefox', 'checks the real behaviour of a browser without recognition');
  // No speech doubles here: this is what Firefox really offers.
  await withLearners(page, [{ grade: 'c1' }], { speech: false });
  await page.goto('/classroom');
  const supported = await page.evaluate(() => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
  test.skip(supported, 'this build has speech recognition');
  await page.getByRole('button', { name: 'Ask with your voice' }).click();
  await expect(page.getByTestId('mic-message')).toContainText('This browser cannot listen to your voice');
  await ask(page, 'What is 1 + 1?');
  await expect(page.locator('[data-element="doubt-set"]')).toBeVisible({ timeout: 40_000 });
});
