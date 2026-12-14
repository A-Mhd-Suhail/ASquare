import { expect, test } from '@playwright/test';
import { cameraOfADrawnHand } from '../fixtures/drawn-hand';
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

test('the real tracker follows a drawn hand in a camera picture, and its pinch clicks', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await page.addInitScript(cameraOfADrawnHand);
  await page.addInitScript(() => localStorage.setItem('avt:v1:hand-no-dwell', '1'));
  const fellBack: string[] = [];
  page.on('console', (m) => { if (m.text().includes('beside the page failed')) fellBack.push(m.text()); });
  await page.goto('/dashboard');
  await page.getByTestId('hand-toggle').click();
  await page.getByTestId('hand-start').click();
  const cursor = page.getByTestId('hand-cursor');
  await expect(cursor).toBeVisible({ timeout: 45_000 });
  // It runs in a worker, so the page itself never stops to look at the camera.
  expect(fellBack).toEqual([]);

  const move = (to: Record<string, number>) => page.evaluate((next) => Object.assign((window as unknown as { __cam: object }).__cam, next), to);
  const link = page.locator('nav[aria-label="Main"] a[href="/progress"]');
  const box = (await link.boundingBox())!;
  const target = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // Steer the drawn hand, as a person would, until the pointer is on the link.
  const hand = { x: 320, y: 300 };
  await expect.poll(async () => {
    const at = await cursor.evaluate((el) => (/translate\(([-\d.]+)px, ([-\d.]+)px/.exec(el.style.transform) ?? ['', '0', '0']).slice(1).map(Number));
    const off = [target.x - at[0], target.y - at[1]];
    hand.x = Math.max(90, Math.min(560, hand.x - off[0] * 0.1));
    hand.y = Math.max(130, Math.min(440, hand.y + off[1] * 0.1));
    await move(hand);
    return Math.hypot(off[0], off[1]);
  }, { intervals: [250], timeout: 30_000 }).toBeLessThan(12);
  await expect(link).toHaveAttribute('data-hand-over', '');
  await move({ pinch: 1 });
  await page.waitForTimeout(500);
  await move({ pinch: 0 });
  await expect(page).toHaveURL(/\/progress$/);
});
