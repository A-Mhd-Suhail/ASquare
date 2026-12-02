import { test } from '@playwright/test';
import { fastForward, open, withLearners } from '../e2e/helpers';
import { FIXTURES } from '../fixtures/lessons';
import { mockLessons } from './lesson-routes';

/** Saves a picture of the finished board. Runs only when SHOTS names a folder. */
const folder = process.env.SHOTS;
const samples = [{ id: 'sum', grade: 'c1' as const, question: 'What is 5 + 3?' }, ...FIXTURES];

for (const sample of samples) {
  test(`picture of ${sample.id}`, async ({ page }) => {
    test.skip(!folder, 'set SHOTS to take pictures');
    await page.setViewportSize({ width: 1280, height: 1100 });
    await withLearners(page, [{ grade: sample.grade }]);
    await mockLessons(page);
    await open(page, sample.question);
    await fastForward(page);
    // Zoomed out so the whole section is in view.
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByRole('button', { name: 'Zoom out' }).click();
    await page.getByTestId('board').evaluate((box) => box.scrollTo({ top: 0 }));
    await page.waitForTimeout(900);
    await page.getByTestId('board').screenshot({ path: `${folder}/${sample.id}.jpg`, type: 'jpeg', quality: 70 });
  });
}
