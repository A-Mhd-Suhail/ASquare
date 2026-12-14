/**
 * The two written-work modes. Live Test (camera) and Upload Paper (photos) are separate pages with
 * separate state. SIMULATED in these tests: pictures are fixture images (drawn digits in a font), the
 * reader is this Mac's real on-device reader, and no real child's handwriting or real phone is used.
 */
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

const WRONG = path.resolve('tests/fixtures/work-wrong.jpg');
const RIGHT = path.resolve('tests/fixtures/work-right.jpg');

test('the written-work screen offers three clearly separate choices', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/written');
  const modes = page.getByTestId('written-modes');
  await expect(modes.getByRole('heading', { name: 'Live Test' })).toBeVisible();
  await expect(modes.getByRole('heading', { name: 'Upload Paper' })).toBeVisible();
  await expect(page.getByTestId('mode-live').getByRole('link', { name: 'Start Live Test' })).toHaveAttribute('href', '/test/written/live');
  await expect(page.getByTestId('mode-upload').getByRole('link', { name: 'Upload a paper' })).toHaveAttribute('href', '/test/written/upload');
  await expect(page.getByTestId('mode-hand').getByRole('link', { name: 'Start writing' })).toHaveAttribute('href', '/test/written/hand');
  // None is hidden inside another: no camera and no upload control on the choice screen.
  await expect(page.getByTestId('upload-input')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start camera' })).toHaveCount(0);
});

test('Upload Paper has no camera and makes no phone-camera connection', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  const asked: string[] = [];
  page.on('request', (r) => { if (/phone-camera/.test(r.url())) asked.push(r.url()); });
  await page.addInitScript(() => { (window as unknown as { __gum: number }).__gum = 0; const real = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices); if (real) navigator.mediaDevices.getUserMedia = async (c) => { (window as unknown as { __gum: number }).__gum++; return real(c); }; });
  await page.goto('/test/written/upload');
  await expect(page.getByTestId('upload-paper')).toBeVisible();
  await expect(page.getByRole('button', { name: /Start camera|Connect Phone/ })).toHaveCount(0);
  await expect(page.getByTestId('camera-select')).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { __gum: number }).__gum)).toBe(0);
  expect(asked).toEqual([]);
});

test('Upload Paper: a wrong paper is read, marked on the exact line, explained one mistake at a time, with a doubt', async ({ page }) => {
  test.setTimeout(240_000);
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.goto('/test/written/upload');
  await page.getByTestId('upload-input').setInputFiles(WRONG);
  await expect(page.getByTestId('page-card')).toHaveCount(1);
  await expect(page.getByTestId('page-card')).toHaveAttribute('data-hint', 'good');
  await page.screenshot({ path: 'test-results/upload-added.png', fullPage: true });
  // Preprocessing keeps the original: it can be chosen again.
  await page.getByRole('button', { name: 'Use original' }).click();
  await expect(page.getByRole('button', { name: 'Using original' })).toBeVisible();
  await page.getByRole('button', { name: 'Using original' }).click();
  await page.getByTestId('check-paper').click();
  await expect(page.getByTestId('upload-result')).toHaveAttribute('data-status', 'has_mistakes', { timeout: 200_000 });
  await expect(page.getByTestId('overall-counts')).toContainText('to fix');
  // No invented score.
  await expect(page.getByTestId('upload-result')).not.toContainText(/\d+\s*(\/|out of)\s*\d+|%/);
  await expect(page.getByTestId('mistake-counter')).toHaveText('Mistake 1 of 1');
  await expect(page.getByTestId('mistake-card')).toContainText('85');
  await expect(page.locator('[data-testid="upload-marks"] [data-tone="wrong"]')).toHaveCount(1);
  await expect(page.getByTestId('mark-target')).toHaveCount(1);
  await expect(page.getByTestId('teacher-line')).toContainText('85');
  await page.screenshot({ path: 'test-results/upload-markup.png', fullPage: true });
  // Original shows the paper with no teacher marks.
  await page.getByTestId('view-original').click();
  await expect(page.getByTestId('upload-marks')).toHaveCount(0);
  await page.getByTestId('view-markup').click();
  await expect(page.getByTestId('upload-marks')).toBeVisible();
  // One mistake: both navigation buttons are off.
  await expect(page.getByTestId('prev-mistake')).toBeDisabled();
  await expect(page.getByTestId('next-mistake')).toBeDisabled();
  // A doubt gets an answer: from the AI teacher when it is available, otherwise the worked method.
  await page.getByPlaceholder('Why do I carry 1?').fill('Why do I carry?');
  await page.getByRole('button', { name: 'Ask my teacher' }).click();
  await expect(page.getByTestId('doubt-thread').locator('li')).toHaveCount(2, { timeout: 60_000 });
  // The picture is not kept.
  const stored = await page.evaluate(() => JSON.stringify(Object.entries(localStorage)));
  expect(stored).not.toContain('data:image');

  // Then a correct paper (same screen, same learner): no invented mistakes.
  await page.getByRole('button', { name: 'Change my pages' }).click();
  await page.getByRole('button', { name: 'Remove' }).click();
  await page.getByTestId('upload-input').setInputFiles(RIGHT);
  await page.getByTestId('check-paper').click();
  await expect(page.getByTestId('upload-result')).toHaveAttribute('data-status', 'correct', { timeout: 200_000 });
  await expect(page.getByTestId('no-mistakes')).toBeVisible();
  await expect(page.locator('[data-testid="mark-shape"][data-tone="wrong"]')).toHaveCount(0);
  await expect(page.getByTestId('mistake-nav')).toHaveCount(0);
});

test('Upload Paper: a blurry picture is not read; a clearer one is asked for; pages can be replaced and removed', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/written/upload');
  const blurred = await page.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const x = c.getContext('2d')!; x.fillStyle = '#d8d8d8'; x.fillRect(0, 0, 800, 600); x.filter = 'blur(25px)'; x.fillStyle = '#222'; x.font = 'bold 120px sans-serif'; x.fillText('47 + 38', 120, 300);
    const blob: Blob = await new Promise((r) => c.toBlob((b) => r(b!), 'image/jpeg', 0.9));
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  });
  await page.getByTestId('upload-input').setInputFiles({ name: 'blurry.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(blurred) });
  await expect(page.getByTestId('clear-image-request')).toBeVisible();
  await expect(page.getByTestId('check-paper')).toBeDisabled();
  // Replace it with a clear one.
  await page.getByTestId('page-card').locator('input[type=file]').setInputFiles(WRONG);
  await expect(page.getByTestId('clear-image-request')).toHaveCount(0);
  await expect(page.getByTestId('check-paper')).toBeEnabled();
  // Add a second page, then remove one.
  await page.getByTestId('upload-input').setInputFiles(RIGHT);
  await expect(page.getByTestId('page-card')).toHaveCount(2);
  await page.getByRole('button', { name: 'Remove' }).first().click();
  await expect(page.getByTestId('page-card')).toHaveCount(1);
  // Something that is not a picture is refused plainly.
  await page.getByTestId('upload-input').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await expect(page.getByTestId('work-problem')).toContainText('JPG and PNG');
});

test('paper and hand writing are separate screens, each opening with a sum and working buttons', async ({ page }) => {
  await withLearners(page, [{ grade: 'c12', camera: true }]);
  const question = page.getByTestId('board-question');

  await page.goto('/test/written/live');
  await expect(question).toContainText('= ?');
  await expect(page.getByTestId('air-pad')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Start camera' })).toBeVisible();
  // Nothing to check until there is a picture, so no greyed button is shown.
  await expect(page.getByTestId('check-step')).toHaveCount(0);

  await page.goto('/test/written/hand');
  await expect(question).toContainText('= ?');
  await expect(page.getByRole('button', { name: 'Start camera' })).toHaveCount(0);
  await expect(page.getByTestId('air-canvas')).toBeVisible();
  const board = (await page.getByTestId('air-canvas').boundingBox())!;
  expect(board.width).toBeGreaterThan(page.viewportSize()!.width * 0.45);

  // New sums, from both buttons.
  const seen = new Set<string>([await question.innerText()]);
  for (let i = 0; i < 4; i++) {
    await page.getByRole('button', { name: 'New question' }).click();
    seen.add(await question.innerText());
    await page.getByRole('button', { name: 'Give me a sum' }).click();
    seen.add(await question.innerText());
  }
  expect(seen.size).toBeGreaterThan(1);

  // Write, undo, rub out.
  const box = (await page.getByTestId('air-canvas').boundingBox())!;
  const line = async (x: number) => { await page.mouse.move(box.x + x, box.y + 40); await page.mouse.down(); await page.mouse.move(box.x + x, box.y + 140, { steps: 5 }); await page.mouse.up(); };
  await expect(page.getByTestId('air-check')).toBeDisabled();
  await line(80);
  await line(160);
  await expect(page.getByTestId('air-canvas')).toHaveAttribute('data-strokes', '2');
  await page.getByTestId('air-undo').click();
  await expect(page.getByTestId('air-canvas')).toHaveAttribute('data-strokes', '1');
  await page.getByTestId('air-clear').click();
  await expect(page.getByTestId('air-canvas')).toHaveAttribute('data-strokes', '0');

  // Typing is still a way in, and it is checked.
  await page.getByLabel('The sum you are solving').fill('47 + 38');
  await page.getByRole('button', { name: 'Type my steps instead' }).click();
  // The answer on its own is enough, with or without "=".
  await page.getByLabel('Line 1').fill('= 75');
  await page.getByRole('button', { name: 'Check my steps' }).click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'mistake');
  await page.getByLabel('Line 1').fill('85');
  await page.getByRole('button', { name: 'Check my steps' }).click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'correct');
  await page.getByRole('button', { name: 'Add a line' }).click();
  await expect(page.getByLabel('Line 2')).toBeVisible();
  await page.getByText('More choices').click();
  await page.getByTestId('subject').selectOption('other');
  await expect(page.getByLabel(/Answer key/)).toBeVisible();

  await page.getByRole('link', { name: 'Back' }).first().click();
  await expect(page).toHaveURL(/\/test\/written$/);
});
