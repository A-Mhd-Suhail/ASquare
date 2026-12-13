import { expect, test, type Page } from '@playwright/test';
import { speechDoubles, withLearners } from './helpers';

/**
 * Completeness for ALL FIVE cartoon teachers: each one is drawn differently, can be previewed,
 * chosen, and then really is the teacher on the dashboard, in the apples lesson and in a test,
 * through a reload, and after a change in Settings. Every character is its own test.
 */
const IDS = ['pip', 'momo', 'astra', 'fern', 'cosmo'] as const;
type Id = (typeof IDS)[number];
const APPLES = 'Count these four apples';

const theme = (page: Page) => page.locator('html').getAttribute('data-theme');
const teacher = (page: Page) => page.getByTestId('teacher');
const profiles = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { teacher?: string; voice?: string }[]);

/**
 * Records, from before the page's own scripts run, every change of the teacher's figure and of
 * the number it points at. WHY an init script: the first states (idle, then speaking) pass in
 * a blink, so a poll after the page opens could miss them.
 */
async function traceTeacher(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __trace: { k: string; v: string | null }[] };
    w.__trace = [];
    const inTeacher = (el: Element) => Boolean(el.closest('[data-testid=teacher]'));
    const initial = (svg: Element) => {
      w.__trace.push({ k: 'state', v: svg.getAttribute('data-state') });
      w.__trace.push({ k: 'pointing', v: svg.getAttribute('data-pointing') });
    };
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'childList') {
          m.addedNodes.forEach((n) => { if (n instanceof Element) n.querySelectorAll('[data-testid=character]').forEach((svg) => { if (inTeacher(svg)) initial(svg); }); });
          continue;
        }
        const el = m.target as Element;
        if (!inTeacher(el)) continue;
        const name = m.attributeName!;
        const key = el.matches('[data-testid=character]') ? (name === 'data-state' ? 'state' : name === 'data-pointing' ? 'pointing' : 'figureMotion') : name === 'data-target-n' ? 'n' : 'motion';
        w.__trace.push({ k: key, v: el.getAttribute(name) });
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-state', 'data-pointing', 'data-motion', 'data-target-n'] });
  });
}
const trace = (page: Page) => page.evaluate(() => (window as unknown as { __trace: { k: string; v: string | null }[] }).__trace);

/** Picks a card, hears the hello (the mouth moves only while the voice plays) and confirms. */
async function choose(page: Page, id: Id) {
  await page.getByTestId(`teacher-card-${id}`).click();
  await expect(page.getByTestId(`teacher-card-${id}`)).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('choose-teacher')).toHaveAttribute('data-theme', id);
  await page.getByTestId('hear-hello').click();
  const preview = page.locator('.chooser-spot').getByTestId('character');
  await expect(preview).toHaveAttribute('data-character', id);
  await expect(preview).toHaveAttribute('data-state', 'speaking');
  // The voice double ends the sentence by itself: the mouth must stop with it.
  await expect(preview).not.toHaveAttribute('data-state', 'speaking', { timeout: 10_000 });
  await page.getByTestId('confirm-teacher').click();
}

/** Five cards, five different drawings: the SVG markup of each card is unique. */
async function expectFiveDistinct(page: Page) {
  const html: string[] = [];
  for (const id of IDS) {
    const figure = page.getByTestId(`teacher-card-${id}`).getByTestId('character');
    await expect(figure).toHaveAttribute('data-character', id);
    // innerHTML is the drawing itself, without the pose attributes that sit on the svg element.
    html.push(await figure.innerHTML());
  }
  // WHY a Set of the markup: if two characters shared a drawing, the Set would be smaller than five.
  expect(new Set(html).size).toBe(5);
}

/** The apples lesson with this teacher: a real, full drawing that speaks, points and moves. */
async function expectTeachingApples(page: Page, id: Id) {
  await page.goto(`/classroom?q=${encodeURIComponent(APPLES)}`);
  await expect(page.locator('[data-element="s1"]')).toBeVisible();
  const stage = teacher(page);
  await expect(stage).toHaveAttribute('data-character', id);
  const figure = stage.getByTestId('character');
  await expect(figure).toHaveAttribute('data-character', id);
  // Only one figure in the stage: no stale older teacher left behind.
  await expect(stage.getByTestId('character')).toHaveCount(1);
  const markup = await figure.innerHTML();
  expect(markup.length, 'a real drawing, not a placeholder').toBeGreaterThan(2000);
  await expect(figure.locator('.ch-mouth').first()).toBeAttached();
  await expect(figure.locator('.ch-eyes').first()).toBeAttached();
  await expect(stage).toHaveAttribute('data-target-n', '4', { timeout: 25_000 });
  expect(await page.locator('html').getAttribute('data-theme')).toBe(id);
}

/** What the trace says the teacher did: states in order of first sight, pointing, movement, numbers. */
async function expectTraceOfTeaching(page: Page) {
  const t = await trace(page);
  const states = [...new Set(t.filter((x) => x.k === 'state').map((x) => x.v))];
  expect(states, 'idle (or waiting) before the voice, then speaking').toContain('speaking');
  const idleAt = t.findIndex((x) => x.k === 'state' && ['idle', 'listening', 'thinking'].includes(x.v ?? ''));
  const speakingAt = t.findIndex((x) => x.k === 'state' && x.v === 'speaking');
  expect(idleAt, 'a resting state was seen').toBeGreaterThanOrEqual(0);
  expect(speakingAt).toBeGreaterThan(idleAt);
  expect(t.some((x) => x.k === 'pointing' && x.v === 'true'), 'it pointed at something').toBe(true);
  // "Moves": it either walked or hopped, or went through the four apples in order. At least the numbers must be real.
  const numbers = t.filter((x) => x.k === 'n' && x.v !== null).map((x) => x.v).filter((v, i, all) => v !== all[i - 1]);
  const motion = t.some((x) => (x.k === 'motion' || x.k === 'figureMotion') && (x.v === 'walking' || x.v === 'hopping'));
  expect(motion || numbers.join('') === '1234', `moved? motion=${motion} numbers=${numbers.join(',')}`).toBe(true);
  expect(numbers.join(''), 'each apple once, in order').toBe('1234');
}

/** A test is started and its companion is this teacher in this teacher's colours. */
async function expectTestCompanion(page: Page, id: Id) {
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  await expect(page.getByTestId('test-intro')).toBeVisible();
  await expect(page.getByTestId('test-companion').getByTestId('character')).toHaveAttribute('data-character', id);
  expect(await theme(page)).toBe(id);
  await page.getByTestId('start-test').click();
  await expect(page.getByTestId('test-companion').getByTestId('character')).toHaveAttribute('data-character', id);
  expect(await theme(page)).toBe(id);
}

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 800 }); });

// ONE character goes through the real onboarding (name, PIN, chooser); the others use a saved learner for speed.
test('cosmo: the real onboarding to the very first lesson, test and reload', async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(speechDoubles);
  await traceTeacher(page);
  await page.route('**/api/club', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Start learning' }).first().click();
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill('Ravi');
  await page.getByText('Class 1', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('48213');
  await page.getByLabel('Student’s password again', { exact: true }).fill('48213');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toBeVisible();

  await expectFiveDistinct(page);
  await choose(page, 'cosmo');
  await expect(page.getByRole('heading', { name: /Hello, Ravi/ })).toBeVisible();
  await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', 'cosmo');
  expect(await theme(page)).toBe('cosmo');
  expect((await profiles(page))[0]!.teacher).toBe('cosmo');

  await expectTeachingApples(page, 'cosmo');
  await expectTraceOfTeaching(page);
  await expectTestCompanion(page, 'cosmo');

  // A reload keeps Cosmo in the dashboard and in the classroom.
  await page.goto('/dashboard');
  await page.reload();
  await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', 'cosmo');
  expect(await theme(page)).toBe('cosmo');
  await page.goto(`/classroom?q=${encodeURIComponent(APPLES)}`);
  await page.reload();
  await expect(teacher(page)).toHaveAttribute('data-character', 'cosmo');
});

for (const id of IDS) {
  test(`${id}: chosen from the chooser, then teaches the apples, sits the test and survives a reload`, async ({ page }) => {
    test.setTimeout(150_000);
    // teacher: null = a learner who has not chosen yet, so /teacher is the real first-time chooser.
    await withLearners(page, [{ grade: 'c1', teacher: null }]);
    await traceTeacher(page);
    await page.goto('/teacher');
    await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toBeVisible();
    await expectFiveDistinct(page);
    await choose(page, id);

    // Arrives at the dashboard in this teacher's theme, saved for next time.
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', id);
    expect(await theme(page)).toBe(id);
    expect((await profiles(page))[0]!.teacher).toBe(id);

    await expectTeachingApples(page, id);
    await expectTraceOfTeaching(page);
    await expectTestCompanion(page, id);

    // Reload: the same teacher everywhere.
    await page.goto('/dashboard');
    await page.reload();
    await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', id);
    expect(await theme(page)).toBe(id);
    await page.goto(`/classroom?q=${encodeURIComponent(APPLES)}`);
    await page.reload();
    await expect(teacher(page)).toHaveAttribute('data-character', id);
    await expect(teacher(page).getByTestId('character')).toHaveAttribute('data-character', id);
    expect(await theme(page)).toBe(id);
  });
}

test('changing the teacher in Settings changes the next lesson and the test companion, and leaves the voice alone', async ({ page }) => {
  test.setTimeout(150_000);
  await withLearners(page, [{ grade: 'c1', teacher: 'pip' }]);
  await page.goto('/settings');
  await expect(page.getByTestId('my-teacher')).toContainText('Pip');

  // The voice is a separate setting ("any voice with any teacher"): pick one, then change teacher.
  const voice = page.getByTestId('settings-voice').getByTestId('voice-male_a').getByRole('radio');
  await voice.click();
  await expect(voice).toHaveAttribute('aria-checked', 'true');
  expect((await profiles(page))[0]!.voice).toBe('male_a');

  await page.getByTestId('change-teacher').click();
  await page.getByTestId('teacher-card-cosmo').click();
  await page.getByRole('button', { name: 'Change to Cosmo' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Cosmo is your teacher now' })).toBeVisible();
  expect(await theme(page)).toBe('cosmo');
  await expect(page.getByTestId('my-teacher')).toContainText('Cosmo');

  // Voice untouched, both on screen and in what is saved.
  await expect(page.getByTestId('settings-voice').getByTestId('voice-male_a').getByRole('radio')).toHaveAttribute('aria-checked', 'true');
  const saved = (await profiles(page))[0]!;
  expect(saved.teacher).toBe('cosmo');
  expect(saved.voice).toBe('male_a');

  // The next lesson and the next test both have the new teacher, and only the new one.
  await page.goto(`/classroom?q=${encodeURIComponent(APPLES)}`);
  await expect(teacher(page)).toHaveAttribute('data-character', 'cosmo');
  await expect(page.locator('[data-testid=character][data-character=pip]')).toHaveCount(0);
  await expectTestCompanion(page, 'cosmo');
  await expect(page.locator('[data-testid=character][data-character=pip]')).toHaveCount(0);
  // And the voice is still the chosen one after all that.
  expect((await profiles(page))[0]!.voice).toBe('male_a');
});
