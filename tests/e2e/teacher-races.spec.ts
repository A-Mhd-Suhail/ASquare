import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { withLearners } from './helpers';

/**
 * Races and screen sizes for the cartoon teacher in the classroom: fitting every screen without
 * covering the lesson, and staying sane when the child mashes buttons, pauses, replays, resizes,
 * leaves or changes teacher in the middle of counting. Screenshots: docs/screenshots/contextual.
 */
const SHOTS = 'docs/screenshots/contextual';
test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

const IDS = ['pip', 'momo', 'astra', 'fern', 'cosmo'] as const;
const APPLES = 'Count these four apples';
const teacher = (page: Page) => page.getByTestId('teacher');
const shot = (page: Page, name: string) => page.screenshot({ path: `${SHOTS}/${name}.png` });

/**
 * Every console error and uncaught exception of the page. Failed image/network loads are left out:
 * they are not the teacher's doing and the app's own pages may ask for optional files.
 */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

/** The teacher's figure box once it has stopped walking (two identical readings in a row). */
async function settled(page: Page) {
  let previous = '';
  for (let i = 0; i < 30; i++) {
    const now = JSON.stringify(await teacher(page).getByTestId('character').boundingBox());
    if (now === previous) break;
    previous = now;
    await page.waitForTimeout(150);
  }
  return (await teacher(page).getByTestId('character').boundingBox())!;
}

async function openApples(page: Page) {
  await page.goto(`/classroom?q=${encodeURIComponent(APPLES)}`);
  await expect(page.locator('[data-element="s1"]')).toBeVisible();
  await expect(teacher(page)).toBeVisible();
}

/** The voice has reached at least the first apple: the count is under way. */
const counting = (page: Page) => expect(teacher(page)).toHaveAttribute('data-index', /^\d+$/, { timeout: 20_000 });
const index = async (page: Page) => { const v = await teacher(page).getAttribute('data-index'); return v === null ? -1 : Number(v); };
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const speaking = (page: Page) => page.evaluate(() => (window as unknown as { speechSynthesis: { speaking: boolean } }).speechSynthesis.speaking);

/** Does what the teacher aims at exist right now, in the lesson step being taught? Null when it aims at nothing. */
const aim = (page: Page) => page.evaluate(() => {
  const stage = document.querySelector('[data-testid=teacher]');
  const target = stage?.getAttribute('data-target');
  if (!target) return null;
  const found = [...document.querySelectorAll('[data-anchor],[data-element]')].find((el) => el.getAttribute('data-anchor') === target || el.getAttribute('data-element') === target);
  return Boolean(found && found.closest('[data-section][data-active]'));
});

/** From now on, keeps every value of the given attributes of the teacher (null when absent). */
async function record(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __rec: { k: string; v: string | null }[] };
    w.__rec = [];
    const el = document.querySelector('[data-testid=teacher]')!;
    new MutationObserver((list) => { for (const m of list) w.__rec.push({ k: m.attributeName!, v: el.getAttribute(m.attributeName!) }); })
      .observe(el, { attributes: true, attributeFilter: ['data-index', 'data-target-n'] });
  });
}
const recorded = (page: Page, key: string) => page.evaluate((k) => (window as unknown as { __rec: { k: string; v: string | null }[] }).__rec.filter((x) => x.k === k).map((x) => x.v), key);

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 800 }); });

// 1. Every teacher fits every screen, without covering the apples.
const SIZES = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 },
] as const;
for (const id of IDS) {
  for (const size of SIZES) {
    test(`${id} fits a ${size.name} screen and leaves the apples uncovered`, async ({ page }) => {
      test.setTimeout(90_000);
      await page.setViewportSize({ width: size.width, height: size.height });
      await withLearners(page, [{ grade: 'c1', teacher: id }]);
      await openApples(page);
      const overlay = size.name !== 'phone';
      await expect(teacher(page)).toHaveAttribute('data-layout', overlay ? 'overlay' : 'strip');
      await expect(teacher(page)).toHaveAttribute('data-character', id);
      // Wait for the last apple so the teacher has taken its busiest position.
      await expect(teacher(page)).toHaveAttribute('data-target-n', '4', { timeout: 25_000 });
      const fig = await settled(page);
      const stage = (await teacher(page).boundingBox())!;
      const board = (await page.getByTestId('board').boundingBox())!;

      if (overlay) {
        // A helper on the board, not the star, and wholly on it.
        expect(fig.height).toBeLessThan(board.height * 0.42);
        expect(fig.x).toBeGreaterThanOrEqual(board.x - 1);
        expect(fig.y).toBeGreaterThanOrEqual(board.y - 1);
        expect(fig.x + fig.width).toBeLessThanOrEqual(board.x + board.width + 1);
        expect(fig.y + fig.height).toBeLessThanOrEqual(board.y + board.height + 1);
      } else {
        // On a phone it stays in a slim strip (6rem = 96px at 16px) under the board, wholly on the screen.
        expect(stage.height).toBeLessThanOrEqual(96);
        expect(fig.x).toBeGreaterThanOrEqual(0);
        expect(fig.y).toBeGreaterThanOrEqual(0);
        expect(fig.x + fig.width).toBeLessThanOrEqual(size.width);
        expect(fig.y + fig.height).toBeLessThanOrEqual(size.height);
      }
      expect(await noSideScroll(page)).toBe(true);

      const apples = await page.locator('[data-element="s1"] [data-anchor-kind="item"]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
      expect(apples).toHaveLength(4);
      for (const [i, a] of apples.entries()) {
        const w = Math.min(fig.x + fig.width, a.x + a.w) - Math.max(fig.x, a.x);
        const h = Math.min(fig.y + fig.height, a.y + a.h) - Math.max(fig.y, a.y);
        const hidden = w > 0 && h > 0 ? (w * h) / (a.w * a.h) : 0;
        expect(hidden, `apple ${i + 1} is ${(hidden * 100).toFixed(0)}% covered by ${id}`).toBeLessThanOrEqual(0.15);
      }
      if (size.name !== 'tablet' || id === 'pip' || id === 'cosmo') await shot(page, `responsive-${id}-${size.name}`);
    });
  }
}

// 2. Mashing "next step" cannot leave the teacher pointing at something that is no longer there.
test('mashing Next step eight times leaves the teacher aimed at a real thing of the current step, with no errors', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await withLearners(page, [{ grade: 'c1', teacher: 'astra' }]);
  await openApples(page);
  await counting(page);
  for (let i = 0; i < 8; i++) await page.getByTestId('next-step').click({ timeout: 800, noWaitAfter: true }).catch(() => undefined);
  // WHY poll: the teacher aims again a moment after the board changes; the rule is that it settles on something real.
  await expect.poll(() => aim(page), { message: 'aimed at nothing, or at something real in the active step', timeout: 8_000 }).not.toBe(false);
  await page.waitForTimeout(1_500);
  expect(await aim(page)).not.toBe(false);
  await expect(teacher(page).getByTestId('character')).toHaveCount(1);
  expect(errors).toEqual([]);
});

// 3. Pause freezes the count; resume only goes forward.
test('pausing mid-count freezes the teacher and the voice; resuming never goes back', async ({ page }) => {
  test.setTimeout(90_000);
  await withLearners(page, [{ grade: 'c1', teacher: 'momo' }]);
  await openApples(page);
  await counting(page);
  await page.getByTestId('pause').click();
  await expect(teacher(page)).toHaveAttribute('data-teacher', 'paused');
  await expect.poll(() => speaking(page)).toBe(false);
  const frozen = await index(page);
  expect(frozen).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < 15; i++) {
    await page.waitForTimeout(100);
    expect(await index(page), 'the count must not move while paused').toBe(frozen);
    expect(await speaking(page)).toBe(false);
  }
  await expect(teacher(page).getByTestId('character')).toHaveAttribute('data-state', 'paused');

  await page.getByTestId('continue').click();
  const seen: number[] = [frozen];
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline && seen[seen.length - 1]! < 3) { await page.waitForTimeout(100); seen.push(await index(page)); }
  // Forward only: no reading is lower than the one before it.
  for (let i = 1; i < seen.length; i++) expect(seen[i]!, `readings ${seen.join(',')}`).toBeGreaterThanOrEqual(seen[i - 1]!);
  // Under a heavy machine the count may already have reached the last apple before the pause was pressed; then there is nothing left to advance.
  if (frozen < 3) expect(seen[seen.length - 1]!).toBeGreaterThan(frozen);
});

// 4. Replay this step restarts the count at the first apple.
test('replaying the step counts again from the first apple', async ({ page }) => {
  test.setTimeout(90_000);
  await withLearners(page, [{ grade: 'c1', teacher: 'fern' }]);
  await openApples(page);
  await expect(teacher(page)).toHaveAttribute('data-index', '3', { timeout: 25_000 });
  await record(page);
  await page.getByRole('button', { name: 'Replay this step' }).click();
  await expect(teacher(page)).toHaveAttribute('data-index', '3', { timeout: 25_000 });
  const indexes = (await recorded(page, 'data-index')).filter((v): v is string => v !== null);
  const numbers = (await recorded(page, 'data-target-n')).filter((v): v is string => v !== null).filter((v, i, all) => v !== all[i - 1]);
  // The count went back to apple one and climbed to the last again, in order.
  expect(indexes.filter((v, i, all) => v !== all[i - 1]).join('')).toBe('0123');
  expect(numbers.join('')).toBe('1234');
});

// 5. A new teacher chosen in Settings replaces the old one everywhere.
test('after changing teacher in Settings, going back to the lesson shows only the new teacher', async ({ page }) => {
  test.setTimeout(120_000);
  await withLearners(page, [{ grade: 'c1', teacher: 'pip' }]);
  await openApples(page);
  await expect(teacher(page)).toHaveAttribute('data-character', 'pip');
  await page.getByRole('link', { name: 'Back to my learning' }).click();
  await page.getByTestId('profile-switcher').click();
  await page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Settings' }).click();
  await page.getByTestId('change-teacher').click();
  await page.getByTestId('teacher-card-momo').click();
  await page.getByRole('button', { name: 'Change to Momo' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Momo is your teacher now' })).toBeVisible();
  await page.goBack();
  await page.goBack();
  await expect(page.getByTestId('classroom')).toBeVisible();
  await expect(teacher(page)).toHaveAttribute('data-character', 'momo');
  // Exactly one figure in the stage, and no Pip anywhere on the page.
  await expect(teacher(page).getByTestId('character')).toHaveCount(1);
  await expect(teacher(page).getByTestId('character')).toHaveAttribute('data-character', 'momo');
  await expect(page.locator('[data-testid=character][data-character=pip]')).toHaveCount(0);
  await expect(page.getByTestId('teacher')).toHaveCount(1);
});

// 6. Leaving mid-count leaves nothing behind.
test('leaving the classroom mid-count causes no errors and leaves no teacher, ring or voice behind', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await withLearners(page, [{ grade: 'c1', teacher: 'cosmo' }]);
  await openApples(page);
  await counting(page);
  await page.getByRole('link', { name: 'Back to my learning' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.waitForTimeout(2_000);
  await expect(page.getByTestId('teacher')).toHaveCount(0);
  await expect(page.getByTestId('teacher-ring')).toHaveCount(0);
  await expect(page.getByTestId('board')).toHaveCount(0);
  // The dashboard's own teacher is the only figure that may be on this page.
  await expect(page.getByTestId('dashboard-teacher').getByTestId('character')).toHaveCount(1);
  // The lesson's voice stops with the lesson (the double's "speaking" ends by itself within 3s at most; it must not start again).
  await expect.poll(() => speaking(page), { timeout: 5_000 }).toBe(false);
  await page.waitForTimeout(1_000);
  expect(await speaking(page)).toBe(false);
  expect(errors).toEqual([]);
});

// 7. Resizing the window mid-lesson re-lays out the teacher.
test('resizing from a phone to a desktop mid-lesson keeps the teacher on screen and switches layout', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await withLearners(page, [{ grade: 'c1', teacher: 'astra' }]);
  await openApples(page);
  await expect(teacher(page)).toHaveAttribute('data-layout', 'strip');
  await counting(page);

  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(teacher(page)).toHaveAttribute('data-layout', 'overlay');
  await expect(teacher(page)).toHaveAttribute('data-target-n', '4', { timeout: 25_000 });
  const fig = await settled(page);
  const board = (await page.getByTestId('board').boundingBox())!;
  expect(fig.x).toBeGreaterThanOrEqual(board.x - 1);
  expect(fig.y).toBeGreaterThanOrEqual(board.y - 1);
  expect(fig.x + fig.width).toBeLessThanOrEqual(board.x + board.width + 1);
  expect(fig.y + fig.height).toBeLessThanOrEqual(board.y + board.height + 1);
  expect(await noSideScroll(page)).toBe(true);

  // And back again: the strip returns, whole on screen.
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(teacher(page)).toHaveAttribute('data-layout', 'strip');
  const back = await settled(page);
  expect(back.x).toBeGreaterThanOrEqual(0);
  expect(back.x + back.width).toBeLessThanOrEqual(375);
  expect(back.y + back.height).toBeLessThanOrEqual(812);
  expect(await noSideScroll(page)).toBe(true);
  await expect(teacher(page).getByTestId('character')).toHaveCount(1);
  expect(errors).toEqual([]);
});

// 8. The thing being pointed at is wiped and drawn again.
test('replaying the whole lesson while counting leaves the teacher pointing at a real, redrawn apple', async ({ page }) => {
  test.setTimeout(120_000);
  const errors = watchErrors(page);
  await withLearners(page, [{ grade: 'c1', teacher: 'pip' }]);
  await openApples(page);
  await counting(page);
  await page.getByRole('button', { name: 'Replay the whole lesson' }).click();
  // Between the clearing and the redrawing the teacher may aim at nothing, but never at something that is gone.
  for (let i = 0; i < 10; i++) { expect(await aim(page)).not.toBe(false); await page.waitForTimeout(100); }
  await expect(page.locator('[data-element="s1"] [data-anchor-kind="item"]')).toHaveCount(4, { timeout: 25_000 });
  await expect(teacher(page)).toHaveAttribute('data-target-n', '4', { timeout: 30_000 });
  const target = await teacher(page).getAttribute('data-target');
  expect(target).toBe('s1:item:4');
  await expect(page.locator(`[data-anchor="${target}"]`)).toHaveCount(1);
  expect(await aim(page)).toBe(true);
  await expect(teacher(page).getByTestId('character')).toHaveCount(1);
  expect(errors).toEqual([]);
});
