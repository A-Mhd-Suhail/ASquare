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
let lastCheck: { question: string; choices: string[]; answerIndex: number } | null = null;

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
    if (e.step.check) { seen.check = true; lastCheck ??= e.step.check; }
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

let counter = 20;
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

test('Groq: fractions, then not understood, then another method (after the picture and prompt changes)', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  await setup(page, ref!, 'c4');
  await step(page, 'v2-groq-1-explain-fractions', lesson(page, 'Explain fractions'));
  await pause(page);
  await step(page, 'v2-groq-2-i-dont-understand', doubt(page, "I don't understand"));
  await pause(page);
  await step(page, 'v2-groq-3-another-method', doubt(page, 'Show me another method'));
});

test('Groq: a wrong answer is taught as a misunderstanding', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  await setup(page, ref!, 'c2');
  await pause(page);
  lastCheck = null;
  await step(page, 'v2-wrong-1-lesson', lesson(page, 'What is a noun?'), 2000);
  appendFileSync(LOG, `${JSON.stringify({ note: 'first check question', check: lastCheck })}\n`);
  const room = page.getByTestId('classroom');
  for (let i = 0; i < 120 && (await room.getAttribute('data-phase')) !== 'checking'; i++) await page.waitForTimeout(1000);
  if (!lastCheck || (await room.getAttribute('data-phase')) !== 'checking') { appendFileSync(LOG, `${JSON.stringify({ note: 'no check question was reached' })}\n`); return; }
  const { choices, answerIndex } = lastCheck as { choices: string[]; answerIndex: number };
  const wrong = choices[(answerIndex + 1) % choices.length];
  await pause(page);
  await step(page, 'v2-wrong-2-after-wrong-answer', async () => { await page.getByTestId('check').getByRole('button', { name: wrong, exact: true }).click(); }, 8000);
});

test('Groq: the early years', async ({ page }) => {
  const ref = refFor('groq');
  test.skip(!ref, 'no student uses Groq');
  for (const [grade, question] of [['prek', 'What are the colours?'], ['ukg', 'Teach me to count to ten']]) {
    await pause(page);
    await setup(page, ref!, grade);
    await step(page, `v2-groq-early-${grade}`, lesson(page, question), 6000);
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  }
});

test('Gemini: one real lesson through the standby model, which may be charged to the Google project', async ({ page }) => {
  const ref = refFor('gemini');
  test.skip(!ref, 'no student uses Gemini');
  await setup(page, ref!, 'c4');
  await pause(page);
  await step(page, 'v2-gemini-1-explain-fractions', lesson(page, 'Explain fractions'), 9000);
});
