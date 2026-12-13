/**
 * Gemini for all three tasks, with a parent's permission, against a LOCAL
 * IMITATION of Google's API: real browser, real microphone pipeline on a
 * generated sound file, real server and adapters. Nothing reaches Google, so
 * this says nothing about the real service.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { FAKE_GEMINI_VOICE_URL, FAMILY_CODE, GEMINI_VOICE_URL } from '../../playwright.config';
import { enterFamilyCode, ask, room, sections, withLearners } from './helpers';
import { childSpeaksWav } from './wav';

test.describe.configure({ mode: 'serial' });

interface Logged { method: string; path: string; body: { model?: string; store?: boolean; response_format?: { type: string } } | null }
const sent = async (request: APIRequestContext) => ((await (await request.get(`${FAKE_GEMINI_VOICE_URL}/__log`)).json()) as Logged[]).filter((r) => r.method === 'POST');
const models = async (request: APIRequestContext) => (await sent(request)).map((r) => r.body?.model);

async function parentArea(page: Page, tab: string) {
  if (tab === 'setup') { await page.goto('/admin?tab=setup'); return; }
  await page.goto(`/parent?tab=${tab}`);
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
}

test('nothing reaches Gemini until a parent unlocks it and gives permission, and nothing after withdrawal', async ({ request }) => {
  await request.get(`${FAKE_GEMINI_VOICE_URL}/__reset`);
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'gemini-question.wav');
  writeFileSync(wav, childSpeaksWav(1.5, 2));
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: GEMINI_VOICE_URL });
    const page = await context.newPage();
    await withLearners(page, [{ grade: 'c3', nickname: 'Meena' }], { speech: false });
    await page.addInitScript(() => localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'server', listen: 'server' })));

    // The family code unlocks the paid service on this device.
    await parentArea(page, 'setup');
    await expect(page.getByTestId('gemini-approval')).toContainText('Recorded as permitted');
    await page.getByLabel('Family access code').fill(FAMILY_CODE);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('The AI teacher is unlocked on this device.')).toBeVisible();

    // Unlocked, but no permission for this child yet.
    await page.goto('/classroom');
    await ask(page, 'Why does the moon change shape?');
    await expect(page.getByTestId('caption')).toContainText('give permission');
    await expect(page.getByRole('link', { name: 'Click here to give permission' })).toBeVisible();
    await page.getByTestId('mic').click();
    await page.getByTestId('mic').click();
    await expect(page.getByTestId('mic-message')).toBeVisible({ timeout: 20_000 });
    expect(await sent(request)).toEqual([]);

    // The parent reads the notice and agrees.
    await page.getByRole('link', { name: 'Click here to give permission' }).click();
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    const panel = page.getByRole('region', { name: 'Permission for Meena' });
    await expect(panel).toContainText('AI teacher: Google Gemini');
    await expect(panel).toContainText('A recording of the child’s voice');
    for (const box of await panel.getByRole('group').getByRole('checkbox').all()) await box.check();
    await panel.getByLabel(/I am 18 or older/).check();
    await enterFamilyCode(panel, FAMILY_CODE);
    await panel.getByRole('button', { name: 'Give permission' }).click();
    await expect(panel).toContainText('Permission given');

    await page.goto('/classroom?q=Why%20does%20the%20moon%20change%20shape%3F');
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching', { timeout: 30_000 });
    await expect.poll(() => models(request)).toContain('gemini-3.8-flash-lite-tts');
    await page.getByTestId('mic').click();
    await expect(room(page)).toHaveAttribute('data-phase', 'paused');
    await expect(sections(page)).toHaveCount(2, { timeout: 40_000 });
    await expect(page.locator('[data-section="s2"]')).toContainText('why does ice melt');
    expect(new Set(await models(request))).toEqual(new Set(['gemini-3.1-flash-lite', 'gemini-3.5-transcribe', 'gemini-3.8-flash-lite-tts']));
    expect((await sent(request)).every((r) => r.body?.store === false)).toBe(true);
    await expect(page.getByTestId('sound-problem')).toHaveCount(0);

    await page.getByRole('button', { name: 'Report this answer' }).click();
    await expect(page.getByTestId('ai-notice')).toContainText('Reported to the Nebula team.');

    // The parent sees the report and takes permission back.
    await page.goto('/parent?tab=privacy');
    await expect(page.getByTestId('reports')).toContainText('Meena');
    await panel.getByRole('button', { name: 'Withdraw permission' }).click();
    await expect(panel).toContainText('No permission given');
    const before = (await sent(request)).length;
    await page.goto('/classroom');
    await ask(page, 'Why do stars twinkle?');
    await expect(page.getByTestId('caption')).toContainText('give permission');
    expect(await sent(request)).toHaveLength(before);
  } finally {
    await browser.close();
  }
});

test('an unrelated question gets the fixed reply and goes nowhere', async ({ page, request }) => {
  const before = (await sent(request)).length;
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  await ask(page, 'Who is your favourite film actor?');
  await expect(page.getByTestId('caption')).toContainText("That's not related to our subject. Let's continue our lesson!");
  expect(await sent(request)).toHaveLength(before);
});
