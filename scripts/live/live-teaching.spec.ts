/**
 * LIVE teaching check against the real configured AI. Never part of the normal test suite.
 * Run: AVT_LIVE_TEACHING=1 npx playwright test -c scripts/playwright.live-teaching.config.ts
 * Questions are made up; the only thing used from a real student is the saved permission, which
 * decides which AI answers. Each request is spaced out for the free plan's tokens-per-minute limit.
 */
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { speechDoubles } from '../../tests/e2e/helpers';

if (process.env.AVT_LIVE_TEACHING !== '1') throw new Error('BLOCKED: set AVT_LIVE_TEACHING=1 to use the real AI.');
const LOG = process.env.LIVE_LOG ?? 'test-results/live-teaching.jsonl';
const records = JSON.parse(readFileSync('.data/consent.json', 'utf8')).records as Record<string, { purposes: { teaching?: string } }>;
const refFor = (vendor: string) => Object.entries(records).find(([, r]) => r.purposes.teaching === vendor)?.[0];
const GAP = Number(process.env.LIVE_GAP_MS ?? 38_000);
writeFileSync(LOG, '');

interface Seen { label: string; model?: string; strategy?: unknown; steps: number; visuals: string[]; stage: string[]; check: boolean; errors: string[]; says: string[]; ms: number }

function summarise(label: string, text: string, ms: number): Seen {
  const seen: Seen = { label, steps: 0, visuals: [], stage: [], check: false, errors: [], says: [], ms };
  for (const line of text.split('\n').filter(Boolean)) {
    const e = JSON.parse(line);
    if (e.type === 'meta') { seen.model = e.model; seen.strategy = e.strategy; }
    if (e.type === 'error') seen.errors.push(`${e.code}: ${e.message}`);
    if (e.type !== 'step') continue;
    seen.steps++;
    seen.says.push(e.step.say);
    if (e.step.check) seen.check = true;
    for (const a of e.step.actions) {
      if (a.do === 'show') { seen.visuals.push(a.visual.kind); if (a.visual.kind === 'stage') seen.stage.push(...a.visual.objects.map((o: { type: string }) => o.type)); }
      if (a.do === 'stage') seen.stage.push(...a.objects.map((o: { type: string }) => o.type));
    }
  }
  return seen;
}

async function setup(page: Page, ref: string, grade: string) {
  await page.addInitScript(([id, g]) => {
    localStorage.setItem('avt:v1:profiles', JSON.stringify([{ id, nickname: 'Live', grade: g, language: 'en', curriculum: 'cbse-ncert', subjects: ['literacy', 'english', 'maths', 'evs'], avatar: '🦚', voiceInput: false, camera: false, createdAt: '2026-01-01T00:00:00Z' }]));
    sessionStorage.setItem('avt:v1:student', id);
  }, [ref, grade]);
  await page.addInitScript(speechDoubles);
}

let counter = 0;
async function step(page: Page, label: string, act: () => Promise<void>, settle = 7000) {
  const started = Date.now();
  const reply = page.waitForResponse((r) => r.url().endsWith('/api/teach') && r.request().method() === 'POST', { timeout: 90_000 });
  await act();
  const response = await reply;
  const text = await response.text();
  const seen = summarise(label, text, Date.now() - started);
  appendFileSync(LOG, `${JSON.stringify(seen)}\n`);
  await page.waitForTimeout(settle);
  await page.locator('[data-testid="classroom"]').screenshot({ path: `docs/screenshots/live/${String(++counter).padStart(2, '0')}-${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png` }).catch(() => undefined);
  return seen;
}
const lesson = (page: Page, q: string) => async () => { await page.goto(`/classroom?q=${encodeURIComponent(q)}`); };
const doubt = (page: Page, text: string) => async () => { await page.getByTestId('raise-hand').click(); await page.getByLabel('Type your question').fill(text); await page.getByRole('button', { name: 'Ask', exact: true }).click(); };
const pause = (page: Page) => page.waitForTimeout(GAP);

test.describe.configure({ mode: 'serial' });

test('the follow-up sequence on Groq (a student whose parent chose Groq)', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  await setup(page, ref!, 'c4');
  await step(page, 'groq-1-explain-fractions', lesson(page, 'Explain fractions'));
  for (const [n, text] of [['2-i-dont-understand', "I don't understand"], ['3-i-still-dont-understand', "I still don't understand"], ['4-another-method', 'Show me another method'], ['5-real-life-example', 'Give me a real-life example'], ['6-more-deeply', 'Explain it more deeply']]) {
    await pause(page);
    await step(page, `groq-${n}`, doubt(page, text));
  }
});

test('a wrong answer to the check question on Groq', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  await setup(page, ref!, 'c2');
  await pause(page);
  const first = await step(page, 'groq-wrong-1-lesson', lesson(page, 'What is a noun?'), 2000);
  appendFileSync(LOG, `${JSON.stringify({ note: 'lesson has a check question', check: first.check })}\n`);
  const room = page.getByTestId('classroom');
  for (let i = 0; i < 90 && (await room.getAttribute('data-phase')) !== 'checking'; i++) await page.waitForTimeout(1000);
  if ((await room.getAttribute('data-phase')) !== 'checking') { appendFileSync(LOG, `${JSON.stringify({ note: 'the lesson never reached a check question' })}\n`); return; }
  await pause(page);
  const choices = page.getByTestId('check').getByRole('button');
  const answer = await page.evaluate(() => document.querySelector('[data-testid="check"]')?.textContent);
  appendFileSync(LOG, `${JSON.stringify({ note: 'check shown', text: answer })}\n`);
  // The right answer is not known here, so the last choice is tried first; a second try covers the other case.
  await step(page, 'groq-wrong-2-after-answer', async () => { await choices.last().click(); }, 9000).catch(() => undefined);
});

const GRID: [string, string, string][] = [
  ['c1', 'english', 'What is a noun?'], ['c1', 'maths', 'What is 5 + 3?'], ['c1', 'letters', 'Teach me the letter B'], ['c2', 'maths', 'What is multiplication?'],
  ['c3', 'science', 'Why does ice melt?'], ['c3', 'evs', 'What is a food chain?'], ['c4', 'science', 'How does a plant grow?'], ['c5', 'science', 'Why does the Moon change its shape?'],
];
test('different questions in different classes on Groq', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  for (const [grade, subject, question] of GRID) {
    await pause(page);
    await setup(page, ref!, grade);
    await step(page, `groq-grid-${grade}-${subject}`, lesson(page, question), 6000);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  }
});

test('Gemini (a student whose parent chose Gemini): a small sample, which may be charged to the Google project', async ({ page }) => {
  const ref = refFor('gemini');
  test.skip(!ref, 'no student uses Gemini');
  await setup(page, ref!, 'c4');
  await pause(page);
  await step(page, 'gemini-1-explain-fractions', lesson(page, 'Explain fractions'));
  await pause(page);
  await step(page, 'gemini-2-i-dont-understand', doubt(page, "I don't understand"));
  await pause(page);
  await step(page, 'gemini-3-another-method', doubt(page, 'Show me another method'));
});
