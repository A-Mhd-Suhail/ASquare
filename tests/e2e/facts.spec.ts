import { expect, test, type Page } from '@playwright/test';
import { ask, room, withLearners } from './helpers';

/** What a child says about a group of things is what the board shows and what is said, in the real page. */
const pictures = (page: Page) => page.locator('svg[role=img]').evaluateAll((all) => all.map((s) => s.getAttribute('aria-label')));
const looks = (page: Page) => page.locator('[data-look]').evaluateAll((all) => all.map((g) => [g.getAttribute('data-look'), g.querySelector('circle')?.getAttribute('fill') ?? null]));

async function open(page: Page, question: string) {
  await withLearners(page, [{ grade: 'c1' }]);
  await page.goto(`/classroom?q=${encodeURIComponent(question)}`);
  await expect(room(page)).toBeVisible();
}

test('four apples, two green: exactly four things, two green, two with no colour', async ({ page }) => {
  await open(page, 'I have four apples, two green apples.');
  await expect.poll(() => pictures(page)).toEqual(['4 apples: 2 green, 2 of unknown colour']);
  const found = await looks(page);
  expect(found).toHaveLength(4);
  expect(found.filter(([l]) => l === 'green').map(([, fill]) => fill)).toEqual(['#3fb950', '#3fb950']);
  // Unknown colours are plain outlines, never filled with a colour.
  expect(found.filter(([l]) => l === 'unknown').map(([, fill]) => fill)).toEqual(['none', 'none']);
  const caption = await page.getByTestId('caption').innerText();
  expect(caption).toContain('4 apples');
  expect(caption).not.toMatch(/\b(red|brown|yellow|orange)\b/i);
});

test('two green and two red', async ({ page }) => {
  await open(page, 'I have four apples. Two are green and two are red.');
  await expect.poll(() => pictures(page)).toEqual(['4 apples: 2 green, 2 red']);
  expect((await looks(page)).map(([l]) => l)).toEqual(['green', 'green', 'red', 'red']);
});

test('adding keeps the four and adds exactly two green: six in all, shown as an addition', async ({ page }) => {
  await open(page, 'I have four apples. Add two more green apples.');
  await expect.poll(() => pictures(page), { timeout: 40_000 }).toEqual(['4 apples: 4 of unknown colour', '6 apples: 4 of unknown colour, 2 green']);
  await expect(page.getByTestId('caption')).toContainText('4 + 2 = 6');
});

test('a follow-up removes exactly one green apple and changes nothing else', async ({ page }) => {
  await open(page, 'I have four apples, two green apples.');
  await expect.poll(() => pictures(page)).toHaveLength(1);
  await ask(page, 'Remove one green apple.');
  await expect.poll(() => pictures(page), { timeout: 40_000 }).toEqual([
    '4 apples: 2 green, 2 of unknown colour', '4 apples: 2 green, 2 of unknown colour', '3 apples: 1 green, 2 of unknown colour',
  ]);
});

test('when it cannot know, it asks a short question and draws nothing', async ({ page }) => {
  await open(page, 'Remove one green apple.');
  await expect(page.getByTestId('classroom')).toHaveAttribute('data-phase', /clarifying|paused|idle|finished/, { timeout: 20_000 });
  expect(await pictures(page)).toEqual([]);
});
