/**
 * The planned Groq setup against a LOCAL IMITATION of Groq's API: real browser,
 * real microphone pipeline on a generated sound file, real server and adapters.
 * Nothing reaches Groq, so this says nothing about the real service, its quality,
 * its speed or any language.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium, expect, test, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { CANARY, FAKE_GROQ_URL, FAMILY_CODE, GROQ_URL } from '../../playwright.config';
import { enterFamilyCode, ask, finish, frame, giveConsent, room, sections, spoken, speechDoubles, withLearners } from './helpers';
import { childSpeaksWav } from './wav';

test.describe.configure({ mode: 'serial' });

interface Logged { method: string; path: string; abandoned: boolean; body: { model?: string; language?: string; input?: string; messages?: { content: string }[] } | null }
const sent = async (request: APIRequestContext) => ((await (await request.get(`${FAKE_GROQ_URL}/__log`)).json()) as Logged[]).filter((r) => r.method === 'POST' && !r.path.startsWith('/__'));
const to = async (request: APIRequestContext, endpoint: string) => (await sent(request)).filter((r) => r.path === endpoint);
const plan = (request: APIRequestContext, data: { failure?: string; heard?: string; text?: string }) => request.post(`${FAKE_GROQ_URL}/__queue`, { data });
const PERMISSIONS = ['teaching', 'speech_to_text', 'text_to_speech'];

test.beforeEach(async ({ request }) => { await request.get(`${FAKE_GROQ_URL}/__reset`); });

/** A browser whose microphone hears a generated recording of someone speaking. */
async function speaking(): Promise<Browser> {
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'groq-question.wav');
  writeFileSync(wav, childSpeaksWav(1.5, 2));
  return chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
}

/** Unlocks the paid service on this device and gives the child's permission, as a parent would. */
async function allow(page: Page, studentRef: string) {
  expect((await page.request.post(`${GROQ_URL}/api/access`, { data: { code: FAMILY_CODE } })).status()).toBe(200);
  await giveConsent(page.request, GROQ_URL, studentRef, PERMISSIONS, FAMILY_CODE);
}

async function child(browser: Browser, language = 'en', settings: object = { narrator: 'server', listen: 'server' }) {
  const context = await browser.newContext({ permissions: ['microphone'], baseURL: GROQ_URL });
  const page = await context.newPage();
  const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Meena', language }], { speech: false });
  // Only to begin with: a grown-up's later choice must stay.
  await page.addInitScript((value) => { if (!localStorage.getItem('avt:v1:settings')) localStorage.setItem('avt:v1:settings', value); }, JSON.stringify(settings));
  await allow(page, learner.id);
  return { context, page, learner };
}

test('nothing reaches Groq until a parent unlocks it and agrees, and nothing after withdrawal', async ({ request }) => {
  const browser = await speaking();
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: GROQ_URL });
    const page = await context.newPage();
    await withLearners(page, [{ grade: 'c3', nickname: 'Meena' }], { speech: false });
    await page.addInitScript(() => localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'server', listen: 'server' })));

    await page.goto('/parent?tab=setup');
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await expect(page.getByTestId('groq-approval')).toContainText('review of use by children is recorded');
    await expect(page.getByTestId('gemini-terms')).toHaveCount(0);
    await page.getByLabel('Family access code').fill(FAMILY_CODE);
    await page.getByRole('button', { name: 'Unlock' }).click();
    await expect(page.getByText('The AI teacher is unlocked on this device.')).toBeVisible();

    await page.goto('/classroom');
    await ask(page, 'Why does the moon change shape?');
    await expect(page.getByTestId('caption')).toContainText('give permission');
    await page.getByTestId('mic').click();
    // The recording ends by itself after the child stops speaking.
    await expect(page.getByTestId('mic-message')).toContainText('permission', { timeout: 20_000 });
    // Asking again would be refused again, so no second try is offered.
    await expect(page.getByRole('button', { name: 'Send it again' })).toHaveCount(0);
    expect(await sent(request)).toEqual([]);

    await page.getByRole('link', { name: 'Click here to give permission' }).click();
    const panel = page.getByRole('region', { name: 'Permission for Meena' });
    await expect(panel).toContainText('AI teacher: Groq');
    await expect(panel).toContainText('Groq processes it in the United States');
    for (const box of await panel.getByRole('group').getByRole('checkbox').all()) await box.check();
    await panel.getByLabel(/I am 18 or older/).check();
    await enterFamilyCode(panel, FAMILY_CODE);
    await panel.getByRole('button', { name: 'Give permission' }).click();
    await expect(panel).toContainText('Permission given');

    // Teach, speak, interrupt by voice, answer on the same board.
    await page.goto('/classroom?q=Why%20does%20the%20moon%20change%20shape%3F');
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching', { timeout: 30_000 });
    await expect.poll(async () => (await to(request, '/audio/speech')).length).toBeGreaterThan(0);
    await page.getByTestId('mic').click();
    await expect(room(page)).toHaveAttribute('data-phase', 'paused');
    await expect(sections(page)).toHaveCount(2, { timeout: 40_000 });
    await expect(page.locator('[data-section="s2"]')).toContainText('Why does ice melt');
    expect(new Set((await sent(request)).map((r) => r.body?.model))).toEqual(new Set(['openai/gpt-oss-120b', 'whisper-large-v3-turbo', 'canopylabs/orpheus-v1-english']));
    expect((await to(request, '/audio/transcriptions'))[0].body?.language).toBe('en');
    expect((await sent(request)).some((r) => r.path === '/audio/translations')).toBe(false);
    await expect(page.getByTestId('sound-problem')).toHaveCount(0);

    await page.goto('/parent?tab=privacy');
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

test('doubts inside doubts keep one board, close abandoned answers, and return to where the lesson stopped', async ({ page, request }) => {
  const [learner] = await withLearners(page, [{ grade: 'c3' }]);
  await allow(page, learner.id);
  await page.goto('/classroom?q=Why%20do%20leaves%20change%20colour%3F');
  await expect(page.locator('[data-section="s1"] [data-element]').first()).toBeVisible();
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await page.getByTestId('pause').click();
  const stopped = await frame(page, 's1');
  const board = await page.locator('[data-section="s1"] [data-element]').count();

  // A question replaced before anything came of it: its request is closed.
  await ask(page, 'fake-slow why is the sky blue?');
  await expect.poll(async () => (await to(request, '/chat/completions')).length).toBe(2);
  await ask(page, 'Why is rain wet?');
  await expect.poll(async () => (await to(request, '/chat/completions')).some((r) => r.abandoned)).toBe(true);
  await expect(sections(page)).toHaveCount(2, { timeout: 30_000 });
  // A doubt inside that doubt gets its own place on the same board.
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await ask(page, 'Why do clouds float?');
  await expect(sections(page)).toHaveCount(3, { timeout: 30_000 });
  await expect(page.locator('[data-section="s1"] [data-element]')).toHaveCount(board);
  expect(await frame(page, 's1')).toBe(stopped);

  for (let i = 0; i < 4 && (await page.getByRole('button', { name: 'Back to the lesson' }).count()); i++) {
    await page.getByRole('button', { name: 'Back to the lesson' }).first().click();
  }
  await expect(room(page)).toHaveAttribute('data-phase', /teaching|returning|finished|checking/);
  // The lesson was not asked for again.
  const lessons = (await to(request, '/chat/completions')).filter((r) => r.body?.messages?.at(-1)?.content.includes('Teach this as a new lesson'));
  expect(lessons).toHaveLength(1);
});

test('Done ends the listening even if the microphone never opens', async ({ page, request }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => new Promise<MediaStream>(() => undefined); });
  const [learner] = await withLearners(page, [{ grade: 'c3' }], { speech: false });
  await page.addInitScript(() => localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'captions', listen: 'server' })));
  await allow(page, learner.id);
  await page.goto('/classroom');
  await page.getByTestId('mic').click();
  await page.getByRole('button', { name: 'Stop listening' }).click();
  await expect(page.getByTestId('mic-message')).toContainText('did not hear anything');
  await expect(page.getByTestId('mic')).toHaveAttribute('aria-pressed', 'false');
  // And left alone, it gives up by itself.
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-message')).toContainText('microphone did not start', { timeout: 30_000 });
  expect(await sent(request)).toEqual([]);
});

test('a question that did not get through can be sent again without saying it again', async ({ request }) => {
  const browser = await speaking();
  try {
    const { page } = await child(browser, 'en', { narrator: 'captions', listen: 'server' });
    await page.goto('/classroom');
    await plan(request, { failure: 'overloaded' });
    await page.getByTestId('mic').click();
    await expect(page.getByTestId('caption')).toContainText('I am listening');
    await expect(page.getByTestId('mic-message')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Send it again' }).click();
    await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
    await expect(page.locator('[data-section="s1"]')).toContainText('Why does ice melt');
    expect(await to(request, '/audio/transcriptions')).toHaveLength(2);
    await expect(page.getByRole('button', { name: 'Send it again' })).toHaveCount(0);

    // The same when the network drops on the child's side.
    await page.route('**/api/stt', (route) => route.abort('internetdisconnected'), { times: 1 });
    await page.getByTestId('mic').click();
    await expect(page.getByTestId('caption')).toContainText('I am listening');
    await expect(page.getByTestId('mic-message')).toContainText('internet', { timeout: 20_000 });
    await page.getByRole('button', { name: 'Send it again' }).click();
    await expect(sections(page)).toHaveCount(2, { timeout: 30_000 });
  } finally {
    await browser.close();
  }
});

test('an unrelated spoken question gets the fixed reply and is not sent to the teacher', async ({ request }) => {
  const browser = await speaking();
  try {
    const { page } = await child(browser, 'en', { narrator: 'captions', listen: 'server' });
    await page.goto('/classroom');
    await plan(request, { heard: 'Who is your favourite film actor?' });
    await page.getByTestId('mic').click();
    await expect(page.getByTestId('caption')).toContainText("That's not related to our subject. Let's continue our lesson!", { timeout: 20_000 });
    expect(await to(request, '/chat/completions')).toHaveLength(0);
  } finally {
    await browser.close();
  }
});

test('a Tamil learner is heard in Tamil, and Tamil is spoken by the device, never by the English server voice', async ({ request }) => {
  const browser = await speaking();
  try {
    const { page } = await child(browser, 'ta');
    await page.addInitScript(speechDoubles);
    await page.addInitScript(() => {
      window.speechSynthesis.getVoices = () => [{ name: 'Test Tamil', lang: 'ta-IN', localService: true }, { name: 'Test English', lang: 'en-IN', localService: true }] as SpeechSynthesisVoice[];
    });
    const voiced: string[] = [];
    page.on('request', (r) => { if (r.url().endsWith('/api/tts')) voiced.push((r.postDataJSON() as { text: string }).text); });
    await page.goto('/classroom');
    await page.getByTestId('mic').click();
    await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
    // Tamil and Telugu are heard by detection, so a child may switch between them; the saved language is the fallback.
    expect((await to(request, '/audio/transcriptions'))[0].body?.language).toBeUndefined();
    await expect(page.locator('[data-section="s1"]')).toContainText('பனி');
    await expect.poll(() => spoken(page), { timeout: 30_000 }).toContain('பனி');
    // The English sentence went to the server voice (which may reuse earlier sound); no Tamil did.
    expect(voiced.some((text) => !/[஀-௿]/.test(text))).toBe(true);
    expect(voiced.some((text) => /[஀-௿]/.test(text))).toBe(false);
    expect((await to(request, '/audio/speech')).some((r) => /[஀-௿]/.test(r.body?.input ?? ''))).toBe(false);
    await page.goto('/parent?tab=voice');
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await expect(page.getByTestId('server-voice-languages')).toContainText('English only');
    // There is no spoken-language setting.
    await expect(page.getByTestId('spoken-language')).toHaveCount(0);
    await page.goto('/classroom');
    await page.getByTestId('mic').click();
    await expect.poll(async () => (await to(request, '/audio/transcriptions')).length, { timeout: 20_000 }).toBe(2);
    expect((await to(request, '/audio/transcriptions'))[1].body?.language).toBeUndefined();
  } finally {
    await browser.close();
  }
});

test('one typed question is one teaching request, and replaying a step asks for nothing more', async ({ page, request }) => {
  const [learner] = await withLearners(page, [{ grade: 'c3' }]);
  await allow(page, learner.id);
  await page.goto('/classroom');
  await ask(page, 'Why does ice melt?');
  await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
  await finish(page);
  await expect.poll(async () => (await to(request, '/chat/completions')).length, { timeout: 30_000 }).toBe(1);
  await page.getByRole('button', { name: 'Replay this step' }).click();
  // Give the replay time to run; it is local, so nothing should reach the service.
  await page.waitForTimeout(1_500);
  expect(await to(request, '/chat/completions')).toHaveLength(1);
});

test('choosing Tamil for the lesson makes the next spoken question go to the service as Tamil', async ({ request }) => {
  const browser = await speaking();
  try {
    const { page } = await child(browser, 'en', { narrator: 'captions', listen: 'server' });
    await page.goto('/classroom');
    await page.getByTestId('lesson-language').selectOption('ta');
    await expect(page.getByTestId('lesson-language')).toHaveValue('ta');
    await page.getByTestId('mic').click();
    await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
    // Tamil and Telugu are heard by detection, so a child may switch between them; the saved language is the fallback.
    expect((await to(request, '/audio/transcriptions'))[0].body?.language).toBeUndefined();
    await expect.poll(async () => (await to(request, '/chat/completions')).at(-1)?.body?.messages?.at(-1)?.content ?? '', { timeout: 30_000 }).toContain('Reply only in Tamil');
  } finally {
    await browser.close();
  }
});

test('the lesson stops when the child looks away, and waits', async ({ page }) => {
  const [learner] = await withLearners(page, [{ grade: 'c3' }]);
  await allow(page, learner.id);
  await page.goto('/classroom?q=Why%20do%20birds%20sing%3F');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching', { timeout: 20_000 });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(room(page)).toHaveAttribute('data-phase', 'paused');
  const said = await spoken(page);
  await page.waitForTimeout(800);
  expect(await spoken(page)).toBe(said);
  await page.getByTestId('continue').click();
  await expect(room(page)).toHaveAttribute('data-phase', /teaching|returning|finished|checking/);
});

test('a blocked or missing microphone is explained and typing still works', async ({ page, request }) => {
  const [learner] = await withLearners(page, [{ grade: 'c3' }], { speech: false });
  await page.addInitScript(() => {
    localStorage.setItem('avt:v1:settings', JSON.stringify({ narrator: 'captions', listen: 'server' }));
    // What a browser reports when the microphone is refused, then when there is none.
    let refused = 0;
    navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('test', refused++ ? 'NotFoundError' : 'NotAllowedError'));
  });
  await allow(page, learner.id);
  await page.goto('/classroom');
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-message')).toContainText('microphone is blocked');
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-message')).toContainText('No microphone was found');
  expect(await sent(request)).toEqual([]);
  await ask(page, 'Why does ice melt?');
  await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
});

test('the key is never sent to the browser', async ({ page }) => {
  const bodies: string[] = [];
  page.on('response', async (response) => { bodies.push(await response.text().catch(() => '')); });
  const [learner] = await withLearners(page, [{ grade: 'c3' }]);
  await allow(page, learner.id);
  await page.goto('/classroom?q=Why%20does%20ice%20melt%3F');
  await expect(sections(page)).toHaveCount(1, { timeout: 30_000 });
  await page.goto('/parent?tab=setup');
  await page.waitForLoadState('networkidle');
  expect(bodies.length).toBeGreaterThan(5);
  expect(bodies.join('')).not.toContain(CANARY.groq);
});

// A doubt in the middle of a lesson, in each language, typed and then spoken.
const DOUBTS = {
  en: { script: /[a-z]/i, heard: 'Why do we carry a one?', spoken: 'What is a ten?', answer: 'We carry because ten ones make one ten.', again: 'Ten is one group of ten.' },
  ta: { script: /[\u0B80-\u0BFF]/, heard: 'பனி ஏன் உருகுகிறது?', spoken: 'நீராவி என்றால் என்ன?', answer: 'வெப்பம் பட்டால் பனி உருகும்.', again: 'பனி உருகி நீராகும்.' },
  te: { script: /[\u0C00-\u0C7F]/, heard: 'మంచు ఎందుకు కరుగుతుంది?', spoken: 'ఆవిరి అంటే ఏమిటి?', answer: 'వేడి తగిలితే మంచు కరుగుతుంది.', again: 'మంచు కరిగి నీరు అవుతుంది.' },
} as const;
const reply = (...says: string[]) => ({ text: says.map((say, i) => `${JSON.stringify({ say, actions: [{ do: 'show', id: `n${i}`, visual: { kind: 'note', text: say } }] })}\n`).join('') });

for (const language of ['en', 'ta', 'te'] as const) {
  test(`a typed and a spoken doubt in ${language} are answered on the board, spoken in ${language}, and the lesson resumes`, async ({ request }) => {
    test.setTimeout(150_000);
    const words = DOUBTS[language];
    const browser = await speaking();
    try {
      const { page } = await child(browser, language, { narrator: 'browser', listen: 'server' });
      await page.addInitScript(speechDoubles);
      // One device voice per language, recording which voice each sentence was given.
      await page.addInitScript(() => {
        const used: { text: string; lang: string }[] = [];
        (window as unknown as { __voices: typeof used }).__voices = used;
        const synth = window.speechSynthesis;
        synth.getVoices = () => ['en-IN', 'ta-IN', 'te-IN'].map((lang) => ({ name: `Test ${lang}`, lang, localService: true })) as SpeechSynthesisVoice[];
        const speak = synth.speak.bind(synth);
        synth.speak = (u) => { used.push({ text: u.text, lang: u.voice?.lang ?? 'none' }); speak(u); };
      });
      const voices = () => page.evaluate(() => (window as unknown as { __voices: { text: string; lang: string }[] }).__voices);
      // English starts with a built-in lesson, as a child would; the others are taught by the imitation.
      if (language !== 'en') await plan(request, reply(...[1, 2, 3, 4].map((n) => `${words.heard} ${n}.`)));
      await page.goto(`/classroom?q=${encodeURIComponent(language === 'en' ? 'Teach me addition' : words.heard)}`);
      await expect(page.locator('[data-section="s1"][data-cursor="1"]')).toBeAttached({ timeout: 40_000 });

      await page.getByTestId('raise-hand').click();
      await expect(room(page)).toHaveAttribute('data-phase', 'paused');
      expect(await page.evaluate(() => window.speechSynthesis.speaking)).toBe(false);
      const cursor = await page.locator('[data-section="s1"]').getAttribute('data-cursor');
      const frozen = await frame(page, 's1');
      await plan(request, reply(words.answer));
      await ask(page, words.heard);
      await expect(page.locator('[data-section="s2"]')).toContainText(words.answer, { timeout: 30_000 });
      await expect(page.locator('[data-section="s1"]')).toHaveAttribute('data-cursor', cursor!);
      expect(await frame(page, 's1')).toBe(frozen);
      await expect.poll(async () => (await voices()).find((v) => v.text === words.answer)?.lang, { timeout: 20_000 }).toBe(`${language}-IN`);
      const typed = (await to(request, '/chat/completions')).at(-1)!;
      expect(typed.body?.model).toBe('openai/gpt-oss-120b');
      const prompt = typed.body!.messages!.at(-1)!.content;
      expect(prompt).toContain('Class: Class 3');
      expect(prompt).toContain('Approved subjects:');
      expect(prompt).toContain('<lesson_context>');
      expect(prompt).toContain(words.heard);

      // The lesson takes up the same step again.
      await expect(page.locator('[data-section="s1"][data-active]')).toBeAttached({ timeout: 40_000 });
      await expect.poll(async () => Number(await page.locator('[data-section="s1"]').getAttribute('data-cursor'))).toBeGreaterThanOrEqual(Number(cursor));

      await plan(request, { heard: words.spoken });
      await plan(request, reply(words.again));
      await page.getByTestId('mic').click();
      await expect(page.locator('[data-section="s3"]')).toContainText(words.again, { timeout: 40_000 });
      // English is sent as English; Tamil and Telugu are detected, so a child may switch between them.
      expect((await to(request, '/audio/transcriptions')).at(-1)!.body?.language).toBe(language === 'en' ? 'en' : undefined);
      await expect.poll(async () => (await voices()).find((v) => v.text === words.again)?.lang, { timeout: 20_000 }).toBe(`${language}-IN`);
      // The first lesson runs on to its end, past where it was stopped.
      await finish(page);
      expect(Number(await page.locator('[data-section="s1"]').getAttribute('data-cursor'))).toBeGreaterThan(Number(cursor));
    } finally {
      await browser.close();
    }
  });
}

test('when gpt-oss-120b is down, gpt-oss-20b answers the doubt', async ({ page, request }) => {
  const [learner] = await withLearners(page, [{ grade: 'c2' }]);
  await allow(page, learner.id);
  await page.goto('/classroom');
  for (let i = 0; i < 3; i++) await plan(request, { failure: 'overloaded' });
  await ask(page, 'Why does the sun rise?');
  await expect(sections(page)).toHaveCount(1, { timeout: 40_000 });
  await expect.poll(async () => (await to(request, '/chat/completions')).map((r) => r.body?.model), { timeout: 30_000 })
    .toEqual([...Array(3).fill('openai/gpt-oss-120b'), 'openai/gpt-oss-20b']);
  await expect(page.locator('[data-section="s1"]')).toContainText('Fake Groq', { timeout: 30_000 });
});

