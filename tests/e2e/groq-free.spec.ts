/**
 * The owner's own path after the setup questions are answered: free-tier-only
 * mode, permission given in the Parent area, then typed and spoken doubts. Groq
 * is a LOCAL IMITATION here: this shows the app works, not that Groq does.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, expect, test, type APIRequestContext } from '@playwright/test';
import { FAKE_FREE_URL, FAMILY_CODE, FREE_URL } from '../../playwright.config';
import { enterFamilyCode, ask, finish, giveConsent, room, sections, speechDoubles, withLearners } from './helpers';
import { childSpeaksWav } from './wav';

interface Logged { method: string; path: string; body: { model?: string; language?: string; service_tier?: string } | null }
const sent = async (request: APIRequestContext) => ((await (await request.get(`${FAKE_FREE_URL}/__log`)).json()) as Logged[]).filter((r) => r.method === 'POST' && !r.path.startsWith('/__'));

// One imitation server whose request log is part of what is tested, so these run in order.
test.describe.configure({ mode: 'serial' });

test('a parent gives permission, and a child asks typed and spoken doubts one after another', async ({ request }) => {
  test.setTimeout(150_000);
  await request.get(`${FAKE_FREE_URL}/__reset`);
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'free-question.wav');
  writeFileSync(wav, childSpeaksWav(1.5, 2));
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`] });
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: FREE_URL });
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await withLearners(page, [{ grade: 'c3', nickname: 'Meena' }], { speech: false });
    await page.addInitScript(speechDoubles);

    // The clicks the owner is told to make.
    await page.goto('/');
    await page.getByRole('link', { name: 'Parent area' }).first().click();
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await expect(page.getByRole('button', { name: 'Lock and leave' })).toBeVisible();
    await page.goto('/admin?tab=setup');
    await expect(page.getByTestId('groq-steps')).toContainText('The AI teacher is switched on');
    await expect(page.getByTestId('groq-steps')).toContainText('Free plan only: Done');
    await page.getByLabel('Family access code').fill(FAMILY_CODE);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await page.goto('/parent?tab=privacy');
    const panel = page.getByRole('region', { name: 'Permission for Meena' });
    await panel.getByLabel(/AI teacher: Groq/).check();
    await panel.getByLabel(/Voice questions: Groq/).check();
    await panel.getByLabel(/I am 18 or older/).check();
    await enterFamilyCode(panel, FAMILY_CODE);
    await panel.getByRole('button', { name: 'Give permission' }).click();
    await expect(panel).toContainText('Permission given');
    expect(await sent(request)).toEqual([]);

    await page.goto('/classroom?q=Teach%20me%20addition');
    await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 40_000 });
    await page.getByTestId('raise-hand').click();
    await ask(page, 'Why does ice melt?');
    await expect(sections(page)).toHaveCount(2);
    await expect(page.getByTestId('caption')).toContainText('Fake Groq for', { timeout: 30_000 });
    await expect(page.locator('[data-section="s2"] [data-element]').first()).toBeVisible();
    await expect(page.getByTestId('source')).toHaveText('AI teacher');
    // A second doubt at once, then a third by voice, before the first answer has finished.
    await ask(page, 'Why is the sea salty?');
    await expect(sections(page)).toHaveCount(3);
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching', { timeout: 30_000 });
    await page.getByTestId('mic').click();
    await expect(sections(page)).toHaveCount(4, { timeout: 40_000 });
    // Everything unwinds back to the first lesson, which runs to its end.
    await finish(page, 120_000);
    await expect(page.getByTestId('sound-problem')).toHaveCount(0);

    const requests = await sent(request);
    expect(requests.map((r) => r.path)).toEqual(['/chat/completions', '/chat/completions', '/audio/transcriptions', '/chat/completions']);
    for (const r of requests) {
      if (r.path === '/chat/completions') expect([r.body?.model, r.body?.service_tier]).toEqual(['openai/gpt-oss-120b', 'on_demand']);
      else expect([r.body?.model, r.body?.language]).toEqual(['whisper-large-v3-turbo', 'en']);
    }
    expect(errors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test('a doubt asked before permission can be sent again once it is given, without typing it again', async ({ page, request }) => {
  await request.get(`${FAKE_FREE_URL}/__reset`);
  const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Ravi' }]);
  expect((await page.request.post(`${FREE_URL}/api/access`, { data: { code: FAMILY_CODE } })).status()).toBe(200);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 40_000 });
  await ask(page, 'Why does ice melt?');
  await expect(page.getByTestId('caption')).toContainText('give permission');
  await expect(page.getByRole('link', { name: 'Click here to give permission' })).toBeVisible();
  expect(await sent(request)).toEqual([]);

  await giveConsent(page.request, FREE_URL, learner.id, ['teaching'], FAMILY_CODE);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('caption')).toContainText('Fake Groq for', { timeout: 30_000 });
  await expect(sections(page)).toHaveCount(2);
  expect(await sent(request)).toHaveLength(1);
});

test('the permission screen shows what is saved: ticks stay after saving, reloading and a failed save', async ({ page, request }) => {
  await request.get(`${FAKE_FREE_URL}/__reset`);
  await withLearners(page, [{ grade: 'c3', nickname: 'Divya' }]);
  await page.goto('/parent?tab=privacy');
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  const panel = page.getByRole('region', { name: 'Permission for Divya' });
  const box = (name: RegExp) => panel.getByRole('checkbox', { name });
  const state = (purpose: string) => panel.getByTestId(`state-${purpose}`);
  await expect(panel.getByTestId('permission-overall')).toHaveAttribute('data-state', 'none');

  await box(/AI teacher: Groq/).check();
  // A tick alone is never shown as granted.
  await expect(state('teaching')).toHaveAttribute('data-state', 'pending');
  await box(/AI tests: Groq/).check();
  await panel.getByLabel(/I am 18 or older/).check();
  await enterFamilyCode(panel, FAMILY_CODE);
  await panel.getByRole('button', { name: 'Give permission' }).click();
  await expect(panel).toContainText('Permission saved.');
  for (const purpose of ['teaching', 'tests']) await expect(state(purpose)).toHaveText('Granted');
  await expect(box(/AI teacher: Groq/)).toBeChecked();
  await expect(box(/AI tests: Groq/)).toBeChecked();
  await expect(state('materials')).toHaveAttribute('data-state', 'not-granted');
  await expect(box(/Uploaded books: Groq/)).not.toBeChecked();

  await page.reload();
  await expect(state('teaching')).toHaveAttribute('data-state', 'granted');
  await expect(box(/AI teacher: Groq/)).toBeChecked();
  await expect(box(/Uploaded books: Groq/)).not.toBeChecked();
  await expect(panel.getByTestId('permission-overall')).toHaveAttribute('data-state', 'some');
  await page.getByRole('tab', { name: 'My child' }).click();
  await expect(page.getByTestId('child-permission').getByTestId('permission-overall')).toHaveText('Partly granted');
  await page.getByRole('tab', { name: 'Permission' }).click();

  // A save that fails shows an error, and no green tick.
  await box(/Uploaded books: Groq/).check();
  await panel.getByLabel(/I am 18 or older/).check();
  // The device was unlocked when permission was first given, so a failed save is made by refusing the request.
  await page.route('**/api/consent', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'The server could not save this.' }) }) : route.continue()));
  await panel.getByRole('button', { name: 'Give permission' }).click();
  await expect(panel.getByRole('alert')).toContainText('Not saved');
  await expect(state('materials')).toHaveAttribute('data-state', 'error');
  await page.reload();
  await expect(state('materials')).toHaveAttribute('data-state', 'not-granted');

  // And one that cannot be read shows an error rather than an old answer.
  await page.route('**/api/consent?*', (route) => route.abort());
  await page.reload();
  await expect(panel.getByRole('alert')).toContainText('could not be loaded');
  await expect(panel.getByTestId('state-all')).toHaveAttribute('data-state', 'error');
  await page.unroute('**/api/consent?*');
  await panel.getByRole('button', { name: 'Check again' }).click();
  await expect(state('teaching')).toHaveAttribute('data-state', 'granted');

  await panel.getByRole('button', { name: 'Withdraw permission' }).click();
  await expect(panel).toContainText('Permission withdrawn');
  await expect(state('teaching')).toHaveAttribute('data-state', 'not-granted');
  await expect(box(/AI teacher: Groq/)).not.toBeChecked();
  expect(await sent(request)).toEqual([]);
});
