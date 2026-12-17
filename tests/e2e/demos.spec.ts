/**
 * The one-click demos: every made-up person can be entered without signing in, every screen is filled, and a demo
 * never reaches the real school, Network, Talent Hub or Investors servers.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { DEMO_PEOPLE } from '../../src/lib/demo-school';

const axe = async (page: Page) => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const fits = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

/** Records any request to a real account or storage route. The institution demo route is the only one allowed. */
function watch(page: Page) {
  const real: string[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (/^\/api\/(club|scout|campus|ask|teach|tutor|tts|chat)/.test(url.pathname) || (url.pathname === '/api/institution' && r.method() !== 'GET')) real.push(`${r.method()} ${url.pathname}`);
  });
  return real;
}

test('the demo hub lists every person with a user name and a one-click button', async ({ page }) => {
  await page.goto('/demo');
  for (const person of DEMO_PEOPLE) {
    const link = page.getByRole('link', { name: new RegExp(`^Enter as ${person.name},`) });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', `/institution?demo=${person.role}&who=${person.id}`);
  }
  await expect(page.getByText('demo.kavin').first()).toBeVisible();
  for (const name of ['Demo Asha in Nebula Network', 'Demo Asha in My Study Room', 'Demo Software Company in Recruiters', 'Demo Education Trust in Investors']) {
    await expect(page.getByRole('link', { name: `Enter as ${name}` })).toBeVisible();
  }
  expect(await axe(page)).toEqual([]);
  await page.screenshot({ path: 'test-results/sweep/demo-hub.png', fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => fits(page)).toBeLessThanOrEqual(0);
});

test('one click enters the school as every demo person and each sees only their own part', async ({ page }) => {
  test.setTimeout(300_000);
  const real = watch(page);
  const bad: string[] = [];
  page.on('pageerror', (e) => bad.push(String(e)));
  for (const person of DEMO_PEOPLE) {
    await page.goto('/demo');
    await page.getByRole('link', { name: new RegExp(`^Enter as ${person.name},`) }).click();
    await expect(page.getByTestId('demo-bar')).toBeVisible();
    const tabs = page.getByRole('tab');
    await expect(tabs.first()).toBeVisible();
    const profile = page.getByRole('region', { name: 'Your profile' });
    // A parent sees the child's profile.
    if (person.role !== 'admin') await expect(profile.getByRole('heading', { level: 1 })).toContainText(person.role === 'parent' ? person.name.replace('Parent of ', '') : person.name);
    for (const name of await tabs.allInnerTexts()) {
      await page.getByRole('tab', { name, exact: true }).click();
      const text = await page.getByRole('main').innerText();
      for (const word of ['undefined', 'NaN', '[object Object]', 'Invalid Date']) expect(text, `${person.name} > ${name}`).not.toContain(word);
    }
    if (person.role === 'student') {
      await page.getByRole('tab', { name: 'Notes', exact: true }).click();
      await expect(page.getByRole('main')).toContainText('class notes');
    }
  }
  expect(bad).toEqual([]);
  expect(real).toEqual([]);
});

test('the school demo fills the head master’s reports, leagues and calendar', async ({ page }) => {
  await page.goto('/institution?demo=hm&who=HM-01');
  await expect(page.getByRole('tab', { name: 'Home', exact: true })).toBeVisible();
  const tabs = await page.getByRole('tab').allInnerTexts();
  expect(tabs).toEqual(expect.arrayContaining(['Calendar and topics']));
  await page.getByRole('tab', { name: 'Calendar and topics', exact: true }).click();
  await expect(page.getByRole('main')).toContainText('Mathematics');
  await page.screenshot({ path: 'test-results/sweep/demo-hm.png', fullPage: true });
  // The person picker switches to another student in one step.
  await page.goto('/institution?demo=student&who=S-0003');
  await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('heading', { level: 1 })).toContainText('Demo Arjun');
  await page.getByLabel('Person').selectOption('S-0011'.replace('S-0011', 'S-0002'));
  await expect(page.getByRole('region', { name: 'Your profile' }).getByRole('heading', { level: 1 })).toContainText('Demo Nila');
});

test('Nebula Network demo: post, like, comment, connect and chat all work without the server', async ({ page }) => {
  const real = watch(page);
  await page.goto('/demo/network');
  await expect(page.getByTestId('demo-bar')).toBeVisible();
  await expect(page.getByText('demo_asha').first()).toBeVisible();
  // Post.
  await page.getByPlaceholder('What did you learn or make today?').fill('I finished my fractions homework.');
  await page.getByRole('button', { name: /^Post/ }).click();
  await expect(page.getByText('I finished my fractions homework.')).toBeVisible();
  // Like a friend's post.
  const like = page.getByRole('button', { name: /^Like/ }).nth(1);
  const was = await like.getAttribute('aria-pressed');
  await like.click();
  await expect(like).toHaveAttribute('aria-pressed', was === 'true' ? 'false' : 'true');
  // Comment.
  await page.getByRole('button', { name: /^Comment/ }).first().click();
  await page.getByRole('textbox', { name: /comment/i }).first().fill('Well done!');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Well done!').first()).toBeVisible();
  // Accept a connection request.
  await page.getByRole('button', { name: /Network/ }).first().click();
  await page.getByRole('button', { name: 'Accept' }).first().click();
  await expect(page.getByRole('button', { name: 'Accept' })).toHaveCount(1);
  // Chat.
  await page.getByRole('button', { name: /Chat/ }).first().click();
  await page.getByRole('button', { name: /demo_kavin/ }).first().click();
  await page.getByRole('textbox').last().fill('Hello Kavin');
  await page.keyboard.press('Enter');
  await expect(page.getByText('Hello Kavin')).toBeVisible();
  await page.screenshot({ path: 'test-results/sweep/demo-network.png', fullPage: true });
  expect(real).toEqual([]);
});

test('My Study Room demo: progress, lesson, canned doubt answer, tests, certificates and games', async ({ page }) => {
  const real = watch(page);
  await page.goto('/demo/study');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Demo Asha');
  await expect(page.getByText('Day streak')).toBeVisible();
  await page.getByRole('button', { name: 'Lesson', exact: true }).click();
  await page.getByRole('button', { name: 'Watch Nebula explain' }).click();
  await expect(page.getByTestId('demo').getByRole('button', { name: /Pause|Watch again/ })).toBeVisible();
  await page.getByRole('button', { name: 'Ask a doubt', exact: true }).click();
  await page.getByLabel('Your question').fill('Why does the sign change in an equation?');
  await page.getByRole('button', { name: 'Ask', exact: true }).click();
  await expect(page.getByTestId('demo-answer').first()).toContainText('balance');
  await page.getByRole('button', { name: 'Tests', exact: true }).click();
  await expect(page.getByText('You wrote: x = 19')).toBeVisible();
  await page.getByRole('button', { name: 'Certificates', exact: true }).click();
  await expect(page.getByText('Python basics')).toBeVisible();
  await page.getByRole('button', { name: 'Games', exact: true }).click();
  await page.getByRole('button', { name: 'Play Memory Pairs' }).click();
  await expect(page.getByRole('heading', { name: 'Games' })).toBeVisible();
  expect(await axe(page)).toEqual([]);
  expect(real).toEqual([]);
});

for (const [path, count, hidden] of [['/talent?demo=1', 9, ['demo_sana', 'demo_hari']], ['/sponsor?demo=1', 7, ['demo_sana', 'demo_hari', 'demo_nila', 'demo_joseph']]] as const) {
  test(`${path}: many made-up students, the ones a parent hid are not shown, and an offer can be sent`, async ({ page }) => {
    const real = watch(page);
    await page.goto(path);
    await expect(page.getByTestId('talent')).toHaveCount(count);
    for (const name of hidden) await expect(page.getByRole('heading', { name })).toHaveCount(0);
    await page.getByLabel(/Search by skill/).fill('python');
    await expect(page.getByTestId('talent').first()).toContainText('demo_');
    await page.getByTestId('talent').first().getByText(/Show interest|Interest sent/).click();
    await page.getByLabel('Message to the parent').first().fill('We would like to talk to you about this.');
    await page.getByRole('button', { name: 'Send to the parent' }).first().click();
    await expect(page.getByText('Interest sent. Send again').first()).toBeVisible();
    expect(await axe(page)).toEqual([]);
    await page.screenshot({ path: `test-results/sweep/demo-${path.slice(1, 4)}.png`, fullPage: true });
    expect(real).toEqual([]);
  });
}
