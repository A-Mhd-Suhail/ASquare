/** The recruiter's Talent Hub, the parent's switch and graphs, and the subject strip. The AI is the MOCK test double. */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { withLearners } from './helpers';

const tag = Date.now().toString(36).slice(-6);
const fits = () => document.documentElement.scrollWidth <= window.innerWidth;

for (const [size, viewport] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`home: subjects scroll sideways and there is a door for recruiters (${size})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/');
    const tiles = page.locator('.hm-tiles > li');
    const tops = await tiles.evaluateAll((all) => new Set(all.map((li) => li.getBoundingClientRect().top)).size);
    expect(tops).toBe(1);
    expect(await page.locator('.hm-tiles').evaluate((ul) => ul.scrollWidth > ul.clientWidth)).toBe(true);
    if (size === 'desktop') {
      await page.getByRole('button', { name: 'More subjects' }).click();
      await expect.poll(() => page.locator('.hm-tiles').evaluate((ul) => ul.scrollLeft)).toBeGreaterThan(0);
    }
    expect(await page.evaluate(fits)).toBe(true);
    await page.locator('.hm-subjects').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `test-results/sweep/${size}-home-subjects.png` });
    await page.getByRole('link', { name: 'Recruiters: Talent Hub' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Nebula Talent Hub' })).toBeVisible();
  });
}

test('a student is seen by a recruiter only after the parent and the site owner both say yes', async ({ page, browser, baseURL }) => {
  test.setTimeout(150_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const username = `kavi_${tag}`;
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByText('Class 12', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('a');
  await page.getByLabel('Student’s password again', { exact: true }).fill('a');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await page.getByTestId('confirm-teacher').click();
  await expect(page.getByRole('heading', { name: `Hello, ${username}` })).toBeVisible();

  const recruiter = await (await browser.newContext({ baseURL })).newPage();
  await recruiter.goto('/talent');
  await recruiter.getByRole('button', { name: 'Apply for access' }).click();
  await recruiter.getByLabel('Company or organisation').fill(`Acme ${tag}`);
  await recruiter.getByLabel('Your name').fill('Priya');
  await recruiter.getByLabel('Website').fill('acme.example');
  await recruiter.getByLabel(/Company registration number/).fill('U72900TN2020PTC1');
  await recruiter.getByLabel('City of your office').fill('Chennai');
  await recruiter.getByLabel(/What your organisation does/).fill('We build school apps and hire Python interns.');
  await recruiter.getByLabel('Work email').fill(`hr_${tag}@acme.example`);
  await recruiter.getByLabel('Password').fill('long-enough');
  await recruiter.getByRole('button', { name: 'Send application' }).click();
  await expect(recruiter.getByTestId('talent-waiting')).toBeVisible();

  const owner = await (await browser.newContext({ baseURL })).newPage();
  await owner.goto('/admin');
  await owner.getByLabel('Admin password').fill('12345');
  await owner.getByRole('button', { name: 'Log in' }).click();
  await owner.getByRole('tab', { name: 'Verify' }).click();
  const row = owner.getByTestId('admin-scout').filter({ hasText: `Acme ${tag}` });
  await owner.getByLabel('Approval code').fill('12345');
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(owner.getByRole('main').getByRole('alert')).toContainText('not right');
  await owner.getByLabel('Approval code').fill('e2e-recruiter-code');
  await row.getByRole('button', { name: 'Approve' }).click();
  await expect(row.getByRole('button', { name: 'Remove access' })).toBeVisible();

  await recruiter.reload();
  await expect(recruiter.getByRole('searchbox')).toBeVisible();
  await expect(recruiter.getByText(username)).toHaveCount(0);

  await page.goto('/parent?tab=recruiters');
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  const child = page.getByRole('region', { name: `Recruiters and ${username}` });
  await child.getByLabel(`${username}’s password`).fill('a');
  await child.getByRole('button', { name: 'Open' }).click();
  await child.getByRole('checkbox').first().check();
  await child.getByRole('button', { name: 'Switch on' }).first().click();
  await expect(child.getByTestId('sponsor-state')).toContainText('Sponsors cannot see');
  await expect(child.getByTestId('listed-state')).toContainText('can see');

  await recruiter.reload();
  const card = recruiter.getByTestId('talent').filter({ hasText: username });
  await card.getByText('Show interest').click();
  await card.getByLabel('Message to the parent').fill('We liked your work and would like to talk about an internship.');
  await card.getByRole('button', { name: 'Send to the parent' }).click();
  await expect(card.getByText('Interest sent. Send again')).toBeVisible();
  expect(await recruiter.evaluate(fits)).toBe(true);
  expect((await new AxeBuilder({ page: recruiter }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await recruiter.screenshot({ path: 'test-results/sweep/desktop-talent.png', fullPage: true });
  await recruiter.setViewportSize({ width: 360, height: 740 });
  expect(await recruiter.evaluate(fits)).toBe(true);

  await page.reload();
  await child.getByLabel(`${username}’s password`).fill('a');
  await child.getByRole('button', { name: 'Open' }).click();
  await expect(child.getByTestId('interest')).toContainText(`Acme ${tag}`);

  // The graphs: time counted while the student was logged in.
  await page.getByRole('tab', { name: 'Progress' }).click();
  await expect(page.getByTestId('usage-charts')).toContainText('Time learning');
  await expect(page.getByTestId('chart')).toHaveCount(5);
  expect(await page.evaluate(fits)).toBe(true);
  // The chosen tab fades into its new colours: measure them once it has.
  await page.waitForTimeout(400);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.screenshot({ path: 'test-results/sweep/phone-parent-graphs.png', fullPage: true });
});

const signUp = async (page: import('@playwright/test').Page, username: string) => {
  await page.goto('/onboarding');
  await page.getByText('I am this child’s parent or guardian').click();
  await page.getByLabel('Username', { exact: true }).fill(username);
  await page.getByText('Class 5', { exact: true }).click();
  await page.getByLabel('Student’s password', { exact: true }).fill('a');
  await page.getByLabel('Student’s password again', { exact: true }).fill('a');
  await page.getByRole('button', { name: 'Start learning' }).click();
  await page.getByTestId('confirm-teacher').click();
  await expect(page.getByRole('heading', { name: `Hello, ${username}` })).toBeVisible();
};

for (const [size, viewport] of [['phone', { width: 360, height: 740 }], ['desktop', { width: 1280, height: 800 }]] as const) {
  test(`live test: one question after another, checked at once, and kept for the parent (${size})`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await signUp(page, `live${size}_${tag}`);
    await page.goto('/test/live');
    await page.getByRole('button', { name: 'Start', exact: true }).click();
    const question = page.getByTestId('live-question');
    const answer = async () => {
      await expect(question).toBeVisible();
      const choices = page.getByRole('group', { name: 'Choose the answer' }).getByRole('button');
      if (await choices.count()) await choices.first().click();
      else {
        await page.getByLabel('Your answer').fill('7');
        await page.getByRole('button', { name: 'Check my answer' }).click();
      }
      await expect(page.getByTestId('live-verdict')).toBeVisible();
    };
    // More than one batch, so it is seen to keep going.
    for (let i = 1; i <= 8; i++) {
      await answer();
      await expect(page.getByTestId('live-score')).toContainText(`of ${i}`);
      if (i === 1) await page.screenshot({ path: `test-results/sweep/${size}-live-test.png`, fullPage: true });
      expect(await page.evaluate(fits)).toBe(true);
      await page.getByRole('button', { name: 'Next question' }).click();
    }
    await page.getByRole('button', { name: 'End test' }).click();
    await page.goto('/test');
    await expect(page.getByTestId('past-test').first()).toContainText('Live test');
  });
}

test('each page has its own top bar, and a project file is added where it can be seen', async ({ page }) => {
  const tabs = page.getByRole('banner').getByRole('link', { name: 'My learning' });
  await page.goto('/parent');
  await expect(tabs).toHaveCount(0);
  await signUp(page, `file_${tag}`);
  await expect(tabs).toBeVisible();
  await page.goto('/parent');
  await expect(tabs).toHaveCount(0);
  await expect(page.getByRole('banner')).toContainText('Parent area');
  await page.goto('/club');
  await expect(tabs).toHaveCount(0);
  await page.getByRole('button', { name: 'Project', exact: false }).first().click();
  await page.getByLabel('Project name').fill('Star counter');
  await page.getByRole('button', { name: 'Java', exact: true }).click();
  await page.getByLabel('What does it do?').fill('It counts the stars in a list.');
  await page.getByLabel('Choose a code file').setInputFiles({ name: 'Stars.java', mimeType: 'text/plain', buffer: Buffer.from('class Stars {\n  int count = 5;\n}\n') });
  await expect(page.getByTestId('filed')).toContainText('Stars.java added');
  await expect(page.getByLabel('Your code (optional)')).toHaveValue(/class Stars/);
  await page.screenshot({ path: 'test-results/sweep/desktop-upload.png', fullPage: true });
  await page.getByRole('button', { name: 'Share project' }).click();
  await expect(page.getByTestId('shared')).toBeVisible();
  const sections = page.getByRole('navigation', { name: 'Nebula Campus' });
  for (const name of ['Network', 'Chat', 'Alerts', 'Profile', 'Home']) {
    await sections.getByRole('button', { name }).click();
    await page.waitForTimeout(500);
    await page.screenshot({ path: `test-results/sweep/desktop-campus-${name}.png` });
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${name}: ${v.id} ${v.nodes[0].target}`)).toEqual([]);
  }
});

test('the parent graphs draw from lessons and tests already done', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('avt:v1:profiles')) return;
    const id = 'graph-student-0001';
    localStorage.setItem('avt:v1:profiles', JSON.stringify([{ id, nickname: 'Mala', grade: 'c5', language: 'en', curriculum: 'cbse-ncert', subjects: ['maths', 'english', 'evs'], avatar: '🦚', voiceInput: false, teacher: 'pip', createdAt: '2026-01-01T00:00:00.000Z' }]));
    const now = new Date();
    const at = (ago: number) => { const d = new Date(now); d.setDate(d.getDate() - ago); return d; };
    const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    localStorage.setItem(`avt:v1:usage:${id}`, JSON.stringify(Object.fromEntries([0, 1, 3, 4, 8].map((ago, i) => [day(at(ago)), { minutes: 12 + i * 9, hours: { [String(7 + i * 3)]: 12 + i * 9 } }]))));
    localStorage.setItem(`avt:v1:p:${id}:progress`, JSON.stringify([
      { key: 'a', title: 'Fractions', subject: 'maths', explored: 1, completed: 4, checksAsked: 10, checksCorrect: 8, lastAt: now.toISOString() },
      { key: 'b', title: 'Plants', subject: 'evs', explored: 1, completed: 2, checksAsked: 3, checksCorrect: 1, lastAt: now.toISOString() },
      { key: 'c', title: 'Nouns', subject: 'english', explored: 1, completed: 1, checksAsked: 0, checksCorrect: 0, lastAt: now.toISOString() },
    ]));
  });
  // Nobody is logged in, so the parent says which child is theirs.
  await page.goto('/parent?tab=report');
  await page.getByLabel('Child’s username').fill('Mala');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  await expect(page.getByTestId('usage-charts')).toContainText('5 of 14');
  await page.getByRole('button', { name: '7 days' }).click();
  await expect(page.getByTestId('usage-charts')).toContainText('4 of 7');
  await page.waitForTimeout(1200);
  await page.getByTestId('usage-charts').screenshot({ path: 'test-results/sweep/desktop-parent-graphs.png' });
});

test('the person running the site clears old students from the Admin page', async ({ page }) => {
  await withLearners(page, [{ grade: 'c5', nickname: 'Rose' }, { grade: 'c6', nickname: 'Mary' }]);
  await page.goto('/admin?tab=students');
  // Not open to a child who finds the page.
  await expect(page.getByText('Sign in under Usage and limits first.')).toBeVisible();
  await page.getByRole('tab', { name: 'Usage and limits' }).click();
  await page.getByLabel('Administrator passcode').fill('e2e-admin-passcode');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('usage-stats')).toBeVisible();
  await page.getByRole('tab', { name: 'Students' }).click();
  await expect(page.getByTestId('admin-student')).toHaveCount(2);
  await page.getByTestId('admin-student').filter({ hasText: 'Mary' }).getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('button', { name: 'Yes, delete' }).click();
  await expect(page.getByTestId('admin-student')).toHaveCount(1);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id} ${v.nodes[0].target}`)).toEqual([]);
});

for (const [size, width] of [['phone', 390], ['desktop', 1280]] as const) {
  test(`the parent dashboard is colourful and accessible (${size})`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await withLearners(page, [{ grade: 'c5', nickname: 'Mala', id: 'dash-student-0001' }]);
    await page.addInitScript(() => {
      const now = new Date().toISOString();
      localStorage.setItem('avt:v1:p:dash-student-0001:progress', JSON.stringify([
        { key: 'a', title: 'Fractions', subject: 'maths', explored: 1, completed: 4, checksAsked: 10, checksCorrect: 8, lastAt: now },
        { key: 'b', title: 'Plants', subject: 'evs', explored: 1, completed: 2, checksAsked: 3, checksCorrect: 1, lastAt: now },
      ]));
    });
    await page.goto('/parent');
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await expect(page.getByTestId('topics')).toContainText('Fractions');
    await expect(page.getByRole('tab')).toHaveText(['Progress', 'My child', 'Permission', 'Recruiters']);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `test-results/sweep/${size}-parent-dashboard.png`, fullPage: true });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id} ${v.nodes[0].target}`)).toEqual([]);
  });
}
