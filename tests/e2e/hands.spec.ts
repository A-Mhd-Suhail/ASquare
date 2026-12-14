import { expect, test, type Page } from '@playwright/test';
import { hand } from '../fixtures/hands';
import { ink } from '../fixtures/ink';
import { open, withLearners } from './helpers';

/**
 * Hand control, the 3D view and air writing in the built app. The camera and the person are stood
 * in for by made-up hand positions, so what this proves is everything after the tracker sees a hand.
 */
async function double(page: Page, fail?: string) {
  await page.addInitScript((message) => { window.__handDouble = message ? { fail: message } : {}; }, fail ?? '');
}
/** The camera point that puts the pointer at this part of the screen (0 to 1). */
const cam = (sx: number, sy: number) => ({ x: 1 - (sx * 0.6 + 0.2) + 0.04, y: sy * 0.55 + 0.18 });
/** Shows the tracker the same hands for several looks, as a real camera would. */
async function show(page: Page, hands: ReturnType<typeof hand>[], times = 8) {
  for (let i = 0; i < times; i++) {
    await page.evaluate((h) => window.__handDouble?.push?.(h), hands);
    await page.waitForTimeout(35);
  }
}
async function part(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  const size = page.viewportSize()!;
  return cam((box.x + box.width / 2) / (size.width - 1), (box.y + box.height / 2) / (size.height - 1));
}
async function pinchOn(page: Page, selector: string) {
  const at = await part(page, selector);
  await show(page, [hand(at)], 12);
  await show(page, [hand({ ...at, pinch: true })], 4);
  await show(page, [hand(at)], 4);
}
async function turnOn(page: Page) {
  await page.getByTestId('hand-toggle').first().click();
  await expect(page.getByTestId('hand-ask')).toContainText('stays on this device');
  expect((await page.getByTestId('hand-ask').boundingBox())!.height).toBe(page.viewportSize()!.height);
  await page.getByTestId('hand-start').click();
  await expect(page.getByTestId('hand-layer')).toHaveAttribute('data-status', 'on');
}

test('hand control is offered only when a parent allowed the camera', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/dashboard');
  await expect(page.getByTestId('profile-switcher')).toBeVisible();
  await expect(page.getByTestId('hand-toggle')).toHaveCount(0);
});

test('point and pinch clicks, scrolls, goes back and stops', async ({ page }) => {
  await double(page);
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await page.goto('/dashboard');
  await turnOn(page);
  await pinchOn(page, 'nav[aria-label="Main"] a[href="/progress"]');
  await expect(page).toHaveURL(/\/progress$/);
  await expect(page.getByTestId('hand-cursor')).toBeVisible();
  await pinchOn(page, '[data-testid="hand-back"]');
  await expect(page).toHaveURL(/\/dashboard$/);

  // Pinch and pull upwards moves the page down, and clicks nothing.
  await page.setViewportSize({ width: 1280, height: 420 });
  await show(page, [hand(cam(0.5, 0.7))], 12);
  await show(page, [hand({ ...cam(0.5, 0.7), pinch: true })], 3);
  for (const y of [0.6, 0.5, 0.4, 0.3]) await show(page, [hand({ ...cam(0.5, y), pinch: true })], 2);
  await show(page, [hand(cam(0.5, 0.3))], 3);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
  await expect(page).toHaveURL(/\/dashboard$/);

  await pinchOn(page, '[data-testid="hand-stop"]');
  await expect(page.getByTestId('hand-layer')).toHaveCount(0);
});

test('the camera stops while the app is in the background, and for the next student', async ({ page }) => {
  await double(page);
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await page.goto('/dashboard');
  await turnOn(page);
  // The question box covers the whole page, not just the bar it was opened from.
  const hidden = (state: string) => page.evaluate((s) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => s }); document.dispatchEvent(new Event('visibilitychange')); }, state);
  await hidden('hidden');
  await expect(page.getByTestId('hand-layer')).toHaveCount(0);
  await hidden('visible');
  await expect(page.getByTestId('hand-layer')).toHaveAttribute('data-status', 'on');
  await page.getByTestId('profile-switcher').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByTestId('hand-layer')).toHaveCount(0);
});

test('a camera that cannot start says so, and the mouse still works', async ({ page }) => {
  await double(page, 'The camera was not allowed.');
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await page.goto('/dashboard');
  await page.getByTestId('hand-toggle').click();
  await page.getByTestId('hand-start').click();
  await expect(page.getByTestId('hand-layer').getByRole('alert')).toContainText('not allowed');
  await page.getByTestId('hand-stop').click();
  await page.locator('nav[aria-label="Main"] a[href="/progress"]').click();
  await expect(page).toHaveURL(/\/progress$/);
});

test('hand control chooses from a drop-down list', async ({ page }) => {
  await double(page);
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await open(page, 'Teach me shapes');
  await turnOn(page);
  await pinchOn(page, '[data-testid="lesson-language"]');
  await expect(page.getByTestId('hand-picker')).toBeVisible();
  await pinchOn(page, '[data-testid="hand-picker"] button:nth-child(2)');
  await expect(page.getByTestId('lesson-language')).toHaveValue('ta');
});

test('View in 3D opens the topic, and hands turn, zoom and move it', async ({ page }) => {
  await double(page);
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await open(page, 'Teach me shapes');
  await turnOn(page);
  await pinchOn(page, '[data-testid="view-3d"]');
  await expect(page.getByTestId('hologram')).toBeVisible();
  await expect(page.getByTestId('classroom')).toHaveAttribute('data-phase', 'paused');
  const canvas = page.getByTestId('hologram-canvas');
  const value = async (name: string) => Number(await canvas.getAttribute(`data-${name}`));

  // One pinched hand turns it.
  await show(page, [hand({ x: 0.5, y: 0.5 })], 4);
  for (const x of [0.5, 0.46, 0.42, 0.38]) await show(page, [hand({ x, y: 0.5, pinch: true })], 2);
  expect(await value('yaw')).toBeGreaterThan(0.3);
  // Two pinched hands moving apart make it bigger.
  await show(page, [], 3);
  for (const apart of [0.1, 0.16, 0.22]) await show(page, [hand({ x: 0.5 - apart, y: 0.5, pinch: true }), hand({ x: 0.5 + apart, y: 0.5, pinch: true })], 2);
  expect(await value('zoom')).toBeGreaterThan(1.4);
  // A fist moves it.
  await show(page, [], 3);
  for (const x of [0.6, 0.55, 0.5]) await show(page, [hand({ x, y: 0.5, fist: true })], 2);
  expect(await value('pan-x')).toBeGreaterThan(0.05);

  await pinchOn(page, '[data-testid="hologram-close"]');
  await expect(page.getByTestId('hologram')).toHaveCount(0);
  await expect(page.getByTestId('classroom')).not.toHaveAttribute('data-phase', 'paused');
});

test('the 3D view works with mouse, wheel and keys, without any camera', async ({ page }) => {
  await withLearners(page, [{ grade: 'c5' }]);
  await open(page, 'Teach me the solar system');
  await page.getByTestId('view-3d').click();
  await expect(page.getByTestId('hologram')).toHaveAttribute('data-model', 'solar-system');
  const canvas = page.getByTestId('hologram-canvas');
  const value = async (name: string) => Number(await canvas.getAttribute(`data-${name}`));
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.width / 2, box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.width / 2 + 120, box.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  expect(await value('yaw')).toBeGreaterThan(0.3);
  await page.mouse.wheel(0, -400);
  await expect.poll(() => value('zoom')).toBeGreaterThan(1.3);
  await canvas.press('ArrowLeft');
  await canvas.press('Escape');
  await expect(page.getByTestId('hologram')).toHaveCount(0);
});

async function writeWithMouse(page: Page, text: string) {
  const canvas = page.getByTestId('air-canvas');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  const scale = box.width / 900;
  // The made-up writing is sized to fit the 900 by 520 board.
  for (const stroke of ink(text, { tall: Math.min(150, 700 / text.length) })) {
    await page.mouse.move(box.x + stroke[0].x * scale, box.y + stroke[0].y * scale);
    await page.mouse.down();
    for (const p of stroke.slice(1)) await page.mouse.move(box.x + p.x * scale, box.y + p.y * scale);
    await page.mouse.up();
  }
}

test('Live Test: a sum written on the board is read on the device, checked and corrected', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  const sent: string[] = [];
  page.on('request', (r) => { if (r.url().includes('/api/work')) sent.push(r.url()); });
  await page.goto('/test/written/live');
  await page.getByTestId('use-air').click();
  await page.getByLabel('The sum you are solving').fill('47 + 38');
  await writeWithMouse(page, '47+38=75');
  await page.getByTestId('air-check').click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'mistake');
  await expect(page.getByTestId('air-marks').locator('rect[data-right="false"]')).toHaveCount(1);
  await expect(page.locator('.air-note')).toContainText('85');

  await page.getByTestId('air-clear').click();
  await writeWithMouse(page, '47+38=85');
  await page.getByTestId('air-check').click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'correct');
  // Nothing left the device to read it.
  expect(sent).toEqual([]);
});

test('a pinch over the board writes on it', async ({ page }) => {
  await double(page);
  await withLearners(page, [{ grade: 'c3', camera: true }]);
  await page.goto('/test/written/live');
  await page.getByTestId('use-air').click();
  await turnOn(page);
  await page.getByTestId('air-canvas').scrollIntoViewIfNeeded();
  const size = page.viewportSize()!;
  const box = (await page.getByTestId('air-canvas').boundingBox())!;
  const at = (fx: number, fy: number) => cam((box.x + box.width * fx) / size.width, (box.y + box.height * fy) / size.height);
  await show(page, [hand(at(0.5, 0.3))], 12);
  await show(page, [hand({ ...at(0.5, 0.3), pinch: true })], 3);
  for (const fy of [0.4, 0.5, 0.6, 0.7]) await show(page, [hand({ ...at(0.5, fy), pinch: true })], 2);
  await show(page, [hand(at(0.5, 0.7))], 4);
  await expect(page.getByTestId('air-canvas')).toHaveAttribute('data-strokes', '1');
  await page.getByTestId('air-check').click();
  await expect(page.getByTestId('work-line').locator('input')).toHaveValue('1');
});

test('a test answer can be written by hand, then changed and checked', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test');
  await page.getByRole('button', { name: 'Start Mathematics test' }).click();
  await page.getByTestId('start-test').click();
  // Go on until a question with an answer box appears.
  for (let i = 0; i < 20 && !(await page.getByTestId('air-answer').isVisible()); i++) {
    await page.getByTestId('skip').click();
    await page.getByTestId('continue').click();
  }
  await page.getByTestId('air-answer').click();
  await writeWithMouse(page, '12');
  await page.getByTestId('air-check').click();
  await expect(page.getByLabel('Your answer', { exact: true })).toHaveValue('12');
  await page.getByTestId('next').click();
  await expect(page.getByTestId('feedback')).toBeVisible();
});

test('a live test question can be answered in handwriting', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/live');
  await page.getByRole('button', { name: /^Start/ }).first().click();
  const answer = page.getByTestId('air-answer');
  const choice = page.getByRole('group', { name: 'Choose the answer' });
  for (let i = 0; i < 12; i++) {
    await expect(answer.or(choice)).toBeVisible();
    if (await answer.isVisible()) break;
    await choice.getByRole('button').first().click();
    await page.getByRole('button', { name: 'Next question' }).click();
  }
  await answer.click();
  await writeWithMouse(page, '7');
  await page.getByTestId('air-check').click();
  await expect(page.getByLabel('Your answer', { exact: true })).toHaveValue('7');
  await page.getByRole('button', { name: 'Check my answer' }).click();
  await expect(page.getByTestId('live-verdict')).toBeVisible();
});

test('the tracker may only come from this site', async ({ request }) => {
  const csp = (await request.get('/')).headers()['content-security-policy'];
  expect(csp).toContain("script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'");
  expect(csp).not.toContain("'unsafe-eval'");
  expect(csp).toMatch(/connect-src 'self'(;| https:\/\/[a-z0-9-]+\.supabase\.co;)/);
});
