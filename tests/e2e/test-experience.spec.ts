import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { withLearners } from './helpers';

/**
 * The one-question-at-a-time test page, seen from the child's side. Maths papers are made on the
 * device, so no AI is involved. Papers are random, so each test learns its own paper from the
 * draft the app keeps (that is what a refresh resumes from) instead of assuming any question.
 */
const SHOTS = 'docs/screenshots/tests';
test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

interface Q { id: string; type: 'choice' | 'written'; prompt: string; choices?: string[]; answerIndex?: number; answer?: string }
const rightOf = (q: Q) => (q.type === 'choice' ? q.choices![q.answerIndex!] : q.answer!);
const wrongOf = (q: Q) => (q.type === 'choice' ? q.choices!.find((c) => c !== rightOf(q))! : '987654');
const TOTAL = 6;

/** Viewport-only picture, after the teacher's little animations have settled. */
async function shot(page: Page, name: string) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

/** Opens the Mathematics test and presses "Start test" unless told to stay on the intro. */
async function begin(page: Page, options: { stayOnIntro?: boolean } = {}) {
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  await expect(page.getByTestId('test-intro')).toBeVisible();
  if (!options.stayOnIntro) await page.getByTestId('start-test').click();
}

/** The paper being sat. The app saves it with every answer, so it is known once one question is done. */
const readPaper = (page: Page) => page.evaluate(() => {
  const key = Object.keys(sessionStorage).find((k) => k.startsWith('avt:v1:test-draft:'))!;
  return (JSON.parse(sessionStorage.getItem(key)!) as { paper: { questions: unknown[] } }).paper.questions as Q[];
});

/** Fills in "value" for the question on screen without pressing Next. */
async function give(page: Page, q: Q, value: string) {
  const card = page.getByTestId('question');
  if (q.type === 'choice') await card.getByRole('radio', { name: value, exact: true }).click();
  else await card.getByRole('textbox', { name: 'Your answer' }).fill(value);
}
/** Any answer at all, for questions whose content does not matter. */
async function giveAny(page: Page) {
  const box = page.getByTestId('question').getByRole('textbox', { name: 'Your answer' });
  if (await box.count()) await box.fill('987654'); else await page.getByTestId('option').first().click();
}

const feedback = (page: Page) => page.getByTestId('feedback');
const state = (page: Page) => page.getByTestId('test-companion').getAttribute('data-companion-state');
const steps = (page: Page) => page.getByTestId('step').evaluateAll((els) => els.map((e) => e.getAttribute('data-step')));
const testRecords = (page: Page) => page.evaluate(() => {
  const key = Object.keys(localStorage).find((k) => k.endsWith(':records:test'));
  return key ? (JSON.parse(localStorage.getItem(key)!) as { id: string; answers: unknown[] }[]) : [];
});
const noSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

test.beforeEach(async ({ page }) => { await withLearners(page, [{ grade: 'c1', teacher: 'pip' }]); });

test('A: exactly one question at every step, old feedback is gone, the count advances', async ({ page }) => {
  await begin(page, { stayOnIntro: true });
  await shot(page, '01-intro');
  await page.getByTestId('start-test').click();
  let paper: Q[] = [];
  for (let i = 0; i < TOTAL; i++) {
    // The previous question's feedback must not hang around on the new screen.
    await expect(page.getByTestId('question')).toHaveCount(1);
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    await expect(page.getByTestId('question-count')).toHaveText(`Question ${i + 1} of ${TOTAL}`);
    await expect(feedback(page)).toHaveCount(0);
    if (i === 0) await shot(page, '02-question');
    if (i === 4) await shot(page, '07-almost');
    if (i === 5) await shot(page, '08-final-question');
    if (i === 0) {
      await page.getByTestId('skip').click();
      paper = await readPaper(page);
      await expect(feedback(page)).toHaveAttribute('data-verdict', 'skipped');
      await shot(page, '06-skipped');
    } else if (i === 2) {
      await give(page, paper[i], wrongOf(paper[i]));
      await page.getByTestId('next').click();
      await expect(feedback(page)).toHaveAttribute('data-verdict', 'wrong');
      await shot(page, '05-wrong');
    } else {
      await give(page, paper[i], rightOf(paper[i]));
      if (i === 1) await shot(page, '03-selected');
      await page.getByTestId('next').click();
      await expect(feedback(page)).toHaveAttribute('data-verdict', 'correct');
      if (i === 1) await shot(page, '04-correct');
    }
    await expect(page.getByTestId('question')).toHaveCount(1);
    await expect(page.getByTestId('continue')).toHaveText(i === TOTAL - 1 ? 'See my results' : 'Next question');
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('study-report')).toBeVisible();
  await expect(page.getByTestId('question')).toHaveCount(0);
});

test('B: wrong and right answers get the right feedback, companion mood and burst', async ({ page }) => {
  await begin(page);
  await page.getByTestId('skip').click();
  const paper = await readPaper(page);
  await page.getByTestId('continue').click();

  // Wrong: the true answer is shown and the teacher is kind, with no celebration.
  await give(page, paper[1], wrongOf(paper[1]));
  await expect.poll(() => state(page)).toBe('listening');
  await page.getByTestId('next').click();
  await expect(feedback(page)).toHaveAttribute('data-verdict', 'wrong');
  await expect(page.getByTestId('right-answer')).toHaveText(rightOf(paper[1]));
  await expect.poll(() => state(page)).toBe('supportive');
  await expect(page.getByTestId('character-burst')).toHaveCount(0);
  await page.getByTestId('continue').click();
  // The mood of one answer must not leak into the next question.
  await expect.poll(() => state(page)).not.toMatch(/supportive|cheering/);

  // Right: the teacher cheers and a burst plays.
  await give(page, paper[2], rightOf(paper[2]));
  await page.getByTestId('next').click();
  await expect(feedback(page)).toHaveAttribute('data-verdict', 'correct');
  await expect.poll(() => state(page)).toBe('cheering');
  await expect(page.getByTestId('character-burst')).toHaveCount(1);
  await page.getByTestId('continue').click();
  await expect.poll(() => state(page)).not.toMatch(/supportive|cheering/);
  await expect(page.getByTestId('character-burst')).toHaveCount(0);

  for (const i of [3, 4]) { await page.getByTestId('skip').click(); await page.getByTestId('continue').click(); expect(i).toBeGreaterThan(2); }
  // On the last question nobody says "next": there is no next question.
  await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(TOTAL - 1));
  await give(page, paper[5], rightOf(paper[5]));
  await page.getByTestId('next').click();
  await expect(feedback(page)).toHaveAttribute('data-verdict', 'correct');
  await expect(page.getByTestId('teacher-line')).not.toContainText(/next/i);
  await expect(page.getByTestId('continue')).toHaveText('See my results');
});

test('C: double clicks record one answer and move on by exactly one question', async ({ page }) => {
  await begin(page);
  for (let i = 0; i < TOTAL; i++) {
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    await giveAny(page);
    if (i % 2 === 0) {
      // A real double click on the Next button.
      const box = (await page.getByTestId('next').boundingBox())!;
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    } else {
      // Two clicks in the same instant, before the page has had time to redraw.
      await page.getByTestId('next').evaluate((el: HTMLElement) => { el.click(); el.click(); });
    }
    await expect(feedback(page)).toBeVisible();
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    expect((await steps(page)).filter((s) => s !== 'todo')).toHaveLength(i + 1);
    // Continue pressed twice at once still moves a single question.
    await page.getByTestId('continue').evaluate((el: HTMLElement) => { el.click(); el.click(); });
    if (i < TOTAL - 1) await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i + 1));
  }
  await expect(page.getByTestId('study-report')).toBeVisible();
  const counts = await Promise.all(['correct', 'wrong', 'skipped', 'unmarked'].map(async (k) => Number(await page.getByTestId(`result-${k}`).innerText())));
  expect(counts.reduce((a, b) => a + b, 0)).toBe(TOTAL);
  await expect(page.getByTestId('reviewed')).toHaveCount(TOTAL);
  expect(await testRecords(page)).toHaveLength(1);
});

test('D: skipping is its own thing, not a wrong answer', async ({ page }) => {
  await begin(page);
  await page.getByTestId('skip').click();
  const paper = await readPaper(page);
  await expect(feedback(page)).toHaveAttribute('data-verdict', 'skipped');
  await expect(page.getByTestId('right-answer')).toHaveText(rightOf(paper[0]));
  await page.getByTestId('continue').click();
  await give(page, paper[1], wrongOf(paper[1]));
  await page.getByTestId('next').click();
  await expect(feedback(page)).toHaveAttribute('data-verdict', 'wrong');
  expect((await steps(page)).slice(0, 2)).toEqual(['skipped', 'wrong']);
  await page.getByTestId('continue').click();
  for (let i = 2; i < TOTAL; i++) {
    await page.getByTestId('skip').click();
    await expect(feedback(page)).toHaveAttribute('data-verdict', 'skipped');
    if (i === TOTAL - 1) await expect(page.getByTestId('teacher-line')).not.toContainText(/next/i);
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('result-skipped')).toHaveText('5');
  await expect(page.getByTestId('result-wrong')).toHaveText('1');
  await expect(page.getByTestId('result-correct')).toHaveText('0');
  await expect(page.locator('[data-testid="reviewed"][data-shown="skipped"]')).toHaveCount(5);
  await expect(page.locator('[data-testid="reviewed"][data-shown="wrong"]')).toHaveCount(1);
});

test('E: a refresh half way keeps the answers, resumes at question 3 and saves one attempt', async ({ page }) => {
  await begin(page);
  const given: string[] = [];
  for (const i of [0, 1]) {
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    await giveAny(page);
    given.push(await page.getByTestId('question').evaluate((el) => (el.querySelector('input') as HTMLInputElement | null)?.value ?? el.querySelector('[role=radio]')!.textContent ?? ''));
    await page.getByTestId('next').click();
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('question-count')).toHaveText('Question 3 of 6');
  await page.reload();
  // The refresh drops the child on the test list with the test waiting.
  await expect(page.getByTestId('resume-test')).toContainText('question 3 of 6');
  await shot(page, '12-resume');
  await page.getByTestId('resume-test').getByRole('button', { name: 'Continue test' }).click();
  await expect(page.getByTestId('welcome-back')).toContainText('You are on question 3 of 6');
  expect((await steps(page)).slice(2)).toEqual(['todo', 'todo', 'todo', 'todo']);
  await page.getByTestId('start-test').click();
  await expect(page.getByTestId('question')).toHaveAttribute('data-index', '2');
  await expect(page.getByTestId('question-count')).toHaveText('Question 3 of 6');
  expect((await steps(page)).slice(0, 2).every((s) => s === 'correct' || s === 'wrong')).toBe(true);
  for (let i = 2; i < TOTAL; i++) { await page.getByTestId('skip').click(); await page.getByTestId('continue').click(); }
  await expect(page.getByTestId('study-report')).toBeVisible();
  const total = (await Promise.all(['correct', 'wrong', 'skipped', 'unmarked'].map(async (k) => Number(await page.getByTestId(`result-${k}`).innerText())))).reduce((a, b) => a + b, 0);
  expect(total).toBe(TOTAL);
  await expect(page.getByTestId('result-skipped')).toHaveText('4');
  await expect(page.getByTestId('reviewed')).toHaveCount(TOTAL);
  // The two answers given before the refresh are the ones reported, not skipped ones.
  for (const i of [0, 1]) await expect(page.getByTestId('reviewed').nth(i)).not.toHaveAttribute('data-shown', 'skipped');
  const records = await testRecords(page);
  expect(records).toHaveLength(1);
  expect(records[0].answers).toHaveLength(TOTAL);
  // Nothing is left to resume.
  await page.getByRole('button', { name: 'All tests' }).click();
  await expect(page.getByTestId('resume-test')).toHaveCount(0);
  expect(await testRecords(page)).toHaveLength(1);
});

test('F: low and high results speak differently, and the review lists every question once', async ({ page }) => {
  await begin(page);
  for (let i = 0; i < TOTAL; i++) { await page.getByTestId('skip').click(); await page.getByTestId('continue').click(); }
  await expect(page.getByTestId('results-hero')).toHaveAttribute('data-band', 'low');
  await expect(page.getByTestId('not-defined')).toHaveText('Your score tells us what to practise next. It does not define your ability.');
  await expect(page.getByTestId('results-hero').getByTestId('character')).not.toHaveAttribute('data-state', 'celebrating');
  await shot(page, '09-results-low');

  // The same paper again, this time with every right answer, read from the review.
  const right: string[] = [];
  for (const item of await page.getByTestId('reviewed').all()) right.push(await item.getByTestId('review-right').locator('strong').innerText());
  await page.getByRole('button', { name: 'Retry this test' }).click();
  await page.getByTestId('start-test').click();
  const prompts: string[] = [];
  for (let i = 0; i < TOTAL; i++) {
    await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
    prompts.push(await page.getByTestId('prompt').innerText());
    const box = page.getByTestId('question').getByRole('textbox', { name: 'Your answer' });
    if (await box.count()) await box.fill(right[i]); else await page.getByTestId('question').getByRole('radio', { name: right[i], exact: true }).click();
    await page.getByTestId('next').click();
    await expect(feedback(page)).toHaveAttribute('data-verdict', 'correct');
    await page.getByTestId('continue').click();
  }
  await expect(page.getByTestId('score')).toHaveText('6 of 6');
  await expect(page.getByTestId('results-hero')).toHaveAttribute('data-band', 'high');
  await expect(page.getByTestId('not-defined')).toHaveCount(0);
  await expect(page.getByTestId('results-hero').getByTestId('character')).toHaveAttribute('data-state', 'celebrating');
  await shot(page, '10-results-high');
  await expect(page.getByTestId('reviewed')).toHaveCount(TOTAL);
  const shownPrompts = await page.getByTestId('reviewed').evaluateAll((els) => els.map((e) => e.querySelector('p.font-display')!.textContent!.replace(/^\d+\.\s*/, '')));
  expect(shownPrompts).toEqual(prompts);
  await page.getByRole('button', { name: 'Review answers' }).click();
  await shot(page, '11-review');
});

for (const teacher of ['pip', 'momo', 'astra', 'fern', 'cosmo'] as const) {
  test(`G: ${teacher} is the companion and sets the colours`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await withLearners(page, [{ grade: 'c1', teacher }]);
    await begin(page, { stayOnIntro: true });
    await expect(page.getByTestId('test-companion').getByTestId('character')).toHaveAttribute('data-character', teacher);
    await expect(page.locator('html')).toHaveAttribute('data-theme', teacher);
    await page.getByTestId('start-test').click();
    await expect(page.getByTestId('test-companion').getByTestId('character')).toHaveAttribute('data-character', teacher);
    await context.close();
  });
}

test('H: on a phone nothing scrolls sideways and the title never sits under Sound', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await begin(page, { stayOnIntro: true });
  expect(await noSideways(page)).toBe(true);
  const apart = async () => {
    const a = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
    const b = (await page.getByTestId('sound-toggle').boundingBox())!;
    const overlap = a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    expect(overlap, `title ${JSON.stringify(a)} vs sound ${JSON.stringify(b)}`).toBe(false);
  };
  await apart();
  await page.getByTestId('start-test').click();
  await expect(page.getByTestId('question')).toBeVisible();
  expect(await noSideways(page)).toBe(true);
  await apart();
  await shot(page, '13-phone-question');
  await giveAny(page);
  await page.getByTestId('next').click();
  await expect(feedback(page)).toBeVisible();
  expect(await noSideways(page)).toBe(true);
  await apart();
  await page.getByTestId('continue').click();
  for (let i = 1; i < TOTAL; i++) { await page.getByTestId('skip').click(); await page.getByTestId('continue').click(); }
  await expect(page.getByTestId('study-report')).toBeVisible();
  expect(await noSideways(page)).toBe(true);
  await shot(page, '14-phone-results');
});
