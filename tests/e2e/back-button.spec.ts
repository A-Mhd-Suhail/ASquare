/** One Back button on every inner page, so nobody gets stuck inside a portal. */
import { expect, test } from '@playwright/test';

test('the home page has no Back button, inner pages do, and it goes back to the page before', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('back-button')).toHaveCount(0);
  await page.getByRole('region', { name: 'Choose your portal' }).getByRole('link', { name: 'Institution' }).click();
  await expect(page).toHaveURL(/\/institution/);
  const back = page.getByRole('button', { name: 'Go back' });
  await expect(back).toBeVisible();
  await back.click();
  await expect(page).toHaveURL(/\/$/);
});

test('a page opened straight from a link still has a Back that goes up one level', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('button', { name: 'Go back' }).click();
  await expect(page).toHaveURL(/\/$/);
});

for (const path of ['/about', '/privacy', '/institution', '/talent', '/sponsor', '/courses', '/play', '/club', '/test', '/curriculum']) {
  test(`Back shows on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Go back' })).toBeVisible();
  });
}
