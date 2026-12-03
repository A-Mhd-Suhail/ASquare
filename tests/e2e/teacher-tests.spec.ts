import { mkdirSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { withLearners } from './helpers';

/**
 * The cartoon teacher beside a test. It stands to the side of the question, slides down to stand
 * beside what matters now (the picked answer, then the feedback), reacts to how the answer went
 * without ever hinting before the child presses Next, and resets for the next question. At the end
 * the hero teacher reacts to the score and then turns to the "Review answers" button.
 * Screenshots go to docs/screenshots/contextual.
 */
const SHOTS = 'docs/screenshots/contextual';
test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

interface Q { id: string; type: 'choice' | 'written'; prompt: string; choices?: string[]; answerIndex?: number; answer?: string }
const rightOf = (q: Q) => (q.type === 'choice' ? q.choices![q.answerIndex!] : q.answer!);
const wrongOf = (q: Q) => (q.type === 'choice' ? q.choices!.find((c) => c !== rightOf(q))! : '987654');
const TOTAL = 6;

/** Picture after the teacher's slide and little animations have settled. */
async function shot(page: Page, name: string) {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function begin(page: Page) {
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  await expect(page.getByTestId('test-intro')).toBeVisible();
  await page.getByTestId('start-test').click();
  await expect(page.getByTestId('question')).toBeVisible();
}

/** The paper being sat. The app saves it with every answer, so it is known once one question is done. */
const readPaper = (page: Page) => page.evaluate(() => {
  const key = Object.keys(sessionStorage).find((k) => k.startsWith('avt:v1:test-draft:'))!;
  return (JSON.parse(sessionStorage.getItem(key)!) as { paper: { questions: unknown[] } }).paper.questions as Q[];
});

async function give(page: Page, q: Q, value: string) {
  const card = page.getByTestId('question');
  if (q.type === 'choice') await card.getByRole('radio', { name: value, exact: true }).click();
  else await card.getByRole('textbox', { name: 'Your answer' }).fill(value);
}

const companion = (page: Page) => page.getByTestId('test-companion');
const figure = (page: Page) => companion(page).getByTestId('character');
const lane = (page: Page) => page.getByTestId('test-companion-lane');
const state = (page: Page) => companion(page).getAttribute('data-companion-state');
const shiftOf = async (page: Page) => Number(await companion(page).getAttribute('data-shift'));
const line = (page: Page) => companion(page).getByTestId('teacher-line').innerText();
const noPointing = (page: Page) => expect(figure(page)).not.toHaveAttribute('data-pointing', /.*/);

interface Rect { x: number; y: number; width: number; height: number }
const box = async (l: Locator) => (await l.boundingBox())! as Rect;
const overlaps = (a: Rect, b: Rect) => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1;

/**
 * The companion has slid to stand beside "target": either its data-shift is positive, or the top of
 * its lane is within 60px of the target's top. Polled, because the slide takes about half a second.
 */
async function expectBeside(page: Page, target: Locator, what: string) {
  await expect.poll(async () => {
    const lanes = await box(lane(page));
    const to = await box(target);
    return (await shiftOf(page)) > 0 || Math.abs(lanes.y - to.y) <= 60;
  }, { message: `the teacher should stand beside ${what}`, timeout: 6_000 }).toBe(true);
}

for (const id of ['pip', 'cosmo'] as const) {
  test.describe(`teacher ${id} with the test`, () => {
    test.beforeEach(async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      await withLearners(page, [{ grade: 'c1', teacher: id }]);
    });

    test('the companion sits beside the question, reacts only after Next, and resets for the next question', async ({ page }) => {
      test.setTimeout(120_000);
      await begin(page);
      await expect(figure(page)).toHaveAttribute('data-character', id);

      // (a) Beside the question, small, and clear of every option and button.
      const comp = await box(companion(page));
      const question = await box(page.getByTestId('question'));
      expect(comp.x + comp.width, 'companion column ends where the question begins').toBeLessThanOrEqual(question.x + 1);
      const lanes = await box(lane(page));
      const fig = await box(figure(page));
      expect(fig.height).toBeLessThan(260);
      for (const part of [...(await page.getByTestId('option').all()), page.getByTestId('question').getByRole('textbox', { name: 'Your answer' }), page.getByTestId('next'), page.getByTestId('skip')]) {
        if (!(await part.count())) continue;
        const r = await box(part);
        expect(overlaps(lanes, r), `the teacher lane must not cover ${JSON.stringify(r)}`).toBe(false);
        expect(overlaps(fig, r)).toBe(false);
      }
      expect(overlaps(lanes, question)).toBe(false);
      // (b) Nothing to point at before an answer is picked.
      await noPointing(page);
      await shot(page, `test-question-${id}`);

      // Question 1 is skipped: it teaches us the paper, and a skip is neither a cheer nor a "wrong".
      await page.getByTestId('skip').click();
      const paper = await readPaper(page);
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-verdict', 'skipped');
      await expect.poll(() => state(page)).not.toBe('cheering');
      await expect(page.getByTestId('character-burst')).toHaveCount(0);
      expect(await line(page)).not.toMatch(/wrong|correct|wow|amazing|fantastic/i);
      await page.getByTestId('continue').click();

      // (b) Question 2: pick a WRONG choice but do not press Next.
      await expect(page.getByTestId('question')).toHaveAttribute('data-index', '1');
      await noPointing(page);
      await give(page, paper[1]!, wrongOf(paper[1]!));
      // The picked answer carries the "selected-answer" anchor the teacher aims at.
      const selected = page.getByTestId('question').locator('[data-anchor="selected-answer"]');
      await expect(selected).toHaveCount(1);
      if (paper[1]!.type === 'choice') await expect(selected).toHaveAttribute('aria-checked', 'true');
      else await expect(selected).toHaveValue(wrongOf(paper[1]!));
      await expect.poll(() => state(page)).toBe('listening');
      expect(await state(page)).not.toMatch(/cheering|supportive/);
      await expect(page.getByTestId('character-burst')).toHaveCount(0);
      // The teacher must not give the verdict away before Next. (The figure's arm only points in the
      // speaking, explaining and supportive poses, so while "listening" there is no data-pointing to assert.)
      expect(await line(page)).not.toMatch(/\b(correct|wrong|right)\b/i);
      await shot(page, `test-selected-${id}`);

      // (c) Incorrect: supportive, points at the explanation, shows the right answer, kind words.
      await page.getByTestId('next').click();
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-verdict', 'wrong');
      await expect.poll(() => state(page)).toBe('supportive');
      await expect(figure(page)).toHaveAttribute('data-pointing', 'true');
      await expect(page.getByTestId('right-answer')).toHaveText(rightOf(paper[1]!));
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-anchor', 'incorrect-answer-feedback');
      await expect(page.getByTestId('character-burst')).toHaveCount(0);
      expect(await line(page)).not.toMatch(/wow|amazing|fantastic|you did it|great thinking|exactly right/i);
      expect((await line(page)).length).toBeGreaterThan(5);
      await expectBeside(page, page.getByTestId('feedback'), 'the feedback');
      await shot(page, `test-wrong-${id}`);
      const wrongShift = await shiftOf(page);
      await page.getByTestId('continue').click();

      // (d) The next question: old feedback gone, mood reset, same teacher, burst gone, lane back at the question.
      await expect(page.getByTestId('question')).toHaveAttribute('data-index', '2');
      await expect(page.getByTestId('feedback')).toHaveCount(0);
      await expect.poll(() => state(page)).toMatch(/^(idle|encouraging|listening)$/);
      await expect(figure(page)).toHaveAttribute('data-character', id);
      await noPointing(page);
      await expect.poll(async () => Math.abs((await box(lane(page))).y - (await box(page.getByTestId('question'))).y), { message: 'lane returns to the top of the new question' }).toBeLessThanOrEqual(60);
      if (wrongShift > 0) expect(await shiftOf(page), 'the slide resets').toBeLessThan(wrongShift);

      // (c) Correct: cheering with a burst. (The arm only points in speaking, explaining and supportive poses,
      // so no data-pointing is asserted for a cheer; what it stands beside is asserted instead.)
      await give(page, paper[2]!, rightOf(paper[2]!));
      await expect.poll(() => state(page)).toBe('listening');
      await page.getByTestId('next').click();
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-verdict', 'correct');
      await expect.poll(() => state(page)).toBe('cheering');
      await expect(page.getByTestId('character-burst')).toHaveCount(1);
      await expect(page.getByTestId('feedback')).toHaveAttribute('data-anchor', 'correct-answer-feedback');
      await expectBeside(page, page.getByTestId('feedback'), 'the feedback');
      await shot(page, `test-correct-${id}`);
      const rightShift = await shiftOf(page);
      await page.getByTestId('continue').click();

      // (d) again, after a cheer.
      await expect(page.getByTestId('question')).toHaveAttribute('data-index', '3');
      await expect(page.getByTestId('feedback')).toHaveCount(0);
      await expect.poll(() => state(page)).not.toMatch(/cheering|supportive/);
      await expect(page.getByTestId('character-burst')).toHaveCount(0);
      await expect(figure(page)).toHaveAttribute('data-character', id);
      await noPointing(page);
      await expect.poll(async () => Math.abs((await box(lane(page))).y - (await box(page.getByTestId('question'))).y)).toBeLessThanOrEqual(60);
      if (rightShift > 0) expect(await shiftOf(page)).toBeLessThan(rightShift);
    });

    test('results, everything skipped: encouraging first, then explaining and pointing at Review answers, never celebrating', async ({ page }) => {
      test.setTimeout(120_000);
      await begin(page);
      for (let i = 0; i < TOTAL; i++) { await page.getByTestId('skip').click(); await page.getByTestId('continue').click(); }
      const hero = page.getByTestId('results-hero');
      await expect(hero).toHaveAttribute('data-band', 'low');
      await expect(hero).toHaveAttribute('data-anchor', 'score-panel');
      const teacher = hero.getByTestId('character');
      await expect(teacher).toHaveAttribute('data-character', id);
      // First the reaction to the score: gentle, not a party.
      await expect(teacher).toHaveAttribute('data-state', 'encouraging');
      await expect(hero.getByTestId('character-burst')).toHaveCount(0);

      // The figure stands left of the score, level with it.
      const fig = await box(teacher);
      const score = await box(hero.getByTestId('score'));
      expect(fig.x + fig.width, 'figure ends before the score begins').toBeLessThanOrEqual(score.x + 1);
      expect(Math.min(fig.y + fig.height, score.y + score.height) - Math.max(fig.y, score.y), 'figure and score share some height').toBeGreaterThan(0);

      // After about three seconds it turns to the Review answers button.
      await page.waitForTimeout(3_500);
      await expect(teacher).toHaveAttribute('data-state', 'explaining');
      await expect(teacher).toHaveAttribute('data-pointing', 'true');
      await expect(page.locator('[data-anchor="review-action"]')).toBeVisible();
      // The arm is aimed (the resting arm angle is -150deg), and the teacher never celebrated at any point of this band.
      expect(await teacher.evaluate((el) => (el as unknown as SVGElement).style.getPropertyValue('--arm-point'))).not.toBe('-150deg');
      await expect(teacher).not.toHaveAttribute('data-state', 'celebrating');
      await shot(page, `test-results-${id}`);
    });

    test('results, five right and one skipped: the teacher celebrates with a burst, then turns to Review answers', async ({ page }) => {
      test.setTimeout(120_000);
      await begin(page);
      // Question 1 is skipped to learn the paper; 5 of 6 is 83 percent, the "high" band.
      await page.getByTestId('skip').click();
      const paper = await readPaper(page);
      await page.getByTestId('continue').click();
      for (let i = 1; i < TOTAL; i++) {
        await expect(page.getByTestId('question')).toHaveAttribute('data-index', String(i));
        await give(page, paper[i]!, rightOf(paper[i]!));
        await page.getByTestId('next').click();
        await expect(page.getByTestId('feedback')).toHaveAttribute('data-verdict', 'correct');
        await page.getByTestId('continue').click();
      }
      const hero = page.getByTestId('results-hero');
      await expect(hero).toHaveAttribute('data-band', 'high');
      const teacher = hero.getByTestId('character');
      await expect(teacher).toHaveAttribute('data-state', 'celebrating');
      await expect(hero.getByTestId('character-burst')).toHaveCount(1);
      await page.waitForTimeout(3_500);
      await expect(teacher).toHaveAttribute('data-pointing', 'true');
      await expect(teacher).toHaveAttribute('data-state', 'explaining');
    });
  });
}
