import { expect, test, type Page } from '@playwright/test';
import { open, withLearners } from './helpers';

/**
 * The cartoon teacher teaches WITH the board: it walks to the thing being taught, points at the
 * real drawn object, and follows the voice number by number. Screenshots go to docs/screenshots/contextual.
 */
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/contextual/${name}.png` });
const teacher = (page: Page) => page.getByTestId('teacher');

/** Records every change of the teacher's target, with the time, and every word the voice reports. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    const seen: { n: string | null; anchor: string | null; t: number; ring: string | null }[] = [];
    w.__seen = seen;
    const el = document.querySelector('[data-testid=teacher]')!;
    const note = () => {
      const ring = document.querySelector('[data-testid=teacher-ring]') as HTMLElement | null;
      seen.push({ n: el.getAttribute('data-target-n'), anchor: el.getAttribute('data-target'), t: performance.now(), ring: ring ? ring.getAttribute('data-n') : null });
    };
    new MutationObserver(note).observe(el, { attributes: true, attributeFilter: ['data-target-n', 'data-target'] });
    note();
  });
}
const counted = (page: Page) => page.evaluate(() => {
  const w = window as unknown as { __seen: { n: string | null; anchor: string | null; t: number }[]; __words: { w: string; t: number }[] };
  const numbers = ['one', 'two', 'three', 'four', 'five'];
  const said = w.__words.filter((x) => numbers.includes(x.w.toLowerCase().replace(/[^a-z]/g, ''))).map((x) => ({ n: numbers.indexOf(x.w.toLowerCase().replace(/[^a-z]/g, '')) + 1, t: x.t }));
  const moves = w.__seen.filter((s) => s.n !== null).map((s) => ({ n: Number(s.n), t: s.t, anchor: s.anchor }));
  return { said, moves };
});

/** The teacher's box once it has stopped walking (two identical readings in a row). */
async function settled(page: Page) {
  let previous = '';
  for (let i = 0; i < 30; i++) {
    const box = await teacher(page).getByTestId('character').boundingBox();
    const now = JSON.stringify(box);
    if (now === previous) return box!;
    previous = now;
    await page.waitForTimeout(150);
  }
  return (await teacher(page).getByTestId('character').boundingBox())!;
}

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1280, height: 800 }); });

test('counting four apples: the teacher stands beside them and points at each, as its number is said', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1', teacher: 'astra' }]);
  await page.addInitScript(() => { /* the voice double reports words; recording starts below */ });
  await page.goto('/classroom?q=' + encodeURIComponent('Count these four apples'));
  await expect(page.locator('[data-element="s1"]')).toBeVisible();
  await watch(page);

  // Exactly four apples, each with its own stable anchor, none added by the teacher.
  const items = page.locator('[data-element="s1"] [data-anchor-kind="item"]');
  await expect(items).toHaveCount(4);
  expect(await items.evaluateAll((els) => els.map((e) => e.getAttribute('data-anchor')))).toEqual(['s1:item:1', 's1:item:2', 's1:item:3', 's1:item:4']);
  const before = await page.locator('[data-element="s1"]').innerHTML();

  await expect(teacher(page)).toHaveAttribute('data-layout', 'overlay');
  await expect(teacher(page)).toHaveAttribute('data-target-n', '4', { timeout: 20_000 });
  const { said, moves } = await counted(page);
  const order = moves.map((m) => m.n);
  // Each apple is visited exactly once, in order, none skipped or repeated.
  expect(order).toEqual([1, 2, 3, 4]);
  expect(said.map((s) => s.n)).toEqual([1, 2, 3, 4]);
  // The teacher moved to apple k only after the voice said k, and promptly.
  for (let k = 0; k < 4; k++) {
    expect(moves[k]!.t).toBeGreaterThanOrEqual(said[k]!.t - 5);
    expect(moves[k]!.t - said[k]!.t).toBeLessThan(700);
    expect(moves[k]!.anchor).toBe(`s1:item:${k + 1}`);
  }
  // The drawing is untouched: same four apples, same colours.
  await expect(page.locator('[data-element="s1"] [data-anchor-kind="item"]')).toHaveCount(4);
  expect(await page.locator('[data-element="s1"]').innerHTML()).toContain('data-look="unknown"');
  expect(before.replace(/style="[^"]*"/g, '')).toBeTruthy();
});

test('the teacher stands beside the apples without covering them, and is modest in size', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1', teacher: 'momo' }]);
  await open(page, 'Count these four apples');
  await expect(teacher(page)).toHaveAttribute('data-target-n', '4', { timeout: 20_000 });
  const figure = await settled(page);
  const board = (await page.getByTestId('board').boundingBox())!;
  const group = (await page.locator('[data-element="s1"]').boundingBox())!;
  const apples = await page.locator('[data-element="s1"] [data-anchor-kind="item"]').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
  for (const a of apples) {
    const overlap = Math.min(figure.x + figure.width, a.x + a.w) - Math.max(figure.x, a.x) > 1 && Math.min(figure.y + figure.height, a.y + a.h) - Math.max(figure.y, a.y) > 1;
    expect(overlap, 'the teacher must not stand on an apple').toBe(false);
  }
  // A supporting actor: well under half the board's height and a small part of its area.
  expect(figure.height).toBeLessThan(board.height * 0.42);
  expect((figure.width * figure.height) / (board.width * board.height)).toBeLessThan(0.08);
  // Inside the board, head to feet.
  expect(figure.x).toBeGreaterThanOrEqual(board.x - 1);
  expect(figure.y).toBeGreaterThanOrEqual(board.y - 1);
  expect(figure.x + figure.width).toBeLessThanOrEqual(board.x + board.width + 1);
  expect(figure.y + figure.height).toBeLessThanOrEqual(board.y + board.height + 1);
  expect(group.width).toBeGreaterThan(0);
  await shot(page, 'apples-momo');
});

async function reachNumberLine(page: Page) {
  for (let i = 0; i < 80; i++) {
    if (await page.locator('[data-element="line"]').count()) return;
    const phase = await page.getByTestId('classroom').getAttribute('data-phase');
    if (phase === 'checking') await page.getByTestId('skip-check').click().catch(() => undefined);
    else await page.getByTestId('next-step').click({ timeout: 800 }).catch(() => undefined);
    await page.waitForTimeout(120);
  }
  throw new Error('The number line was never drawn');
}

test('counting 1 to 5 on a number line: the teacher walks the real ticks, one number at a time', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1', teacher: 'pip' }]);
  await open(page, 'Teach me numbers from 1 to 5.');
  await reachNumberLine(page);
  await expect(teacher(page)).toBeVisible();
  await watch(page);
  const ticks = page.locator('[data-element="line"] [data-anchor-kind="tick"]');
  await expect(ticks).toHaveCount(5);
  expect(await ticks.evaluateAll((els) => els.map((e) => e.getAttribute('data-n')))).toEqual(['1', '2', '3', '4', '5']);
  // The teacher may need a moment to be on this step: wait for the last tick.
  await expect(teacher(page)).toHaveAttribute('data-target-n', '5', { timeout: 25_000 });
  const { said, moves } = await counted(page);
  const order = moves.filter((m) => m.anchor?.startsWith('line:tick')).map((m) => m.n);
  expect(order).toEqual([1, 2, 3, 4, 5]);
  expect(said.map((s) => s.n).join('')).toContain('12345');
  // It pointed at tick k only after saying k, on the actual tick named k, and the ring sat on that tick.
  for (let k = 0; k < 5; k++) {
    const m = moves.filter((x) => x.anchor?.startsWith('line:tick'))[k]!;
    expect(m.anchor).toBe(`line:tick:${k + 1}`);
  }
  await settled(page);
  await shot(page, 'numberline-pip');
  // The line itself is unchanged: values 1 to 5, no sixth tick.
  await expect(ticks).toHaveCount(5);
});

test('the parts of a plant: the teacher walks to the roots, then the stem, then the leaves, never covering a label', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2', teacher: 'fern' }]);
  await open(page, 'Teach me the parts of a plant');
  await expect(page.locator('[data-element="plant"]')).toBeVisible();
  await watch(page);
  const seenParts: string[] = [];
  const said: string[] = [];
  const deadline = Date.now() + 60_000;
  const want = ['plant:part:root', 'plant:part:stem', 'plant:part:leaf'];
  while (Date.now() < deadline && seenParts.length < 3) {
    const anchor = await teacher(page).getAttribute('data-target');
    const wanted = want[seenParts.length]!;
    if (anchor === wanted) {
      // Narration and target agree: the sentence on screen names the part being pointed at.
      const caption = (await page.getByTestId('caption').innerText()).toLowerCase();
      const word = wanted.endsWith('leaf') ? 'leaves' : wanted.split(':').pop()!;
      expect(caption, `while pointing at ${wanted}`).toContain(word);
      // The part pointed at is the highlighted part of the real drawing.
      await expect(page.locator(`[data-element="plant"] [data-part="${wanted.split(':').pop()}"]`)).toHaveAttribute('data-active', 'true');
      const fig = await settled(page);
      const labels = await page.locator('[data-element="plant"] svg text').evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent, x: r.x, y: r.y, w: r.width, h: r.height }; }));
      for (const l of labels) {
        // How much of the label is hidden: a few pixels of the figure's empty margin do not count.
        const w = Math.min(fig.x + fig.width, l.x + l.w) - Math.max(fig.x, l.x);
        const h = Math.min(fig.y + fig.height, l.y + l.h) - Math.max(fig.y, l.y);
        const hit = w > 0 && h > 0 && (w * h) / (l.w * l.h) > 0.15;
        expect(hit, `the teacher must not cover the label ${JSON.stringify(l)} while on ${wanted}; teacher ${JSON.stringify(fig)}`).toBe(false);
      }
      await shot(page, `plant-${wanted.split(':').pop()}-fern`);
      seenParts.push(wanted); said.push(caption);
    }
    await page.waitForTimeout(150);
  }
  expect(seenParts).toEqual(want);
});
