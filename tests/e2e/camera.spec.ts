/**
 * Live Test in Chromium with a FAKE CAMERA that shows a drawn picture of a wrong column sum on a
 * dark desk. The reading is this Mac's real reader. SIMULATED: the camera is a looped picture, not a
 * real webcam, and the writing is a font, not a child's hand. This proves the flow (camera on
 * only when started, paper found, straightened, read, a wrong step marked on the paper and
 * explained, corrected), not that real handwriting on a real camera is read well.
 */
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${path.resolve('tests/fixtures/work-wrong.mjpeg')}`] },
});

declare global { interface Window { __cameraAsked: number; __tracks: MediaStreamTrack[] } }

test('the camera runs only when started; the paper is followed and a wrong step is marked, explained and corrected', async ({ page }) => {
  test.setTimeout(240_000);
  const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.addInitScript((id) => {
    const profiles = JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { id: string; camera?: boolean }[];
    localStorage.setItem('avt:v1:profiles', JSON.stringify(profiles.map((p) => (p.id === id ? { ...p, camera: true } : p))));
    window.__cameraAsked = 0;
    window.__tracks = [];
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => { window.__cameraAsked++; const s = await real(c); window.__tracks.push(...s.getTracks()); return s; };
  }, learner.id);
  const live = () => page.evaluate(() => window.__tracks.filter((t) => t.readyState === 'live').length);

  await page.goto('/test/written');
  await page.getByRole('link', { name: 'Start Live Test' }).click();
  expect(await page.evaluate(() => window.__cameraAsked)).toBe(0);
  await page.getByRole('button', { name: 'Start camera' }).click();
  await expect(page.getByTestId('camera-on')).toBeVisible();
  // The camera stays inside the Live Test screen, under the question: it is not a full-screen dialog.
  await expect(page.getByTestId('camera-inline')).toBeVisible();
  await expect(page.getByTestId('camera-mode')).toHaveCount(0);
  // With no sum chosen, the camera coming on puts one on the board.
  await expect(page.getByTestId('board-question')).toContainText('= ?');
  // The test now has a screen of its own: picture, question and the check button all in view at once.
  await expect(page.getByTestId('live-stage')).toHaveAttribute('data-room', 'true');
  for (const id of ['camera-inline', 'question-board', 'check-step', 'teacher-panel']) await expect(page.getByTestId(id)).toBeInViewport();
  await page.getByRole('button', { name: 'Stop camera' }).click();
  await expect(page.getByTestId('camera-on')).toHaveCount(0);
  await expect(page.getByTestId('live-stage')).toHaveAttribute('data-room', 'false');
  await page.getByLabel('The sum you are solving').fill('47 + 38');
  await expect(page.getByTestId('board-question')).toHaveText('47 + 38 = ?');
  expect(await live()).toBe(0);

  await page.getByRole('button', { name: 'Start camera' }).click();
  // The paper is found in the live picture and followed.
  await expect(page.getByTestId('paper-status')).toHaveAttribute('data-state', 'tracking', { timeout: 20_000 });
  await expect(page.getByTestId('paper-outline')).toBeVisible();
  await expect(page.getByTestId('live-overlay')).toHaveAttribute('data-has-paper', 'true');
  // The overlay is a separate layer above the video: it does not draw into it.
  expect(await page.evaluate(() => { const v = document.querySelector('video')!; const o = document.querySelector('[data-testid="live-overlay"]')!; return !v.contains(o) && v.tagName === 'VIDEO'; })).toBe(true);
  await page.screenshot({ path: 'test-results/live-tracking.png', fullPage: true });

  await page.getByTestId('check-step').click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'mistake', { timeout: 200_000 });
  const lines = page.getByTestId('work-line');
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(1)).toHaveAttribute('data-verdict', 'wrong');
  await expect(lines.nth(1)).toContainText('85');
  // The wrong step is marked on the paper, and the teacher talks about this actual mistake.
  await expect(page.locator('[data-testid="mark-shape"][data-tone="wrong"]')).toHaveCount(1);
  await expect(page.getByTestId('teacher-line')).toContainText('85');
  await expect(page.getByTestId('mistake-card')).toHaveAttribute('data-category', 'carry_borrow');
  await expect(page.getByTestId('teacher-answer')).toBeVisible();
  // The board shows the working, with the wrong line ringed and named.
  await expect(page.getByTestId('board-line')).toHaveCount(3);
  await expect(page.locator('[data-testid="board-line"][data-verdict="wrong"]')).toContainText('= 75');
  await expect(page.getByTestId('board-mistake')).toHaveText('You made a mistake here');
  // The right version is shown on the board and on the paper, and said aloud.
  await expect(page.getByTestId('board-fix')).toContainText('85');
  await expect(page.getByTestId('mark-fix')).toContainText('85');
  await expect(page.getByTestId('teacher-line')).toContainText('It should be');
  await expect(page.getByTestId('teacher-line')).toContainText('You made a mistake here');
  await page.screenshot({ path: 'test-results/live-mistake.png', fullPage: true });

  // The student answers the teacher's small question, and the teacher teaches the idea.
  await page.getByLabel('Type your answer').fill('15');
  await page.getByRole('button', { name: 'Answer', exact: true }).click();
  await expect(page.getByTestId('teacher-panel')).toHaveAttribute('data-phase', 'retry');
  await expect(page.getByTestId('teacher-line')).toContainText('carry 1');

  // They fix it on the page (here, typed), and the teacher checks again and moves on.
  await page.getByLabel('Line 2').fill('= 85');
  await page.getByLabel('Line 3').fill('Ans: 85');
  await page.getByRole('button', { name: 'Check again' }).click();
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-result', 'correct');
  await expect(page.getByTestId('teacher-panel')).toHaveAttribute('data-phase', 'watching');
  await expect(page.getByTestId('teacher-line')).toContainText('Now it is right');
  await expect(page.getByTestId('board-mistake')).toHaveCount(0);
  const saved = await page.evaluate((id) => localStorage.getItem(`avt:v1:p:${id}:records:work`)!, learner.id);
  expect(JSON.parse(saved).length).toBeGreaterThan(0);
  expect(saved).not.toContain('data:image');
  await page.getByRole('button', { name: 'Stop camera' }).click();
  await expect.poll(live).toBe(0);
});

test('a reader that gives only the words still gets the wrong line ringed on the paper', async ({ page }) => {
  // A STAND-IN for the AI reader of a server that is not a Mac: it returns the three lines and no places. Nothing is sent to any AI.
  await page.route('**/api/work', (route) => route.fulfill({ json: { reader: 'ai', lines: ['47 + 38', '= 75', 'Ans: 75'].map((text) => ({ text, confidence: 0.9 })) } }));
  const [learner] = await withLearners(page, [{ grade: 'c3' }]);
  await page.addInitScript((id) => {
    const profiles = JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { id: string; camera?: boolean }[];
    localStorage.setItem('avt:v1:profiles', JSON.stringify(profiles.map((p) => (p.id === id ? { ...p, camera: true } : p))));
  }, learner.id);
  await page.goto('/test/written/live');
  await page.getByLabel('The sum you are solving').fill('47 + 38');
  await page.getByRole('button', { name: 'Start camera' }).click();
  // No button is pressed: the page is read when the writing is still, and one AI reading is enough.
  await expect(page.locator('[data-testid="mark-shape"][data-tone="wrong"]')).toHaveCount(1, { timeout: 30_000 });
  await expect(page.getByTestId('mark-fix')).toContainText('= 85');
  await expect(page.getByTestId('board-mistake')).toBeVisible();
  // The ring is on the middle line of the three written ones, inside the paper.
  const paper = (await page.getByTestId('paper-outline').boundingBox())!;
  const ring = (await page.getByTestId('mark-target').boundingBox())!;
  const middle = (ring.y + ring.height / 2 - paper.y) / paper.height;
  expect(middle).toBeGreaterThan(0.2);
  expect(middle).toBeLessThan(0.42);
  await page.screenshot({ path: 'test-results/live-mistake-words-only.png', fullPage: true });
});

test('without the parent’s camera permission the camera cannot be started, and steps can be typed', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/written/live');
  await expect(page.getByTestId('camera-not-allowed')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start camera' })).toHaveCount(0);
  // No sum chosen: these steps stand on their own.
  await expect(page.getByTestId('board-question')).toContainText('= ?');
  await page.getByLabel('The sum you are solving').fill('');
  await page.getByRole('button', { name: 'Type my steps instead' }).click();
  await page.getByLabel('Line 1').fill('12 x 4 = 46');
  await page.getByRole('button', { name: 'Check my steps' }).click();
  await expect(page.getByTestId('work-line')).toHaveAttribute('data-verdict', 'wrong');
  await expect(page.getByTestId('work-line')).toContainText('12 × 4');
});

test('a line still being written is never marked wrong', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/test/written/live');
  // No sum chosen: these steps stand on their own.
  await expect(page.getByTestId('board-question')).toContainText('= ?');
  await page.getByLabel('The sum you are solving').fill('');
  await page.getByRole('button', { name: 'Type my steps instead' }).click();
  await page.getByLabel('Line 1').fill('25 -');
  await page.getByRole('button', { name: 'Check my steps' }).click();
  await expect(page.getByTestId('work-line')).toHaveAttribute('data-status', 'incomplete');
  await expect(page.getByTestId('work-result')).toHaveAttribute('data-status', 'incomplete');
  await expect(page.locator('[data-testid="mark-shape"][data-tone="wrong"]')).toHaveCount(0);
});
