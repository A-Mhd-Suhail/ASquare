/**
 * Check My Written Work in Chromium with a FAKE CAMERA that shows a drawn picture
 * of a wrong column sum. The reading is this Mac's real reader. This proves the
 * flow, not that a real child's handwriting on a real camera is read well.
 */
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${path.resolve('tests/fixtures/work-wrong.mjpeg')}`] },
});

declare global { interface Window { __cameraAsked: number; __tracks: MediaStreamTrack[] } }

test('the camera runs only when started; a wrong step is marked on the paper and can be corrected', async ({ page }) => {
  test.setTimeout(240_000);
  const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.addInitScript((id) => {
    const profiles = JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { id: string; camera?: boolean }[];
    localStorage.setItem('avt:v1:profiles', JSON.stringify(profiles.map((p) => (p.id === id ? { ...p, camera: true } : p))));
    window.__cameraAsked = 0;
    window.__tracks = [];
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => { window.__cameraAsked++; const s = await real(c); window.__tracks.push(...s.getTracks()); return s; };
  }, learner.id);
  const live = () => page.evaluate(() => window.__tracks.filter((t) => t.readyState === 'live').length);

  await page.goto('/test');
  await page.getByRole('link', { name: 'Check My Written Work' }).click();
  await page.getByLabel('The sum you are solving (optional)').fill('47 + 38');
  expect(await page.evaluate(() => window.__cameraAsked)).toBe(0);
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('camera-on')).toBeVisible();
  // The camera has a screen of its own: the picture, a shutter button and Stop.
  await expect(page.getByTestId('camera-mode')).toBeVisible();
  expect(await page.getByTestId('camera-mode').evaluate((e) => { const b = e.getBoundingClientRect(); return b.width >= innerWidth - 1 && b.height >= innerHeight - 1; })).toBe(true);
  await page.getByRole('button', { name: 'Stop camera' }).click();
  await expect(page.getByTestId('camera-mode')).toHaveCount(0);
  await expect(page.getByTestId('camera-on')).toHaveCount(0);
  expect(await live()).toBe(0);

  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('camera-hint')).toContainText('Looks clear', { timeout: 15_000 });
  await page.getByRole('button', { name: 'Capture', exact: true }).click();
  // One picture is enough: the camera is off as soon as it is taken.
  await expect(page.getByRole('button', { name: 'Check My Work' })).toBeVisible();
  await expect(page.getByTestId('camera-mode')).toHaveCount(0);
  await expect.poll(live).toBe(0);
  await expect(page.getByTestId('camera-on')).toHaveCount(0);
  await page.getByRole('button', { name: 'Check My Work' }).click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'mistake', { timeout: 200_000 });
  const lines = page.getByTestId('work-line');
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(1)).toHaveAttribute('data-verdict', 'wrong');
  await expect(lines.nth(1)).toContainText('= 85');
  await expect(page.locator('[data-testid="mark-box"][data-verdict="wrong"]')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/written-work.png', fullPage: true });

  await page.getByLabel('Line 2').fill('= 85');
  await page.getByLabel('Line 3').fill('Ans: 85');
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'correct');
  const saved = await page.evaluate((id) => localStorage.getItem(`avt:v1:p:${id}:records:work`)!, learner.id);
  expect(JSON.parse(saved)).toHaveLength(1);
  expect(saved).not.toContain('data:image');
});

test('without the parent’s camera permission the camera cannot be started, and steps can be typed', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/written');
  await expect(page.getByTestId('camera-not-allowed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start camera' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Type my steps instead' }).click();
  await page.getByLabel('Line 1').fill('12 x 4 = 46');
  await page.getByRole('button', { name: 'Check my steps' }).click();
  await expect(page.getByTestId('work-line')).toHaveAttribute('data-verdict', 'wrong');
  await expect(page.getByTestId('work-line')).toContainText('12 × 4 = 48, not 46');
});
