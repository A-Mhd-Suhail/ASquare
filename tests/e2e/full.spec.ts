/** Every course to its certificate, every screen at phone and desktop size, and a whole class joining. The AI is the MOCK test double. */
import { expect, test, type Page } from '@playwright/test';
import { COURSES } from '../../src/lib/courses';
import { EXAMS } from '../../src/lib/server/exams';

async function register(page: Page, name: string) {
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill(name);
  await page.getByText('Class 7', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('a');
  await page.getByLabel('Student’s password again', { exact: true }).fill('a');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await page.getByTestId('confirm-teacher').click();
  await expect(page.getByRole('heading', { name: `Hello, ${name}`, exact: true })).toBeVisible();
}
const unique = (name: string) => `${name}_${Date.now().toString(36).slice(-6)}`;
const join = (page: Page, username: string) => page.request.post('/api/club', { headers: { origin: new URL(page.url()).origin }, data: { action: 'join', username, password: '1', avatar: '🦊', parentOk: true } });

test('every course exam can be passed, and each gives a certificate that prints', async ({ page }) => {
  test.setTimeout(240_000);
  const username = unique('nila');
  await register(page, username);
  await page.goto('/club');
  await page.getByRole('navigation', { name: 'Nebula Network' }).getByRole('button', { name: 'Profile' }).click();
  await page.getByRole('tab', { name: 'Certificates' }).click();
  for (const course of COURSES) {
    await page.getByRole('button', { name: `Take the ${course.title} exam`, exact: true }).click();
    const questions = page.locator('fieldset');
    await expect(questions).toHaveCount(10);
    const answers = new Map(EXAMS[course.id].map((row) => [row[0], row[1]]));
    for (let i = 0; i < 10; i++) {
      const asked = (await questions.nth(i).locator('p').first().innerText()).replace(/^\d+\.\s*/, '');
      await questions.nth(i).getByText(answers.get(asked)!, { exact: true }).click();
    }
    await page.getByRole('button', { name: 'Submit exam' }).click();
    await expect(page.getByTestId('exam-result')).toContainText('You passed');
    await page.getByRole('button', { name: 'See my certificate' }).click();
  }
  await expect(page.locator('.campus-award')).toHaveCount(COURSES.length);
  await page.locator('.campus-award').filter({ hasText: 'Java' }).first().click();
  const certificate = page.getByTestId('certificate');
  await expect(certificate).toContainText(username);
  await expect(certificate).toContainText('10 of 10 correct');
  await page.emulateMedia({ media: 'print' });
  await expect(certificate).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Nebula Network' })).toBeHidden();
  await page.screenshot({ path: 'test-results/certificate-print.png', fullPage: true });
});

test('a whole class on one connection can join, and one username works on another device', async ({ page, browser, baseURL }) => {
  await page.goto('/club');
  const names = Array.from({ length: 30 }, (_, i) => unique(`pupil${i}`));
  for (const name of names) expect((await join(page, name)).status(), name).toBe(200);
  const other = await browser.newContext({ baseURL });
  const friend = await other.newPage();
  await friend.goto('/dashboard');
  await friend.getByLabel('Username', { exact: true }).fill(names[7].toUpperCase());
  await friend.getByLabel('Password', { exact: true }).fill('1');
  await friend.getByRole('button', { name: 'Log in' }).click();
  // The account is known; this device only needs the class.
  await expect(friend).toHaveURL(/\/onboarding\?name=/);
  await expect(friend.getByLabel('Username', { exact: true })).toHaveValue(names[7].toUpperCase());
  await other.close();
});

test('the front door: no list of students, a demo without a password, and one username for Campus', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const username = unique('tara');
  await register(page, username);
  await page.getByTestId('profile-switcher').click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page.getByRole('heading', { name: 'Log in to Nebula' })).toBeVisible();
  await expect(page.getByRole('main').getByText(username)).toHaveCount(0);
  await page.screenshot({ path: 'test-results/door-phone.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'Continue with demo' }).click();
  await expect(page.getByRole('heading', { name: 'Hello, Demo' })).toBeVisible();
  await page.goto('/club');
  await expect(page.getByRole('main')).toContainText('The Nebula Network needs your own account');
  await page.getByTestId('profile-switcher').click();
  await page.getByRole('button', { name: 'Log out' }).click();

  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByLabel('Password', { exact: true }).fill('a');
  await page.getByRole('button', { name: 'Log in' }).click();
  // Logged in on the Campus page, so Campus opens with the same username and password.
  await expect(page.getByRole('navigation', { name: 'Nebula Network' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: `Hello, ${username}` })).toBeVisible();
});

test('a finished course lesson is ticked in its course', async ({ page }) => {
  test.setTimeout(200_000);
  await register(page, 'Ilan');
  await page.goto('/courses');
  await page.getByRole('button', { name: /Java Big apps/ }).click();
  await expect(page.getByTestId('course-progress')).toContainText('0 of 20');
  await page.getByRole('link', { name: /Loops/ }).click();
  await expect.poll(() => page.evaluate(() => Object.entries(localStorage).some(([, v]) => v.includes('"status":"completed"'))), { timeout: 150_000 }).toBe(true);
  await page.goto('/courses');
  await page.getByRole('button', { name: /Java Big apps/ }).click();
  await expect(page.getByTestId('course-progress')).toContainText('1 of 20');
});

const SCREENS = ['/', '/about', '/privacy', '/dashboard', '/curriculum', '/test', '/test/written', '/test/live', '/test/written/upload', '/test/written/live', '/test/written/hand', '/books', '/progress', '/play', '/courses', '/club', '/settings', '/teacher', '/parent', '/admin', '/talent', '/delete-account', '/phone-camera', '/classroom?q=Teach%20me%20fractions', '/no-such-page'];

for (const [size, viewport] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`every screen opens cleanly on a ${size}`, async ({ page }, info) => {
    test.setTimeout(200_000);
    await page.setViewportSize(viewport);
    await register(page, 'Ravi');
    await page.screenshot({ path: `test-results/sweep/${size}-0bar.png` });
    const problems: string[] = [];
    let at = '';
    page.on('pageerror', (e) => problems.push(`${at}: ${e.message}`));
    // Asking "am I logged in?" answers 401, and a page that is not there answers 404: neither is a fault.
    const expected = (status: number) => status === 401 || (status === 404 && at === '/no-such-page');
    page.on('console', (m) => { if (m.type() === 'error' && !expected(Number(/status of (\d+)/.exec(m.text())?.[1]))) problems.push(`${at}: ${m.text()}`); });
    page.on('response', (r) => { if (r.status() >= 400 && !expected(r.status())) problems.push(`${at}: ${r.status()} ${new URL(r.url()).pathname}`); });
    for (const screen of SCREENS) {
      at = screen;
      await page.goto(screen);
      await page.waitForTimeout(900);
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (wide > 0) problems.push(`${screen}: ${wide}px wider than the screen`);
      await info.attach(`${size} ${screen}`, { body: await page.screenshot({ path: `test-results/sweep/${size}${screen.split('?')[0].replace(/\//g, '-') || '-home'}.png` }), contentType: 'image/png' });
    }
    expect(problems).toEqual([]);
  });
}

test('every course lists its lessons, and the home menu stays on one line on a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto('/');
  const tops = await page.getByRole('navigation', { name: 'Main' }).getByRole('link').filter({ visible: true }).evaluateAll((links) => links.map((l) => l.getBoundingClientRect().top));
  expect(new Set(tops).size).toBe(1);
  await register(page, 'Mani');
  await page.goto('/courses');
  for (const course of COURSES) {
    await page.getByRole('button', { name: `${course.title} ${course.blurb}` }).click();
    await expect(page.locator('ol > li')).toHaveCount(course.topics.length);
    await page.getByRole('button', { name: 'All courses' }).click();
  }
});
