import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { BARE_URL } from '../../playwright.config';
import { ask, fastForward, open, room, sections, withLearners } from './helpers';

const PIN = '2468';

async function createPin(page: Page) {
  await page.getByLabel('PIN', { exact: true }).fill(PIN);
  await page.getByLabel('PIN again').fill(PIN);
  await page.getByRole('button', { name: 'Create PIN' }).click();
}

test('onboarding collects only what is needed and leads to the dashboard', async ({ page }) => {
  await page.route('**/api/club', (route) => route.abort());
  await page.goto('/');
  await page.getByRole('link', { name: 'Start learning' }).first().click();
  await expect(page.getByRole('heading', { name: 'Log in to Nebula' })).toBeVisible();
  await page.getByRole('link', { name: 'Create account' }).click();

  await page.getByRole('button', { name: 'Start learning' }).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('permission box');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill('Meena');
  await page.getByText('Class 2', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('48213');
  await page.getByLabel('Student’s password again', { exact: true }).fill('48213');
  await page.getByRole('button', { name: 'Start learning' }).click();

  // Straight after the name: choosing a cartoon teacher.
  await expect(page).toHaveURL(/\/teacher\?next=/);
  await expect(page.getByRole('heading', { name: 'Choose your teacher' })).toBeVisible();
  await page.getByTestId('teacher-card-fern').click();
  await page.getByRole('button', { name: 'Learn with Fern' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Meena' })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:profiles')!));
  expect(Object.keys(saved[0]).sort()).toEqual(['avatar', 'camera', 'createdAt', 'curriculum', 'grade', 'id', 'language', 'nickname', 'subjects', 'teacher', 'voiceInput']);
  expect(saved[0]).toMatchObject({ grade: 'c2', voiceInput: false, camera: false, teacher: 'fern' });
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'fern');
});

test('a lesson survives a reload and continues from the dashboard', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me the table of 6');
  await expect(page.locator('[data-section="s1"][data-cursor="3"]')).toBeAttached({ timeout: 30_000 });
  await page.getByTestId('pause').click();
  await expect(page).toHaveURL(/session=/);
  await page.waitForTimeout(700);
  await page.reload();
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  await expect(page.locator('[data-section="s1"][data-cursor="3"]')).toBeAttached();

  await page.goto('/dashboard');
  await page.getByRole('link', { name: 'Continue lesson' }).click();
  await page.getByTestId('continue').click();
  await fastForward(page);
  await expect(page.locator('[data-element="t10"]')).toBeAttached();
  await page.waitForTimeout(700);
  await page.goto('/progress');
  await expect(page.getByTestId('stats')).toContainText('Lessons completed1');
});

test('leaving the classroom straight after pausing keeps the exact place', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me the table of 5');
  await expect(page.locator('[data-section="s1"][data-cursor="2"]')).toBeAttached({ timeout: 30_000 });
  await page.getByTestId('pause').click();
  await page.getByRole('link', { name: 'Back to my learning' }).click();
  await page.getByRole('link', { name: 'Continue lesson' }).click();
  await expect(page.locator('[data-section="s1"][data-cursor="2"]')).toBeAttached();
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
});

test('practice answers are recorded, and wrong answers are encouraged', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1' }]);
  await open(page, 'What is 2 + 3?');
  const check = page.getByTestId('check');
  for (let i = 0; i < 200 && (await room(page).getAttribute('data-phase')) !== 'checking'; i++) {
    await page.getByRole('button', { name: 'Next step' }).click({ timeout: 500 }).catch(() => undefined);
    await page.waitForTimeout(80);
  }
  await check.getByRole('button', { name: '6', exact: true }).click();
  await expect(page.getByTestId('caption')).toContainText('Good try.');
  // Typing the answer counts as answering, not as a new doubt.
  await ask(page, 'five');
  await expect(room(page)).toHaveAttribute('data-phase', 'finished');
  await expect(sections(page)).toHaveCount(1);
  await page.waitForTimeout(700);
  await page.goto('/progress');
  await expect(page.getByTestId('stats')).toContainText('0 of 1');
});

test('keyboard, typing and zoom controls', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me shapes');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await page.getByTestId('board').focus();
  await page.keyboard.press('Space');
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  await page.keyboard.press('Space');
  await expect(room(page)).not.toHaveAttribute('data-phase', 'paused');
  await page.getByLabel('Type your question').pressSequentially('Wh');
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  await page.getByRole('button', { name: 'Zoom in' }).click();
  await expect(page.getByRole('button', { name: /zoom. Reset/ })).toHaveText('115%');
  await page.getByRole('button', { name: 'Replay the whole lesson' }).click();
  await expect(page.locator('[data-section="s1"][data-cursor="0"]')).toBeAttached();
  await page.getByRole('button', { name: 'Turn sound off' }).click();
  await expect(page.getByRole('button', { name: 'Turn sound on' })).toBeVisible();
});

test('curriculum explorer goes from class to subject to topic', async ({ page }) => {
  await withLearners(page, [{ grade: 'lkg' }]);
  await page.goto('/curriculum');
  // A saved LKG profile opens on LKG, its own class.
  await expect(page.getByRole('button', { name: 'LKG' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Class 4' }).click();
  await page.getByRole('button', { name: 'Mathematics' }).click();
  await expect(page.getByRole('heading', { name: 'Number and space' })).toBeVisible();
  await expect(page.getByRole('link', { name: /National Curriculum Framework for School Education/ })).toBeVisible();
  await page.getByRole('link', { name: 'Teach me Multiplication' }).click();
  await expect(page.locator('[data-element]').first()).toBeVisible();
});

test('parent area: PIN, profiles, voice permission, deletion', async ({ page }) => {
  await withLearners(page, [{ grade: 'c1', nickname: 'Asha' }, { grade: 'c3', nickname: 'Ravi' }]);
  await page.goto('/parent');
  await createPin(page);
  // Only the logged-in student's own parent area: the other student is not in it.
  await page.getByRole('tab', { name: 'My child' }).click();
  await expect(page.getByTestId('child')).toHaveCount(1);
  await expect(page.getByRole('main')).not.toContainText('Ravi');
  await page.getByTestId('child').first().getByLabel('Class').selectOption('c2');
  await expect(page.getByTestId('profile-switcher')).toContainText('Asha, Class 2');
  await page.getByRole('button', { name: 'Lock and leave' }).click();
  await page.goto('/parent');
  await page.getByLabel('PIN', { exact: true }).fill('1111');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('That PIN is not right.')).toBeVisible();
  await page.getByLabel('PIN', { exact: true }).fill(PIN);
  await page.getByRole('button', { name: 'Open' }).click();
  await page.getByRole('tab', { name: 'My child' }).click();
  await page.getByRole('button', { name: 'Account and data' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download all learning data' }).click();
  expect((await download).suggestedFilename()).toBe('ai-visual-teacher-data.json');

  await page.getByTestId('child').getByRole('button', { name: 'Delete learner' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByLabel('Child’s username')).toBeVisible();
});

test('administrator: sign in, see usage, and a limit takes effect', async ({ page }) => {
  // Runs against the no-credential server so changed limits cannot disturb other tests.
  await withLearners(page, [{ grade: 'c1' }]);
  await page.goto(`${BARE_URL}/classroom?q=What%20is%201%20%2B%202`);
  await expect(page.locator('[data-element]').first()).toBeVisible();
  await page.goto(`${BARE_URL}/parent?tab=usage`);
  await expect(page).toHaveURL(/\/admin\?tab=usage$/);
  await page.getByLabel('Administrator passcode').fill('wrong');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That passcode is not right.')).toBeVisible();
  await page.getByLabel('Administrator passcode').fill('e2e-admin-passcode');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('usage-stats')).toContainText('Built-in lessons today');
  await page.getByLabel('Spending per day (US dollars)').fill('2.5');
  await page.getByRole('button', { name: 'Save limits' }).click();
  await expect(page.getByText('Limits saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('usage-stats')).toContainText('of $2.50');
  await page.getByRole('tab', { name: 'Setup and status' }).click();
  await expect(page.getByTestId('system-status')).toContainText('nothing is sent to an AI service');
  await expect(page.getByTestId('system-status')).toContainText('Switched off. No Claude calls are made.');
});

test('server rejects unauthorised, cross-site and malformed requests', async ({ request }) => {
  expect((await request.get('/api/admin/usage')).status()).toBe(401);
  expect((await request.put('/api/admin/limits', { data: { dailyUsd: 999 } })).status()).toBe(401);
  expect((await request.post('/api/teach', { data: { message: 'x' } })).status()).toBe(400);
  expect((await request.post('/api/teach', { data: 'not json', headers: { 'content-type': 'application/json' } })).status()).toBe(400);
  expect((await request.post('/api/teach', { data: { message: 'x'.repeat(30_000) } })).status()).toBe(413);
  expect((await request.post('/api/teach', { data: {}, headers: { origin: 'https://evil.example' } })).status()).toBe(403);
  expect((await request.post('/api/tts', { data: {} })).status()).toBe(503);
  expect((await request.post('/api/stt', { multipart: { a: 'b' } })).status()).toBe(503);
  // A production server with nothing configured will not spend money for anonymous callers.
  const closed = await (await request.get(`${BARE_URL}/api/status`)).json();
  expect(closed.access).toMatchObject({ unlocked: false, closedWithoutSetup: true });
  expect(JSON.stringify(closed)).not.toContain('e2e-admin-passcode');
  const page = await request.get('/');
  expect(page.headers()['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(page.headers()['permissions-policy']).toContain('microphone=(self)');
});

test.describe('accessibility (automated checks only)', () => {
  for (const path of ['/', '/onboarding', '/dashboard', '/curriculum', '/progress', '/privacy', '/classroom']) {
    test(`no detectable violations on ${path}`, async ({ page }) => {
      await withLearners(page, [{ grade: 'c2' }]);
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      const result = await new AxeBuilder({ page }).analyze();
      expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(', ')}`)).toEqual([]);
    });
  }
  test('no detectable violations on the front door', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('student-login')).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1000);
    const result = await new AxeBuilder({ page }).analyze();
    expect(result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(', ')}`)).toEqual([]);
  });
  test('no detectable violations in a running lesson and the parent area', async ({ page }) => {
    await withLearners(page, [{ grade: 'c2' }]);
    await open(page, 'What is 2 + 3?');
    await ask(page, 'What is a circle?');
    await expect(sections(page)).toHaveCount(2);
    await page.waitForTimeout(1500);
    await page.getByTestId('pause').click();
    await page.getByRole('button', { name: 'Lesson notes' }).click();
    await page.waitForTimeout(300);
    // Waiting sections are deliberately dimmed; their text is checked at full strength.
    await page.addStyleTag({ content: '.board-section-waiting { opacity: 1 !important; }' });
    const lesson = await new AxeBuilder({ page }).analyze();
    expect(lesson.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(', ')}`)).toEqual([]);
    await page.goto('/parent');
    await createPin(page);
    await page.waitForLoadState('networkidle');
    const parent = await new AxeBuilder({ page }).analyze();
    expect(parent.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 4).join(', ')}`)).toEqual([]);
  });
});

