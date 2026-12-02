import { expect, test, type Page } from '@playwright/test';
import { ask, fastForward, frame, open, phase, room, sections, until, withLearners } from '../e2e/helpers';
import { FIXTURES } from '../fixtures/lessons';
import { mockLessons } from './lesson-routes';

/** The AI answers here are MOCKED (hand written fixtures or the mock provider). */
const question = (id: string) => FIXTURES.find((f) => f.id === id)!.question;
const card = (page: Page, style: string, section = 's1') => page.locator(`[data-section="${section}"] [data-style="${style}"]`);
const errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors.length = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await mockLessons(page);
});
test.afterEach(() => { expect(errors).toEqual([]); });

/** Records how many parts the picture has each time it changes. */
const watchParts = (page: Page) => page.addInitScript(() => {
  const seen: string[] = [];
  (window as unknown as { __parts: string[] }).__parts = seen;
  new MutationObserver(() => {
    const now = document.querySelector('[data-section="s1"] [data-card]')?.getAttribute('data-parts');
    if (now && seen[seen.length - 1] !== now) seen.push(now);
  }).observe(document, { subtree: true, childList: true, attributes: true });
});

test('What is 5 + 3? Five objects, three walk in, and all eight are counted', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1' }]);
  await open(page, 'What is 5 + 3?');
  const set = page.locator('[data-section="s1"] [data-kind="objects"]').first();
  await expect(set.locator('svg')).toHaveAttribute('aria-label', /^5 /, { timeout: 30_000 });
  await expect(set.locator('svg')).toHaveAttribute('aria-label', /^8 /, { timeout: 30_000 });
  await expect(set.locator('[data-anim="move"]')).toHaveCount(3);
  await expect(set.locator('[data-anim="count"]')).toHaveCount(8, { timeout: 30_000 });
  await fastForward(page);
  await expect(page.locator('[data-section="s1"] annotation').last()).toHaveText('5 + 3 = 8');
  // A built-in lesson keeps its own drawings: nothing is added on top.
  await expect(page.locator('[data-card]')).toHaveCount(0);
});

for (const [id, style, order] of [
  ['plant-growth', 'plant-growth', ['seed', 'root', 'sprout', 'stem', 'leaf']],
  ['rain', 'rain', ['sun', 'vapour', 'cloud', 'rain', 'collect']],
  ['noun', 'nouns', ['people', 'places', 'things']],
  ['multiplication', 'multiply', ['one', 'all', 'sum', 'times']],
] as const) {
  test(`${question(id)} builds its picture part by part`, async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await watchParts(page);
    await open(page, question(id));
    await expect(card(page, style)).toHaveAttribute('data-parts', `${order.length}/${order.length}`, { timeout: 60_000 });
    expect(await card(page, style).locator('[data-beat]').evaluateAll((n) => n.map((e) => e.getAttribute('data-beat')))).toEqual([...order]);
    const history = await page.evaluate(() => (window as unknown as { __parts: string[] }).__parts);
    expect(history.length, history.join(' ')).toBeGreaterThanOrEqual(3);
    await expect(page.locator('[data-card]')).toHaveCount(1);
  });
}

test('pause freezes the picture, a doubt gets its own, and the lesson resumes exactly', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await open(page, question('rain'));
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 30_000 });
  await page.waitForTimeout(500);
  await page.getByTestId('pause').click();
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  const frozen = await frame(page, 's1');
  const parts = await card(page, 'rain').getAttribute('data-parts');
  // Part way: something is still waiting to appear.
  expect(frozen).toMatch(/(^|;)0(\.\d+)?\|/);
  await page.waitForTimeout(1500);
  expect(await frame(page, 's1'), 'nothing moves while paused').toBe(frozen);

  await ask(page, question('noun'));
  await expect(sections(page)).toHaveCount(2);
  await expect(card(page, 'nouns', 's2')).toBeVisible();
  expect(await frame(page, 's1'), 'the first picture waits').toBe(frozen);
  await expect(card(page, 'rain')).toHaveAttribute('data-parts', parts!);

  await until(page, 'Now, let us go back to our lesson.');
  expect(await frame(page, 's1')).toBe(frozen);
  await expect.poll(() => frame(page, 's1'), { message: 'the picture carries on' }).not.toBe(frozen);
  await expect(card(page, 'rain')).toHaveAttribute('data-parts', '5/5', { timeout: 40_000 });
  await expect(page.locator('[data-card]')).toHaveCount(2);
});

test('reduced motion shows each part finished at once', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await mockLessons(page);
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, question('plant-growth'));
  await expect(card(page, 'plant-growth')).toBeVisible();
  await page.waitForTimeout(150);
  const unfinished = await page.locator('[data-section="s1"] [data-anim]').evaluateAll((nodes) => nodes.filter((n) => {
    const style = (n as SVGElement).style;
    return style.opacity === '0' || (style.strokeDashoffset !== '' && Number.parseFloat(style.strokeDashoffset) > 0);
  }).length);
  expect(unfinished).toBe(0);
  await context.close();
});

for (const id of ['rain-tamil', 'plant-telugu']) {
  test(`${id}: the right picture, with no English words on it`, async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await open(page, question(id));
    await fastForward(page);
    const picture = page.locator('[data-card]');
    await expect(picture).toHaveAttribute('data-style', id === 'rain-tamil' ? 'rain' : 'plant-growth');
    expect((await picture.locator('text').allTextContents()).join('')).not.toMatch(/[a-z]{3}/i);
  });
}

test('on a phone every picture stays inside the board', async ({ page }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await withLearners(page, [{ grade: 'c3' }]);
  for (const id of ['solar', 'food-chain', 'transport', 'adjective']) {
    await open(page, question(id));
    await fastForward(page);
    const overflow = await page.getByTestId('board').evaluate((b) => b.scrollWidth - b.clientWidth);
    expect(overflow, id).toBeLessThanOrEqual(1);
    await page.screenshot({ path: `test-results/anim-phone-${id}.jpg`, type: 'jpeg', quality: 60 });
  }
});

test('replaying a step and the whole lesson gives the same board', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await open(page, question('rain'));
  await fastForward(page);
  const html = () => page.locator('[data-section="s1"] [data-card] [data-beat]').evaluateAll((n) => n.map((e) => `${e.getAttribute('data-beat')}@${e.getAttribute('data-born')}`));
  const first = await html();
  await page.getByRole('button', { name: 'Replay the whole lesson' }).click();
  await expect.poll(() => phase(page)).toBe('teaching');
  await fastForward(page);
  expect(await html()).toEqual(first);
});

test('a doubt about an unrelated thing gets no borrowed picture', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await open(page, 'Why is the sky blue?');
  await fastForward(page);
  await expect(page.locator('[data-section="s1"] [data-element]').first()).toBeVisible();
  await expect(page.locator('[data-card]')).toHaveCount(0);
});
