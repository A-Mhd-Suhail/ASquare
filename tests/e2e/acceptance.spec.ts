import { expect, test } from '@playwright/test';
import { BARE_URL } from '../../playwright.config';
import { ask, boardElements, fastForward, finish, frame, open, phase, room, sections, spoken, until, withLearners } from './helpers';

test('1. LKG early learning: "Teach me A, B, C."', async ({ page }) => {
  await withLearners(page, [{ grade: 'lkg' }]);
  await open(page, 'Teach me A, B, C.');
  await expect(page.getByTestId('source')).toHaveText('Built-in lesson');
  await expect(page.locator('[data-element="letter-A"]')).toBeVisible();

  // The letter is written stroke by stroke by the animation engine.
  const stroke = page.locator('[data-element="letter-A"] path[data-anim="trace"]').first();
  const offsets = new Set<string>();
  await expect.poll(async () => { offsets.add(await stroke.evaluate((p) => (p as SVGPathElement).style.strokeDashoffset)); return offsets.size; }, { intervals: [60] }).toBeGreaterThan(3);

  await expect(page.locator('[data-element="word-A"]')).toBeVisible();
  await finish(page);
  for (const letter of ['A', 'B', 'C']) await expect(page.locator(`[data-element="letter-${letter}"]`)).toBeVisible();
  const words = await spoken(page);
  expect(words).toContain('This is the letter A.');
  expect(words).toContain('C is for cat.');
});

test('2. Numbers 1 to 10, with a follow-up question', async ({ page }) => {
  await withLearners(page, [{ grade: 'lkg' }]);
  await open(page, 'Teach me numbers from 1 to 10.');
  await expect(page.locator('[data-element="n1"]')).toBeVisible();
  await expect(page.locator('[data-element="o3"]')).toBeVisible({ timeout: 30_000 });
  // Counting: each object carries the number it was counted as.
  await expect(page.locator('[data-element="o3"] text').filter({ hasText: /^[123]$/ })).toHaveCount(3);
  await fastForward(page);
  for (let n = 1; n <= 10; n++) await expect(page.locator(`[data-element="n${n}"]`)).toBeAttached();
  expect(await spoken(page)).toContain('One. One');

  await ask(page, 'What is 2 + 3?');
  await expect(sections(page)).toHaveCount(2);
  await expect(page.locator('[data-element="doubt-equation"]')).toBeVisible({ timeout: 40_000 });
});

test('3. Class 2 addition, step by step', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me addition.');
  const objects = page.locator('[data-element="ex1-set"]');
  await expect(objects).toBeVisible();
  await expect(objects.locator('svg')).toHaveAttribute('aria-label', '4 apples');
  await expect(objects.locator('svg')).toHaveAttribute('aria-label', '7 apples', { timeout: 30_000 });
  await finish(page);
  await expect(page.locator('[data-element="ex1-equation"] .katex')).toBeVisible();
  await expect(page.locator('[data-element="ex1-equation"] annotation')).toHaveText('4 + 3 = 7');
  expect(await spoken(page)).toContain('So 4 plus 3 equals 7.');
});

test('4. Text doubt: "Why is 2 + 3 equal to 5?"', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1' }]);
  await page.goto('/classroom');
  await ask(page, 'Why is 2 + 3 equal to 5?');
  const set = page.locator('[data-element="doubt-set"] svg');
  await expect(set).toHaveAttribute('aria-label', '2 mangoes');
  await expect(set).toHaveAttribute('aria-label', '5 mangoes', { timeout: 30_000 });
  await finish(page);
  await expect(page.locator('[data-element="doubt-equation"] annotation')).toHaveText('2 + 3 = 5');
  expect(await spoken(page)).toContain('Adding means putting groups together.');
});

test('5. Voice doubt: "Why do plants need sunlight?" (speech test double, mock AI)', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await page.evaluate(() => { (window as unknown as { __heard: string }).__heard = 'Why do plants need sunlight?'; });
  await page.getByRole('button', { name: 'Ask with your voice' }).click();
  await expect(page.getByTestId('teacher')).toHaveAttribute('data-teacher', 'listening');
  await expect(page.locator('[data-kind="plant"]')).toBeVisible();
  await expect(page.getByTestId('mock-banner')).toBeVisible();
  await finish(page);
  expect(await spoken(page)).toContain('Test teacher for Class 3.');
  await page.getByRole('button', { name: 'Lesson notes' }).click();
  await expect(page.getByTestId('history')).toContainText('Why do plants need sunlight?');
});

test('6. Interrupting freezes the lesson, answers on the same board, and resumes', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me addition.');
  await expect(page.locator('[data-section="s1"][data-cursor="2"]')).toBeAttached({ timeout: 30_000 });
  // Part way through the animation of "three more come to join them".
  await page.waitForTimeout(450);

  await page.getByTestId('pause').click();
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  const frozen = await frame(page, 's1');
  const speaking = await page.evaluate(() => window.speechSynthesis.speaking);
  await page.waitForTimeout(1500);
  expect(speaking).toBe(false);
  expect(await frame(page, 's1'), 'the animation must not move while paused').toBe(frozen);
  const before = await boardElements(page);
  const cursor = await page.locator('[data-section="s1"]').getAttribute('data-cursor');

  await ask(page, 'Wait! Why is this happening?');
  await expect(sections(page)).toHaveCount(2);
  await expect(page.locator('[data-section="s2"] [data-element]').first()).toBeVisible();
  // The original section is untouched while the doubt is explained.
  await expect(page.locator('[data-section="s1"]')).toHaveAttribute('data-cursor', cursor!);
  expect(await frame(page, 's1')).toBe(frozen);

  await expect(page.getByTestId('caption')).toHaveText('Now, let us go back to our lesson.', { timeout: 40_000 });
  await expect(page.locator('[data-section="s1"][data-active]')).toBeAttached();
  await expect.poll(() => frame(page, 's1'), { message: 'the animation continues' }).not.toBe(frozen);
  await finish(page);
  const after = await boardElements(page);
  expect(after.slice(0, before.length)).toEqual(before);
  expect(new Set(after).size).toBe(after.length);
  await expect(page.locator('[data-element="ex2-equation"]')).toBeVisible();
  await expect(page.locator('[data-section="s2"]')).toContainText('Your question 1: Wait! Why is this happening?');
});

test('7. Three interruptions of one lesson, including one inside a doubt', async ({ page }) => {
  test.setTimeout(180_000);
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me addition.');
  const lessonAt = async (cursor: number) => {
    await expect.poll(async () => Number(await page.locator('[data-section="s1"]').getAttribute('data-cursor')), { timeout: 40_000 }).toBeGreaterThanOrEqual(cursor);
    await expect(room(page)).toHaveAttribute('data-phase', /teaching|checking/);
  };
  await lessonAt(1);
  await ask(page, 'What is 2 + 2?');
  await expect(page.locator('[data-section="s2"] [data-element]').first()).toBeVisible();
  // Interrupt the doubt itself.
  await ask(page, 'What is a circle?');
  await expect(sections(page)).toHaveCount(3);
  await until(page, 'Now, back to your earlier question.');
  await until(page, 'Now, let us go back to our lesson.');
  await lessonAt(3);
  await ask(page, 'What is 5 - 1?');
  await expect(sections(page)).toHaveCount(4);
  await until(page, 'Now, let us go back to our lesson.');
  await expect(page.locator('[data-section="s1"][data-active]')).toBeAttached();
  await fastForward(page);
  const elements = await boardElements(page);
  expect(new Set(elements).size).toBe(elements.length);
  await expect(page.locator('[data-element="ex2-equation"]')).toBeAttached();
  await expect(sections(page)).toHaveCount(4);
});

test('8. The same questions adapt to Class 1, Class 2 and Class 5', async ({ browser }) => {
  const results: Record<string, { sum: string[]; plant: string; air: number }> = {};
  for (const grade of ['c1', 'c2', 'c5'] as const) {
    const page = await browser.newPage();
    await withLearners(page, [{ grade }]);
    await open(page, 'Why is 8 + 7 equal to 15?');
    await fastForward(page);
    const sum = await page.locator('[data-section="s1"] [data-element]').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('data-kind')!));
    await page.getByRole('button', { name: 'New lesson' }).click();
    await ask(page, 'Why do plants need sunlight?');
    await fastForward(page);
    results[grade] = { sum, plant: await spoken(page), air: await page.getByText('air', { exact: true }).count() };
    await page.close();
  }
  // Pre-KG to UKG are no longer offered: Class 1 is the youngest class, so it gets the number line too.
  expect(results.c1.sum).toEqual(['equation', 'objects', 'number_line', 'equation']);
  expect(results.c2.sum).toEqual(['equation', 'objects', 'number_line', 'equation']);
  expect(results.c5.sum).toEqual(['equation', 'objects', 'number_line', 'equation']);
  expect(results.c5.plant).toContain('8 plus 7');
  expect(results.c1.plant).toContain('Test teacher for Class 1.');
  expect(results.c5.plant).toContain('Test teacher for Class 5.');
  expect([results.c1.air, results.c5.air]).toEqual([1, 1]);
});

test('9. Two students stay completely separate, even in two tabs of one browser', async ({ context }) => {
  const first = await context.newPage();
  const [asha, ravi] = await withLearners(first, [{ grade: 'lkg', nickname: 'Asha' }, { grade: 'c4', nickname: 'Ravi' }]);
  const second = await context.newPage();
  // Each tab is logged in as its own child.
  await withLearners(second, [asha, ravi], { as: ravi.id });

  await first.goto('/dashboard');
  await first.getByTestId('profile-switcher').selectOption(asha.id);
  await second.goto('/dashboard');
  await second.getByTestId('profile-switcher').selectOption(ravi.id);

  const requests: { studentRef: string; grade: string; history: unknown[]; lesson?: unknown }[] = [];
  context.on('request', (r) => { if (r.url().endsWith('/api/teach')) requests.push(r.postDataJSON()); });

  await first.goto('/classroom?q=Teach me shapes');
  await second.goto('/classroom?q=Teach me multiplication');
  await expect(first.locator('[data-section="s1"] [data-element]').first()).toBeVisible();
  await expect(second.locator('[data-section="s1"] [data-element]').first()).toBeVisible();
  await ask(first, 'What is 1 + 1?');
  await expect(sections(first)).toHaveCount(2);
  await expect(sections(second)).toHaveCount(1);
  await fastForward(first);
  await fastForward(second);
  await expect(first.locator('[data-kind="array"]')).toHaveCount(0);
  await expect(second.locator('[data-kind="shape"]')).toHaveCount(0);

  const mine = (id: string) => requests.filter((r) => r.studentRef === id);
  // Each student is taught at their own class, early years included.
  expect(mine(asha.id).map((r) => r.grade)).toEqual(['lkg', 'lkg']);
  expect(mine(ravi.id).map((r) => r.grade)).toEqual(['c4']);
  expect(mine(ravi.id)[0].history).toEqual([]);

  await first.goto('/progress');
  await second.goto('/progress');
  await expect(first.getByRole('heading', { level: 1 })).toHaveText('Asha’s progress');
  await expect(first.locator('main')).toContainText('Shapes');
  await expect(first.locator('main')).not.toContainText('Multiplication');
  await expect(second.getByRole('heading', { level: 1 })).toHaveText('Ravi’s progress');
  await expect(second.locator('table')).toContainText('Multiplication');
  await expect(second.locator('main')).not.toContainText('What is 1 + 1');

  // A saved lesson cannot be opened by another child.
  const ashaSession = await first.evaluate((id) => JSON.parse(localStorage.getItem(`avt:v1:p:${id}:sessions`)!)[0].id, asha.id);
  await second.goto(`/classroom?session=${ashaSession}`);
  await expect(second.getByText('That lesson was not found for this learner.')).toBeVisible();
});

test.describe('10. Failure handling', () => {
  test('network interruption, then retry', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await page.route('**/api/teach', (r) => r.abort('internetdisconnected'));
    await page.goto('/classroom');
    await ask(page, 'Teach me addition');
    await expect(page.getByTestId('error')).toBeVisible();
    await expect(page.getByTestId('caption')).toContainText('connection was lost');
    await page.unroute('**/api/teach');
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.locator('[data-element="ex1-set"]')).toBeVisible({ timeout: 20_000 });
  });

  test('missing AI configuration: clear message, built-in lessons still work', async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await page.goto(`${BARE_URL}/classroom`);
    await ask(page, 'Why does ice melt?');
    await expect(page.getByTestId('caption')).toContainText('needs the AI teacher, which is not set up yet');
    await expect(page.getByRole('link', { name: 'Open setup' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
    await page.getByRole('button', { name: 'New lesson' }).click();
    await ask(page, 'Teach me shapes');
    await expect(page.locator('[data-kind="shape"]').first()).toBeVisible();
  });

  test('missing AI configuration: a doubt fails but the lesson is kept', async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await page.goto(`${BARE_URL}/classroom?q=Teach%20me%20shapes`);
    await expect(page.locator('[data-kind="shape"]').first()).toBeVisible();
    await ask(page, 'Why do wheels roll?');
    await expect(page.getByTestId('error')).toBeVisible();
    await page.getByTestId('error').getByRole('button', { name: 'Back to the lesson' }).click();
    await expect(sections(page)).toHaveCount(1);
    await fastForward(page);
  });

  test('invalid AI response', async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await page.goto('/classroom');
    await ask(page, 'Tell me about rocks mock-invalid');
    await expect(page.getByTestId('caption')).toContainText('did not come through properly');
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    await expect(page.locator('[data-element]')).toHaveCount(0);
  });

  test('wrong arithmetic from the AI is never shown', async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await page.goto('/classroom');
    await ask(page, 'Tell me about pairs mock-wrongmath');
    await expect(page.getByText('did not pass the accuracy check')).toBeVisible();
    await fastForward(page);
    expect(await spoken(page)).not.toContain('equals five');
  });

  test('a connection that drops mid answer', async ({ page }) => {
    await withLearners(page, [{ grade: 'c3' }]);
    await open(page, 'Teach me shapes');
    await ask(page, 'Tell me about wheels mock-partial');
    await expect(page.getByTestId('error')).toBeVisible({ timeout: 40_000 });
    await expect(sections(page)).toHaveCount(2);
    await page.getByTestId('error').getByRole('button', { name: 'Back to the lesson' }).click();
    await fastForward(page);
  });

  test('microphone permission denied: text still works', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await page.goto('/classroom');
    await page.evaluate(() => { (window as unknown as { __micError: string }).__micError = 'not-allowed'; });
    await page.getByRole('button', { name: 'Ask with your voice' }).click();
    await expect(page.getByTestId('mic-message')).toContainText('The microphone is blocked');
    await ask(page, 'What is 2 + 2?');
    await expect(page.locator('[data-element="doubt-set"]')).toBeVisible();
  });

  test('microphone not allowed by the parent', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }], { voice: false });
    await page.goto('/classroom');
    await page.getByRole('button', { name: 'Ask with your voice' }).click();
    await expect(page.getByTestId('mic-message')).toContainText('A grown-up can turn on the microphone');
    await expect(page.getByLabel('Stop when I speak')).toHaveCount(0);
  });

  test('audio playback failure falls back to captions and the lesson continues', async ({ page }) => {
    await withLearners(page, [{ grade: 'c1' }], { speech: false });
    await page.addInitScript(() => {
      window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { setTimeout(() => u.onerror?.({ error: 'synthesis-failed' } as SpeechSynthesisErrorEvent), 30); };
    });
    await open(page, 'What is 2 + 3?');
    await expect(page.getByTestId('sound-problem')).toBeVisible();
    await expect(page.locator('[data-element="doubt-equation"]')).toBeVisible({ timeout: 40_000 });
  });

  test('an unanswered request is replaced by the next question', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await open(page, 'Teach me shapes');
    await ask(page, 'Tell me about clouds mock-slow');
    await expect(sections(page)).toHaveCount(2);
    await ask(page, 'What is 3 + 3?');
    await expect(sections(page)).toHaveCount(2);
    await expect(page.locator('[data-section]').nth(1)).toContainText('What is 3 + 3?');
    await fastForward(page);
    await expect(page.getByText('clouds')).toHaveCount(0);
  });

  test('a vague question gets a clarifying question', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await page.goto('/classroom');
    await ask(page, 'teach me');
    await expect(page.getByTestId('clarify')).toBeVisible();
    await page.getByRole('button', { name: 'Teach me fractions' }).click();
    await expect(page.locator('[data-kind="fraction"]').first()).toBeVisible({ timeout: 30_000 });
    expect(await phase(page)).not.toBe('error');
  });
});

