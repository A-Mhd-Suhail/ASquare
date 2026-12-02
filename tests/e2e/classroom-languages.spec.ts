import { expect, test } from '@playwright/test';
import { room, withLearners } from './helpers';

/** The classroom's own controls follow the language the child chose, and the choice is kept. */
for (const [id, pause, doubt, script] of [['ta', 'நிறுத்து', 'எனக்கு ஒரு சந்தேகம்', /[஀-௿]/], ['te', 'ఆపు', 'నాకు ఒక సందేహం', /[ఀ-౿]/]] as const) {
  test(`the classroom speaks ${id} after the language is chosen, and keeps it on reload`, async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await page.goto('/classroom');
    await expect(room(page)).toBeVisible();
    await expect(page.getByTestId('pause')).toContainText('Pause');
    await page.getByTestId('lesson-language').selectOption(id);
    await expect(page.getByTestId('pause')).toContainText(pause);
    await expect(page.getByTestId('raise-hand')).toContainText(doubt);
    await expect(page.getByTestId('caption')).toHaveText(script);
    await page.screenshot({ path: `docs/screenshots/live/29-classroom-${id}.png`, fullPage: false });
    await page.reload();
    await expect(page.getByTestId('lesson-language')).toHaveValue(id);
    await expect(page.getByTestId('pause')).toContainText(pause);
  });
}
