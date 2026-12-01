/**
 * Voice, many children at once, and privacy, run against the production build.
 * The AI and speech services are a LOCAL IMITATION: real browser, real
 * microphone pipeline on a generated sound file, real server, no real provider.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { AT_ONCE, FAKE_PROVIDERS_URL, PROVIDERS_URL, UNAPPROVED_URL } from '../../playwright.config';
import { ask, fastForward, giveConsent, open, room, sections, withLearners } from './helpers';
import { childSpeaksWav } from './wav';

test.describe.configure({ mode: 'serial' });

interface Logged { path: string; prompt?: string; language?: string; text?: string; audio?: { format: string; channels: number; rate: number; bits: number; dataBytes: number; quietLeadMs: number } | null }
const fake = async (request: APIRequestContext) => (await (await request.get(`${FAKE_PROVIDERS_URL}/__log`)).json()) as { requests: Logged[]; most: Record<'chat' | 'stt' | 'tts', number> };
const usage = async (request: APIRequestContext) => {
  await request.post('/api/admin/session', { data: { passcode: 'e2e-admin-passcode' } });
  return (await request.get('/api/admin/usage')).json();
};
test.beforeEach(async ({ request }) => { await request.get(`${FAKE_PROVIDERS_URL}/__reset`); });

test('with keys present but approvals missing, nothing is sent to any provider', async ({ page, request }) => {
  const status = await (await request.get(`${UNAPPROVED_URL}/api/status`)).json();
  expect(status.ai).toMatchObject({ requested: 'gemini', configured: false });
  expect(status.voice).toMatchObject({ serverStt: false, serverTts: false, browserCloud: false });
  expect(status.backup.ready).toBe(false);

  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto(`${UNAPPROVED_URL}/classroom`);
  await ask(page, 'Why does ice melt?');
  await expect(page.getByTestId('caption')).toContainText('switched off until a grown-up approves it');
  // The microphone cannot use a browser maker's service either.
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-message')).toContainText('not switched on');
  await page.getByRole('button', { name: 'New lesson' }).click();
  await ask(page, 'Teach me shapes');
  await expect(page.locator('[data-kind="shape"]').first()).toBeVisible();

  for (const [url, data] of [['/api/tts', { data: { text: 'hello', studentRef: 'student-00000001', sessionRef: 'session-00000001' } }], ['/api/stt', { multipart: { a: 'b' } }]] as const) {
    expect((await request.post(`${UNAPPROVED_URL}${url}`, data)).status()).toBe(503);
  }
  await request.post(`${UNAPPROVED_URL}/api/admin/session`, { data: { passcode: 'e2e-admin-passcode' } });
  await request.post(`${UNAPPROVED_URL}/api/admin/ai`, { data: { action: 'check' } });
  expect((await fake(request)).requests).toEqual([]);
});

test('the setup screen says why each service is off', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto(`${UNAPPROVED_URL}/parent?tab=setup`);
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  await expect(page.getByTestId('gemini-terms')).toContainText('under 18');
  const panel = page.getByTestId('system-status');
  await expect(panel).toContainText('GEMINI_CHILD_USE_PERMISSION');
  await expect(panel).toContainText('PRIVACY_APPROVED_PROVIDERS');
  await expect(panel).toContainText('PAID_APPROVED_PROVIDERS');
});

test('voice in and out, in Tamil: record, transcribe, answer on the same board, speak, resume', async () => {
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'tamil-question.wav');
  writeFileSync(wav, childSpeaksWav(1.5, 2));
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: PROVIDERS_URL });
    const page = await context.newPage();
    const [learner] = await withLearners(page, [{ grade: 'c2', language: 'ta' }], { speech: false });
    await giveConsent(context.request, PROVIDERS_URL, learner.id);
    await page.addInitScript(() => localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'server', listen: 'server' })));
    await page.goto('/classroom?q=Teach%20me%20addition');
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
    await expect.poll(async () => (await fake(context.request)).requests.filter((r) => r.path === '/text-to-speech').length).toBeGreaterThan(0);

    await page.getByTestId('mic').click();
    // The lesson stops the moment the child taps, before anything is sent.
    await expect(room(page)).toHaveAttribute('data-phase', 'paused');
    await expect(sections(page)).toHaveCount(2, { timeout: 30_000 });
    await expect(page.locator('[data-section="s2"]')).toContainText('பனி ஏன் உருகுகிறது?');
    await expect(page.locator('[data-section="s2"] [data-element="stars"]')).toBeVisible({ timeout: 30_000 });
    // After the answer the teacher goes back to the lesson.
    await expect.poll(async () => (await fake(context.request)).requests.map((r) => r.text ?? '').join(' '), { timeout: 60_000 }).toContain('பாடத்துக்குத் திரும்புவோம்');

    const { requests } = await fake(context.request);
    const recording = requests.find((r) => r.path === '/speech-to-text')!;
    expect(recording.language).toBe('ta-IN');
    expect(recording.audio).toMatchObject({ format: 'WAVE', channels: 1, rate: 16_000, bits: 16 });
    expect(recording.audio!.dataBytes).toBeGreaterThan(16_000);
    expect(requests.find((r) => r.path === '/v1/chat/completions')!.prompt).toContain('Reply only in Tamil');
    // The server voice really played: no fallback to captions.
    await expect(page.getByTestId('sound-problem')).toHaveCount(0);
    const metrics = await page.evaluate(() => JSON.parse(localStorage.getItem('avt:v1:metrics') ?? '[]') as { name: string; ms: number }[]);
    const pause = metrics.filter((m) => m.name === 'interrupt_pause').map((m) => m.ms);
    expect(Math.max(...pause)).toBeLessThan(100);
    console.log(`simulated provider: pause ${pause.join(', ')} ms; end of speech to text ${metrics.filter((m) => m.name === 'speech_recognition').map((m) => Math.round(m.ms)).join(', ')} ms`);
  } finally {
    await browser.close();
  }
});

test('speaking over the teacher: the recording sent includes the sound from before it was noticed', async () => {
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'interrupting.wav');
  // Quiet while the lesson starts, then two seconds of voice-like sound.
  writeFileSync(wav, childSpeaksWav(7, 2));
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: PROVIDERS_URL });
    const page = await context.newPage();
    const [learner] = await withLearners(page, [{ grade: 'c2' }]);
    await giveConsent(context.request, PROVIDERS_URL, learner.id);
    await page.addInitScript(() => localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'browser', listen: 'server' })));
    await page.goto('/classroom?q=Teach%20me%20addition');
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
    await page.getByLabel('Stop when I speak').check();
    await expect(page.locator('html[data-hands-free="on"]')).toBeAttached();
    await expect(sections(page)).toHaveCount(2, { timeout: 40_000 });
    const recording = (await fake(context.request)).requests.find((r) => r.path === '/speech-to-text')!;
    expect(recording.audio).toMatchObject({ format: 'WAVE', channels: 1, rate: 16_000, bits: 16 });
    // Without the kept sound the recording would begin in the middle of the voice.
    console.log(`simulated provider: ${recording.audio!.quietLeadMs} ms of quiet before the voice in the recording`);
    expect(recording.audio!.quietLeadMs).toBeGreaterThan(100);
    expect(recording.audio!.quietLeadMs).toBeLessThan(900);
  } finally {
    await browser.close();
  }
});

/** One child: a lesson, a doubt, a doubt inside that doubt, then back to the lesson. */
async function child(browser: Browser, number: number): Promise<Page> {
  const context = await browser.newContext({ baseURL: PROVIDERS_URL });
  const page = await context.newPage();
  await withLearners(page, [{ grade: 'c3', nickname: `Learner ${number}` }]);
  await open(page, 'Teach me shapes');
  await ask(page, `Why is marker-${number}-first interesting?`);
  await expect(page.locator('[data-section="s2"] [data-element="heading"]')).toBeVisible({ timeout: 60_000 });
  await ask(page, `Why is marker-${number}-second interesting?`);
  await expect(page.locator('[data-section="s3"] [data-element="heading"]')).toBeVisible({ timeout: 60_000 });
  await fastForward(page);
  return page;
}

test('ten children at once, each interrupting twice, stay separate and within the limits', async ({ browser, request }) => {
  test.setTimeout(240_000);
  const before = await usage(request);
  const started = Date.now();
  const pages = await Promise.all(Array.from({ length: 10 }, (_, i) => child(browser, i)));
  for (const [i, page] of pages.entries()) {
    await expect(sections(page)).toHaveCount(3);
    const text = await page.getByTestId('board').innerText();
    expect([...new Set(text.match(/marker-\d+/g))]).toEqual([`marker-${i}`]);
    await expect(page.getByTestId('error')).toHaveCount(0);
  }
  const { requests, most } = await fake(request);
  expect(requests.filter((r) => r.path === '/v1/chat/completions')).toHaveLength(20);
  expect(most.chat).toBeLessThanOrEqual(AT_ONCE.chat);
  const after = await usage(request);
  expect(after.usage.aiRequests - before.usage.aiRequests).toBe(20);
  expect(after.usage.errors - before.usage.errors).toBe(0);
  console.log(`simulated provider: ten sessions finished in ${Math.round((Date.now() - started) / 1000)} s with at most ${most.chat} AI calls at once`);
  await Promise.all(pages.map((p) => p.context().close()));
});

test('ten recordings and thirty sentences at once are queued, not dropped', async ({ request }) => {
  const clip = childSpeaksWav(0, 1);
  for (let i = 0; i < 10; i++) await giveConsent(request, PROVIDERS_URL, `student-${String(i).padStart(8, '0')}`);
  const recordings = Array.from({ length: 10 }, (_, i) => request.post('/api/stt', {
    multipart: { audio: { name: 'q.wav', mimeType: 'audio/wav', buffer: clip }, studentRef: `student-${String(i).padStart(8, '0')}`, sessionRef: 'session-00000001', seconds: '1', language: 'en' },
  }));
  const sentences = Array.from({ length: 30 }, (_, i) => request.post('/api/tts', {
    data: { text: `Concurrent sentence number ${i % 15}.`, studentRef: `student-${String(i % 10).padStart(8, '0')}`, sessionRef: 'session-00000001' },
  }));
  const replies = await Promise.all([...recordings, ...sentences]);
  expect(replies.map((r) => r.status()).filter((s) => s !== 200)).toEqual([]);
  const { requests, most } = await fake(request);
  expect(most.stt).toBeLessThanOrEqual(AT_ONCE.stt);
  expect(most.tts).toBeLessThanOrEqual(AT_ONCE.tts);
  expect(requests.filter((r) => r.path === '/speech-to-text')).toHaveLength(10);
  // Fifteen different sentences; repeats are mostly served from memory.
  expect(requests.filter((r) => r.path === '/text-to-speech').length).toBeLessThan(30);
});
