import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

/**
 * The real tracker (MediaPipe, served by this app) with the browser's made-up camera. There is no
 * hand in that picture, so this proves it loads and runs on the device and contacts nobody else;
 * whether it follows a real hand well can only be tried by a person.
 */
test.use({ permissions: ['camera'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } });

test('the on-device hand tracker starts, looks, and sends nothing anywhere else', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  const elsewhere: string[] = [];
  const loaded: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (!['localhost', '127.0.0.1'].includes(url.hostname) && !['data:', 'blob:'].includes(url.protocol)) elsewhere.push(r.url());
    if (url.pathname.startsWith('/hands/')) loaded.push(url.pathname);
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (/Content Security Policy|Hand (control|tracking)/i.test(m.text())) errors.push(m.text()); });
  await page.goto('/dashboard');
  await page.getByTestId('hand-toggle').click();
  await page.getByTestId('hand-start').click();
  await expect(page.getByTestId('hand-layer')).toHaveAttribute('data-status', 'on', { timeout: 45_000 });
  await page.waitForTimeout(3000);
  await expect(page.getByTestId('hand-layer')).toContainText('Show me your hand');
  expect(loaded).toContain('/hands/hand_landmarker.task');
  expect(loaded.some((p) => p.endsWith('.wasm'))).toBe(true);
  expect(errors).toEqual([]);
  expect(elsewhere).toEqual([]);

  // Turning it off lets go of the camera.
  await page.getByTestId('hand-stop').click();
  await expect(page.getByTestId('hand-layer')).toHaveCount(0);
});
