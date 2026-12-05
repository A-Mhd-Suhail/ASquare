/** Captures the written-work screens at three sizes for visual review. Run with SHOTS=1; skipped otherwise. SIMULATED camera and fixture pictures. */
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

test.skip(!process.env.SHOTS, 'screenshots only on request');
test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${path.resolve('tests/fixtures/work-wrong.mjpeg')}`] },
});
const SIZES = { desktop: { width: 1280, height: 800 }, tablet: { width: 820, height: 1180 }, mobile: { width: 390, height: 844 } } as const;

for (const [name, size] of Object.entries(SIZES)) {
  test(`written work screens at ${name}`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize(size);
    const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
    await page.addInitScript((id) => {
      const profiles = JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { id: string; camera?: boolean }[];
      localStorage.setItem('avt:v1:profiles', JSON.stringify(profiles.map((p) => (p.id === id ? { ...p, camera: true } : p))));
    }, learner.id);
    const shot = (n: string) => page.screenshot({ path: `docs/screenshots/written/${name}-${n}.png`, fullPage: true });
    await page.goto('/test/written');
    await shot('1-choice');
    await page.goto('/test/written/live');
    await page.getByLabel('The sum you are solving').fill('47 + 38');
    await shot('2-live-start');
    await page.getByRole('button', { name: 'Start camera' }).click();
    await expect(page.getByTestId('paper-status')).toHaveAttribute('data-state', 'tracking', { timeout: 20_000 });
    await shot('3-live-tracking');
    await page.getByTestId('check-step').click();
    await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'mistake', { timeout: 200_000 });
    await shot('4-live-mistake');
    await page.goto('/test/written/upload');
    await shot('5-upload-empty');
    await page.getByTestId('upload-input').setInputFiles(path.resolve('tests/fixtures/work-wrong.jpg'));
    await expect(page.getByTestId('page-card')).toHaveCount(1);
    await shot('6-upload-added');
    await page.getByTestId('check-paper').click();
    await expect(page.getByTestId('upload-result')).toHaveAttribute('data-status', 'has_mistakes', { timeout: 200_000 });
    await shot('7-upload-markup');
  });
}
