/**
 * Adaptive teaching in the real browser, with the labelled MOCK teacher: it names a method,
 * builds a stage for it, and moves to a method not yet tried. This proves the pipeline (what is
 * sent, remembered, drawn and resumed). It does not show how well a real AI chooses.
 */
import { expect, test, type Page } from '@playwright/test';
import { ask, finish, open, phase, room, sections, spoken, withLearners } from './helpers';

const stageOf = (page: Page, section: string) => page.locator(`[data-section="${section}"] [data-kind="stage"]`);
const objects = (page: Page, section: string) => stageOf(page, section).locator('[data-stage-object]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-stage-object')));
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/adaptive/${name}.png` });

async function doubt(page: Page, text: string, count: number) {
  await page.getByTestId('raise-hand').click();
  await ask(page, text);
  await expect(sections(page)).toHaveCount(count);
}

test('“I don’t understand” is taught another way each time, and the first lesson carries on', async ({ page }) => {
  test.setTimeout(150_000);
  await withLearners(page, [{ grade: 'c4' }]);
  const requests: { teaching?: { intent: string; attempt: number; tried: { name: string; method?: string }[] }; message: string }[] = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/teach')) requests.push(r.postDataJSON()); });

  await open(page, 'Explain mock-adaptive fractions');
  await expect(stageOf(page, 's1')).toBeVisible();
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 30_000 });
  // The first way: real things, built and extended on the board from the plan.
  expect(await objects(page, 's1')).toEqual(['a1', 'a2', 'a3', 'a4', 'a5']);
  await shot(page, '1-first-way-objects');

  await doubt(page, 'I don\'t understand', 2);
  await expect(page.locator('[data-section="s2"] [data-stage-object="p"]')).toBeVisible({ timeout: 30_000 });
  expect(await objects(page, 's2')).toEqual(['p']);
  await expect(page.locator('[data-section="s2"] [data-stage-object="a1"]')).toHaveCount(0);
  await shot(page, '2-second-way-parts');

  await doubt(page, 'I still do not understand', 3);
  await expect(page.locator('[data-section="s3"] [data-stage-object="c1"]')).toBeVisible({ timeout: 30_000 });
  await shot(page, '3-third-way-story');

  // Each request carried what had already been tried; the AI is told not to use it again.
  const follow = requests.filter((r) => r.teaching);
  expect(follow.map((r) => [r.teaching!.intent, r.teaching!.attempt])).toEqual([['dont_understand', 1], ['dont_understand', 2]]);
  expect(follow[1].teaching!.tried.map((t) => t.method)).toEqual(['objects', 'parts_and_whole']);

  // The three explanations are different pictures, built from different plans.
  const kinds = await page.evaluate(() => ['s1', 's2', 's3'].map((id) => [...document.querySelectorAll(`[data-section="${id}"] [data-stage-object]`)].map((n) => n.getAttribute('data-stage-object')).join(',')));
  expect(new Set(kinds).size).toBe(3);

  // The original lesson resumes where it stopped, and finishes.
  await finish(page, 120_000);
  expect(await phase(page)).toBe('finished');
  await expect(sections(page)).toHaveCount(3);
});

test('another example keeps the way; the last sentence is simply said again, with no new answer', async ({ page }) => {
  test.setTimeout(120_000);
  await withLearners(page, [{ grade: 'c4' }]);
  const requests: unknown[] = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/teach')) requests.push(r.postDataJSON()); });
  await open(page, 'Explain mock-adaptive fractions');
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 30_000 });

  await page.getByTestId('raise-hand').click();
  await ask(page, 'say that again');
  // No new section and no new request: the sentence is spoken again.
  await expect(sections(page)).toHaveCount(1);
  await expect.poll(async () => (await spoken(page)).split('Two more apples come in').length - 1, { timeout: 15_000 }).toBeGreaterThan(1);
  expect(requests).toHaveLength(1);
  await expect(room(page)).not.toHaveAttribute('data-phase', 'error');
});

test('the stage fits a phone and keeps its place when the lesson is paused', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await withLearners(page, [{ grade: 'c4' }]);
  await open(page, 'Explain mock-adaptive fractions');
  await expect(stageOf(page, 's1')).toBeVisible();
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 30_000 });
  await page.getByTestId('pause').click();
  const before = await objects(page, 's1');
  await page.waitForTimeout(800);
  expect(await objects(page, 's1')).toEqual(before);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await shot(page, '4-phone');
});

test('a wrong answer is not just corrected: the teacher is told what was chosen and teaches that part another way', async ({ page }) => {
  test.setTimeout(120_000);
  await withLearners(page, [{ grade: 'c4' }]);
  const requests: { teaching?: { intent: string; answer?: { chosen: string; correct: string } } }[] = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/teach')) requests.push(r.postDataJSON()); });
  await open(page, 'Explain mock-adaptive fractions');
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe('checking');
  await page.getByTestId('check').getByRole('button', { name: 'four', exact: true }).click();

  // A new section teaches what went wrong, by a method not used before, and ends with a simpler question.
  await expect(sections(page)).toHaveCount(2, { timeout: 20_000 });
  await expect(page.getByTestId('caption')).toContainText('You chose four', { timeout: 20_000 });
  await expect(page.locator('[data-section="s2"] [data-stage-object="p"]')).toBeVisible({ timeout: 20_000 });
  expect(requests[1].teaching).toMatchObject({ intent: 'wrong_answer', answer: { chosen: 'four', correct: 'five' } });
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe('checking');
  await expect(page.getByTestId('caption')).toContainText('Is the last picture one more than the one before?');
  await shot(page, '5-wrong-answer-reteach');
  await page.getByTestId('check').getByRole('button', { name: 'Yes', exact: true }).click();
  await finish(page, 100_000);
});
