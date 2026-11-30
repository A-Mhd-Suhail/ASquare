import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { ask, boardElements, fastForward, open, sections, until, withLearners } from '../e2e/helpers';

test.describe.configure({ mode: 'serial' });
const switchedOn = /^(1|true|yes)$/i.test(process.env.GEMINI_CHILD_APP_APPROVED?.trim() ?? '');
const approved = (list: string) => (process.env[list] ?? '').toLowerCase().split(/[\s,]+/).includes('gemini');
// Google's terms bar services for under-18s, so nothing is sent without recorded permission and approvals.
test.skip(
  !process.env.GEMINI_API_KEY?.trim() || !switchedOn || (process.env.GEMINI_CHILD_USE_PERMISSION?.trim().length ?? 0) < 12 || !approved('PRIVACY_APPROVED_PROVIDERS') || !approved('PAID_APPROVED_PROVIDERS'),
  'Gemini is off: it needs a key, written permission from Google for use with children, and both approvals.',
);

const transcript: string[] = ['# Live Gemini run', `Model: ${process.env.GEMINI_TEACHING_MODEL || process.env.GEMINI_MODEL || 'gemini-3.8-flash'}`, 'Read every answer yourself: these checks do not judge whether the teaching is correct.', ''];

async function record(page: Page, title: string) {
  const data = await page.evaluate(() => ({
    sections: [...document.querySelectorAll('[data-section]')].map((s) => ({ heading: s.querySelector('h2')?.textContent, pictures: [...s.querySelectorAll('[data-element]')].map((e) => e.getAttribute('data-kind')) })),
    said: (window as unknown as { __speech: { text: string; event: string }[] }).__speech.filter((e) => e.event === 'speak').map((e) => e.text),
    timings: (JSON.parse(localStorage.getItem('avt:v1:metrics') ?? '[]') as { name: string; ms: number; source?: string }[]).filter((m) => m.source === 'ai'),
  }));
  transcript.push(`## ${title}`, '', ...data.sections.map((s) => `- ${s.heading}: ${s.pictures.join(', ') || 'no pictures'}`), '', 'Said:', ...data.said.map((s) => `> ${s}`), '', `Timings (ms): ${data.timings.map((m) => `${m.name} ${Math.round(m.ms)}`).join(', ')}`, '');
}

/** Stops with the teacher's own message when the service refuses, instead of timing out. */
async function expectNoError(page: Page) {
  if ((await page.getByTestId('classroom').getAttribute('data-phase')) === 'error') {
    throw new Error(`The teacher reported: ${await page.getByTestId('caption').innerText()} (see the server log above for the reason)`);
  }
}
async function firstPicture(page: Page, section: string) {
  await expect.poll(async () => { await expectNoError(page); return page.locator(`[data-section="${section}"] [data-element]`).count(); }, { timeout: 90_000 }).toBeGreaterThan(0);
}

test.afterAll(async ({ request }) => {
  await request.post('/api/admin/session', { data: { passcode: 'live-check-passcode' } });
  const usage = await (await request.get('/api/admin/usage')).json().catch(() => null);
  if (usage?.provider) transcript.push('## Usage', '', `Calls ${usage.provider.calls}, input tokens ${usage.provider.inputTokens}, output tokens ${usage.provider.outputTokens}, rate limited ${usage.provider.rateLimited}, quota refusals ${usage.provider.quotaExhausted}.`);
  mkdirSync('test-results', { recursive: true });
  writeFileSync('test-results/live-transcript.md', transcript.join('\n'));
  console.log('Answers written to test-results/live-transcript.md');
});

test('1. the key and model work, and Claude is off', async ({ request }) => {
  await request.post('/api/admin/session', { data: { passcode: 'live-check-passcode' } });
  const check = await (await request.post('/api/admin/ai', { data: { action: 'check' } })).json();
  expect(check.ok, check.message).toBe(true);
  const status = await (await request.get('/api/status')).json();
  expect(status.ai).toMatchObject({ provider: 'gemini' });
  expect(status.backup).toMatchObject({ enabled: false, ready: false });
});

test('2. teaches a complete lesson on the board', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await open(page, 'Teach me why plants need water');
  await firstPicture(page, 's1');
  await expect(page.getByTestId('source')).toHaveText('AI teacher');
  // The whole answer has arrived once the lesson can be skipped to its end.
  await expect.poll(async () => { await expectNoError(page); await fastForward(page).catch(() => undefined); return page.getByTestId('classroom').getAttribute('data-phase'); }, { timeout: 150_000 }).toBe('finished');
  await record(page, 'Lesson: why plants need water (Class 3)');
  expect((await boardElements(page)).length).toBeGreaterThanOrEqual(2);
});

test('3. answers a doubt and a nested doubt, then resumes the lesson', async ({ page }) => {
  await withLearners(page, [{ grade: 'c4' }]);
  await open(page, 'Teach me how rain is formed');
  await firstPicture(page, 's1');
  await ask(page, 'Wait! Why does water go up into the sky?');
  await firstPicture(page, 's2');
  const cursor = await page.locator('[data-section="s1"]').getAttribute('data-cursor');
  await ask(page, 'What is vapour?');
  await firstPicture(page, 's3');
  await expect(page.locator('[data-section="s1"]')).toHaveAttribute('data-cursor', cursor!);
  await until(page, 'Now, back to your earlier question.', 120_000);
  await until(page, 'Now, let us go back to our lesson.', 120_000);
  await fastForward(page);
  await expect(sections(page)).toHaveCount(3);
  const elements = await boardElements(page);
  expect(new Set(elements).size).toBe(elements.length);
  await record(page, 'Interrupted lesson: rain (Class 4)');
});

test('4. solves a word problem step by step with the right answer', async ({ page }) => {
  await withLearners(page, [{ grade: 'c2' }]);
  await open(page, 'Ravi has 12 mangoes and gives 5 to Meena. How many mangoes are left with Ravi?');
  await firstPicture(page, 's1');
  await fastForward(page);
  await record(page, 'Word problem (Class 2)');
  const everything = await page.evaluate(() => document.querySelector('[data-testid="classroom"]')!.textContent + (window as unknown as { __speech: { text: string }[] }).__speech.map((e) => e.text).join(' '));
  expect(everything).toMatch(/\b(7|seven)\b/i);
});
