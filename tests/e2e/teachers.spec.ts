import { expect, test, type Page } from '@playwright/test';
import { speechDoubles, withLearners } from './helpers';

/**
 * The cartoon teacher journey from the product brief: name, choose a teacher, learn with them on
 * the board, change them in Settings, and keep the choice through navigation and reloads.
 * Screenshots go to docs/screenshots/teachers for the implementation report.
 */
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshots/teachers/${name}.png`, fullPage: false });
const theme = (page: Page) => page.locator('html').getAttribute('data-theme');
const noSideScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

async function boardTeacher(page: Page, id: string) {
  const stage = page.getByTestId('board').locator('..').getByTestId('teacher');
  await expect(stage).toHaveAttribute('data-character', id);
  await expect(stage.getByTestId('character')).toHaveAttribute('data-character', id);
}

test('a new student chooses a teacher after their name, learns with them, changes them and keeps the choice', async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(speechDoubles);

  // 1–2. Open the app and enter the student's name.
  await page.route('**/api/club', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Start learning' }).first().click();
  await page.getByRole('link', { name: 'Create account' }).click();
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill('Ravi');
  await page.getByText('Class 1', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('48213');
  await page.getByLabel('Student’s password again', { exact: true }).fill('48213');
  await shot(page, '01-name-entry');
  await page.getByRole('button', { name: 'Start learning' }).click();

  // 3. Five different teachers, each previewing its own theme.
  await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toBeVisible();
  const ids = ['pip', 'momo', 'astra', 'fern', 'cosmo'];
  for (const id of ids) await expect(page.getByTestId(`teacher-card-${id}`).getByTestId('character')).toHaveAttribute('data-character', id);
  await shot(page, '02-choose-five');
  const chooser = page.getByTestId('choose-teacher');
  const backgrounds = new Set<string>();
  for (const id of ids) {
    await page.getByTestId(`teacher-card-${id}`).click();
    await expect(page.getByTestId(`teacher-card-${id}`)).toHaveAttribute('aria-checked', 'true');
    await expect(chooser).toHaveAttribute('data-theme', id);
    backgrounds.add(await chooser.evaluate((el) => getComputedStyle(el).getPropertyValue('--accent')));
    await shot(page, `03-theme-${id}`);
  }
  expect(backgrounds.size).toBe(5);

  // The speaking preview moves the mouth only while the voice plays.
  await page.getByTestId('teacher-card-momo').click();
  await page.getByTestId('hear-hello').click();
  const preview = page.getByRole('img', { name: /^Momo/ });
  await expect(preview).toHaveAttribute('data-state', 'speaking');
  await expect(preview).not.toHaveAttribute('data-state', 'speaking', { timeout: 10_000 });

  // 4–5. Confirm and arrive at the dashboard in Momo's theme.
  await page.getByRole('button', { name: 'Learn with Momo' }).click();
  await expect(page.getByRole('heading', { name: /Hello, Ravi/ })).toBeVisible();
  expect(await theme(page)).toBe('momo');
  await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', 'momo');
  await shot(page, '04-dashboard');

  // 6–8. Open a subject, choose a lesson and enter the classroom.
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Lessons' }).click();
  await expect(page).toHaveURL(/\/curriculum/);
  await page.getByRole('group', { name: 'Subject' }).getByText('Mathematics', { exact: true }).click();
  await page.getByRole('link', { name: 'Teach me Addition', exact: true }).first().click();
  await expect(page.locator('[data-section]').first()).toBeVisible();

  // 9. The same teacher is inside the board, speaking only with the voice, and pointing.
  await boardTeacher(page, 'momo');
  const figure = page.getByTestId('teacher').getByTestId('character');
  await expect(figure).toHaveAttribute('data-state', 'speaking', { timeout: 20_000 });
  await expect(figure).toHaveAttribute('data-pointing', 'true', { timeout: 20_000 });
  await shot(page, '05-classroom-momo');
  await page.getByTestId('pause').click();
  await expect(figure).toHaveAttribute('data-state', 'paused');
  expect(await page.evaluate(() => (window as unknown as { speechSynthesis: { speaking: boolean } }).speechSynthesis.speaking)).toBe(false);
  expect(await figure.locator('.m-a').evaluate((el) => getComputedStyle(el).opacity)).toBe('0');
  expect(await figure.locator('.m-rest').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
  await page.getByTestId('continue').click();
  await expect(figure).toHaveAttribute('data-state', /speaking|explaining/);

  // The teacher is a modest helper inside the board, not a fixed giant: well under half the board's height and wholly on it.
  const body = await page.getByTestId('teacher').getByTestId('character').boundingBox();
  const board = await page.getByTestId('board').boundingBox();
  expect(body && board && body.height < board.height * 0.45 && body.x >= board.x - 1 && body.x + body.width <= board.x + board.width + 1).toBeTruthy();

  // 10–11. Back to the dashboard: same teacher, same theme.
  await page.getByRole('link', { name: 'Back to my learning' }).click();
  await expect(page.getByTestId('dashboard-teacher')).toHaveAttribute('data-character', 'momo');
  expect(await theme(page)).toBe('momo');

  // 12–13. Settings: change to Astra.
  await page.getByTestId('profile-switcher').click();
  await page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByTestId('my-teacher')).toContainText('Momo');
  await shot(page, '06-settings');
  await page.getByTestId('change-teacher').click();
  await page.getByTestId('teacher-card-astra').click();
  await shot(page, '07-change-teacher');
  await page.getByRole('button', { name: 'Change to Astra' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Astra is your teacher now' })).toBeVisible();
  expect(await theme(page)).toBe('astra');

  // 14–15. The classroom now has Astra, through browser history too.
  await page.goBack();
  await page.goBack();
  await expect(page.getByTestId('classroom')).toBeVisible();
  await boardTeacher(page, 'astra');
  expect(await theme(page)).toBe('astra');
  await shot(page, '08-classroom-after-change');

  // 16–17. A reload keeps Astra.
  await page.reload();
  await boardTeacher(page, 'astra');
  expect(await theme(page)).toBe('astra');
  await page.goForward();
  await page.goForward();
  await expect(page.getByTestId('my-teacher')).toContainText('Astra');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:profiles')!));
  expect(saved[0]).toMatchObject({ nickname: 'Ravi', teacher: 'astra' });
});

test('a student from before teachers existed chooses once, keeping their name and lessons', async ({ page }) => {
  const [learner] = await withLearners(page, [{ grade: 'c2', nickname: 'Meena', teacher: null }]);
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toBeVisible();
  await page.getByTestId('teacher-card-fern').click();
  await page.getByRole('button', { name: 'Learn with Fern' }).click();
  await expect(page.getByRole('heading', { name: /Hello, Meena/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Hello, Meena/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:profiles')!));
  expect(saved[0]).toMatchObject({ id: learner.id, nickname: 'Meena', grade: 'c2', teacher: 'fern' });
});

test('a returning student opening the classroom directly sees their own teacher, with no chooser', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1', teacher: 'cosmo' }]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(page.locator('[data-section]').first()).toBeVisible();
  await boardTeacher(page, 'cosmo');
  expect(await theme(page)).toBe('cosmo');
});

for (const [name, size] of [['phone', { width: 375, height: 812 }], ['tablet', { width: 768, height: 1024 }], ['desktop', { width: 1440, height: 900 }]] as const) {
  test(`the classroom and teacher fit a ${name} screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await withLearners(page, [{ grade: 'c1', teacher: 'fern' }]);
    await page.goto('/classroom?q=Teach%20me%20addition');
    await expect(page.locator('[data-section]').first()).toBeVisible();
    const figure = await page.getByTestId('teacher').getByTestId('character').boundingBox();
    expect(figure).not.toBeNull();
    // The whole teacher is on screen, head to feet.
    expect(figure!.y).toBeGreaterThanOrEqual(0);
    expect(figure!.y + figure!.height).toBeLessThanOrEqual(size.height);
    expect(figure!.x).toBeGreaterThanOrEqual(0);
    expect(await noSideScroll(page)).toBe(true);
    await page.waitForTimeout(1_500);
    await shot(page, `09-classroom-${name}`);
    for (const path of ['/dashboard', '/settings', '/curriculum', '/progress', '/teacher']) {
      await page.goto(path);
      await expect(page.locator('main')).toBeVisible();
      expect(await noSideScroll(page), path).toBe(true);
    }
  });
}
