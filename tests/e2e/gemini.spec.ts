/**
 * The whole app with the real Gemini adapter, talking to a local imitation of
 * Google's API. Proves the wiring, not the real service.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { CANARY, FAKE_GEMINI_URL, GEMINI_URL } from '../../playwright.config';
import { spoken, ask, fastForward, giveConsent, open, room, sections, withLearners } from './helpers';

test.describe.configure({ mode: 'serial' });

interface Logged { method: string; path: string; headers: Record<string, string>; body: { input: string; store: boolean; model: string } | null }
const calls = async (request: APIRequestContext) => ((await (await request.get(`${FAKE_GEMINI_URL}/__log`)).json()) as Logged[]);
const generated = async (request: APIRequestContext, containing = '') => (await calls(request)).filter((c) => c.method === 'POST' && c.body?.input.includes(containing));
const claudeCalls = async (request: APIRequestContext) => (await calls(request)).filter((c) => c.path.includes('anthropic') || c.path.includes('/v1/messages'));

async function admin(request: APIRequestContext, action: 'check' | 'resume') {
  await request.post('/api/admin/session', { data: { passcode: 'e2e-admin-passcode' } });
  return (await (await request.post('/api/admin/ai', { data: { action } })).json()) as { ok?: boolean; message: string };
}

test.beforeAll(async ({ request }) => {
  await request.get(`${FAKE_GEMINI_URL}/__reset`);
  await admin(request, 'resume');
});

/** Learners whose parent has allowed their questions to go to the teacher. permission itself is tested in gemini-voice.spec. */
async function permitted(page: Page, learners: Parameters<typeof withLearners>[1]) {
  const saved = await withLearners(page, learners);
  for (const learner of saved) await giveConsent(page.request, GEMINI_URL, learner.id, ['teaching']);
  return saved;
}

const lesson = (page: Page) => open(page, 'Teach me why rain falls');

test('teaches a complete lesson and draws it', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c3' }]);
  await lesson(page);
  await expect(page.getByTestId('source')).toHaveText('AI teacher');
  await expect(page.getByTestId('mock-banner')).toHaveCount(0);
  await expect(page.locator('[data-element="stars"] svg')).toHaveAttribute('aria-label', '5 stars', { timeout: 40_000 });
  await expect(page.locator('[data-element="sum"] annotation')).toHaveText('3 + 2 = 5', { timeout: 40_000 });
  await fastForward(page);
  const [first] = await generated(request, 'why rain falls');
  expect(first.body).toMatchObject({ model: 'gemini-3.1-flash-lite', store: false });
  expect(first.body!.input).toContain('Class: Class 3');
});

test('answers a doubt, survives nested interruptions and resumes', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c2' }]);
  await open(page, 'Teach me how clouds form');
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 30_000 });
  await ask(page, 'Why are clouds white?');
  await expect(page.locator('[data-section="s2"] [data-element]').first()).toBeVisible();
  const frozen = await page.locator('[data-section="s1"]').getAttribute('data-cursor');
  await ask(page, 'Why do they float?');
  await expect(sections(page)).toHaveCount(3);
  await expect(page.locator('[data-section="s1"]')).toHaveAttribute('data-cursor', frozen!);
  // The speech log, not the caption: these lines are short and can pass between two looks at the screen.
  await expect.poll(() => spoken(page), { timeout: 60_000 }).toContain('Now, back to your earlier question.');
  await expect.poll(() => spoken(page), { timeout: 60_000 }).toContain('Now, let us go back to our lesson.');
  await expect(page.locator('[data-section="s1"][data-active]')).toBeAttached();
  await fastForward(page);
  await expect(sections(page)).toHaveCount(3);
  const doubts = await generated(request, 'Why do they float?');
  expect(doubts).toHaveLength(1);
  expect(doubts[0].body!.input).toContain('Lesson: Fake Gemini: Why are clouds white?');
});

test('a temporary outage is retried without bothering the child', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c4' }]);
  await open(page, 'Tell me about rivers fake-503-once');
  await expect(page.locator('[data-element="stars"]')).toBeVisible({ timeout: 40_000 });
  expect(await generated(request, 'rivers')).toHaveLength(2);
});

test('asking the same thing again does not call the AI again', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c4' }]);
  await open(page, 'Why is the sea salty');
  await fastForward(page);
  await page.getByRole('button', { name: 'New lesson' }).click();
  await ask(page, 'Why is the sea salty?');
  await expect(page.locator('[data-element="stars"]')).toBeVisible();
  expect(await generated(request, 'the sea salty')).toHaveLength(1);
});

test('an unavailable model is reported clearly; only the Gemini standby model is tried, never another company', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await ask(page, 'Why do leaves fall fake-404');
  await expect(page.getByTestId('caption')).toContainText('not set up correctly');
  await expect(page.getByRole('link', { name: 'Open setup' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  const attempts = await generated(request, 'leaves fall');
  // The main model, then Gemini's standby model. Nothing else is called.
  expect(attempts.map((c) => c.body!.model)).toEqual(['gemini-3.1-flash-lite', 'gemini-3.5-flash-lite']);
  await request.post('/api/admin/session', { data: { passcode: 'e2e-admin-passcode' } });
  const status = await (await request.get('/api/status')).json();
  // The standby failed too, so the grown-up is told the last model that was not available.
  expect(status.ai.problem.message).toMatch(/"gemini-3\.[158]-flash(-lite)?" is not available/);
});

test('rate limiting backs off, then asks the child to wait', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await ask(page, 'Why is fire hot fake-429');
  await expect(page.getByTestId('caption')).toContainText('Wait a minute', { timeout: 30_000 });
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  expect(await generated(request, 'fire hot')).toHaveLength(3);
  // While paused, further questions never reach the service.
  await page.getByRole('button', { name: 'New lesson' }).click();
  await ask(page, 'Why is ice cold');
  await expect(page.getByTestId('caption')).toContainText('Wait a minute');
  expect(await generated(request, 'ice cold')).toHaveLength(0);
  await admin(request, 'resume');
});

test('the parent area checks the connection, shows the terms warning and that Claude is off', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c3' }]);
  await page.goto('/parent?tab=usage');
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  await page.getByLabel('Administrator passcode').fill('e2e-admin-passcode');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByTestId('usage-stats')).toContainText('AI service calls since the daily reset');
  await page.getByRole('tab', { name: 'Setup and status' }).click();
  await expect(page.getByTestId('gemini-terms')).toContainText('under 18');
  await expect(page.getByTestId('system-status')).toContainText('model gemini-3.1-flash-lite');
  await expect(page.getByTestId('system-status')).toContainText('Switched off. No Claude calls are made.');
  const before = (await generated(request)).length;
  await page.getByRole('button', { name: 'Check AI connection' }).click();
  await expect(page.getByTestId('ai-check')).toHaveText('The key works and gemini-3.1-flash-lite is available to it.');
  expect((await generated(request)).length, 'checking must not generate anything').toBe(before);
});

test('keys never reach the browser', async ({ page, request }) => {
  const seen: string[] = [];
  page.on('response', async (response) => {
    if (!response.url().startsWith(GEMINI_URL)) return;
    seen.push(JSON.stringify(response.headers()), await response.text().catch(() => ''));
  });
  await permitted(page, [{ grade: 'c3' }]);
  for (const route of ['/', '/dashboard', '/curriculum', '/parent', '/onboarding', '/privacy', '/progress']) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    seen.push(await page.content());
  }
  await open(page, 'Why do stars twinkle');
  await expect(page.locator('[data-element="stars"]')).toBeVisible();
  await request.post('/api/admin/session', { data: { passcode: 'e2e-admin-passcode' } });
  for (const api of ['/api/status', '/api/admin/usage']) seen.push(await (await request.get(api)).text());
  seen.push(await page.evaluate(() => JSON.stringify(localStorage)));
  expect(seen.join('').length).toBeGreaterThan(100_000);
  for (const secret of Object.values(CANARY)) expect(seen.join(''), secret).not.toContain(secret);

  // The built browser files, from a build made with the stand-in keys in its environment.
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const built = files('.next-e2e/static');
  expect(built.length).toBeGreaterThan(10);
  for (const file of built) {
    const content = readFileSync(file, 'utf8');
    for (const secret of [...Object.values(CANARY), 'GEMINI_API_KEY=', 'x-goog-api-key']) expect(content.includes(secret), `${secret} in ${file}`).toBe(false);
  }
  // The key goes to Google only, in a header.
  const sent = await generated(request);
  expect(sent.every((c) => c.headers['x-goog-api-key'] === CANARY.gemini && !JSON.stringify(c.body).includes('canary'))).toBe(true);
});

test('when the daily quota runs out, calls stop, lessons continue and Claude stays silent', async ({ page, request }) => {
  await permitted(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await ask(page, 'Why does bread rise fake-quota');
  await expect(page.getByTestId('caption')).toContainText('free usage limit has been reached');
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0);
  expect(await generated(request, 'bread rise')).toHaveLength(1);
  const total = (await generated(request)).length;
  await page.getByRole('button', { name: 'New lesson' }).click();
  await ask(page, 'Why do boats float');
  await expect(page.getByTestId('caption')).toContainText('free usage limit has been reached');
  await page.getByRole('button', { name: 'New lesson' }).click();
  await ask(page, 'What is 6 + 7?');
  await expect(page.locator('[data-element="doubt-set"]')).toBeVisible();
  await expect(room(page)).not.toHaveAttribute('data-phase', 'error');
  expect((await generated(request)).length).toBe(total);
  expect(await claudeCalls(request)).toEqual([]);
  const status = await (await request.get('/api/status')).json();
  expect(status.ai.paused.reason).toBe('quota');
  expect(status.backup).toMatchObject({ enabled: false, ready: false });
  await admin(request, 'resume');
});
