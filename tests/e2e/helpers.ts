import { randomUUID } from 'node:crypto';
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test';

export type Grade = import('../../src/lib/grades').GradeId;

export interface Learner { id: string; nickname: string; grade: Grade; language?: string; teacher?: string | null; camera?: boolean }

/**
 * TEST DOUBLES for the browser's speech APIs, which do not work in headless
 * browsers. They behave like the real ones (asynchronous start and end,
 * cancellation, errors) and record what the app asked for.
 */
export function speechDoubles() {
  const w = window as unknown as Record<string, unknown>;
  const log: { text: string; event: 'speak' | 'end' | 'cancel'; at: number }[] = [];
  let timers: ReturnType<typeof setTimeout>[] = [];
  let current: { text: string; onend?: (() => void) | null } | null = null;
  const synth = {
    getVoices: () => [{ name: 'Test Voice', lang: 'en-IN', localService: true }],
    get speaking() { return current !== null; },
    speak(u: { text: string; onstart?: (() => void) | null; onend?: (() => void) | null; onboundary?: ((e: { name: string; charIndex: number; charLength: number }) => void) | null }) {
      current = u;
      log.push({ text: u.text, event: 'speak', at: performance.now() });
      const total = Math.min(2600, 250 + u.text.length * 18);
      timers.push(setTimeout(() => u.onstart?.(), 15));
      // Like a real voice, report each word as it is reached, so pointing can follow the words.
      for (const m of u.text.matchAll(/\S+/g)) {
        const at = 30 + (m.index! / Math.max(1, u.text.length)) * total * 0.85;
        timers.push(setTimeout(() => { if (current === u) { (w.__words as { w: string; t: number }[] | undefined)?.push({ w: m[0], t: performance.now() }); u.onboundary?.({ name: 'word', charIndex: m.index!, charLength: m[0].length }); } }, at));
      }
      timers.push(setTimeout(() => { current = null; log.push({ text: u.text, event: 'end', at: performance.now() }); u.onend?.(); }, total));
    },
    cancel() {
      timers.forEach(clearTimeout);
      timers = [];
      if (current) log.push({ text: current.text, event: 'cancel', at: performance.now() });
      current = null;
    },
    pause() {}, resume() {},
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
  w.SpeechSynthesisUtterance = class { voice = null; lang = ''; rate = 1; pitch = 1; onstart = null; onend = null; onerror = null; onboundary = null; constructor(public text: string) {} };
  w.__speech = log;
  w.__words = [];

  class Recognition {
    onstart: (() => void) | null = null;
    onresult: ((e: unknown) => void) | null = null;
    onerror: ((e: { error: string }) => void) | null = null;
    onend: (() => void) | null = null;
    onspeechend: (() => void) | null = null;
    private timer: ReturnType<typeof setTimeout> | undefined;
    start() {
      const heard = (w.__heard as string | undefined) ?? '';
      const failure = w.__micError as string | undefined;
      setTimeout(() => this.onstart?.(), 20);
      this.timer = setTimeout(() => {
        if (failure) this.onerror?.({ error: failure });
        else if (!heard) this.onerror?.({ error: 'no-speech' });
        else {
          this.onresult?.({ results: [{ isFinal: false, 0: { transcript: heard.slice(0, 8) } }] });
          this.onspeechend?.();
          this.onresult?.({ results: [{ isFinal: true, 0: { transcript: heard } }] });
        }
        this.onend?.();
      }, 500);
    }
    stop() {}
    abort() { clearTimeout(this.timer); this.onend?.(); }
  }
  w.SpeechRecognition = Recognition;
  w.webkitSpeechRecognition = Recognition;
}

/** Saves learners in this browser as onboarding would, then makes the first one active. */
export async function withLearners(page: Page, learners: (Partial<Learner> & { grade: Grade })[], options: { speech?: boolean; voice?: boolean; as?: string } = {}): Promise<Learner[]> {
  const profiles = learners.map((l, i) => ({
    id: l.id ?? randomUUID(), nickname: l.nickname ?? `Child ${i + 1}`, grade: l.grade, language: l.language ?? 'en', curriculum: 'cbse-ncert',
    subjects: ['literacy', 'english', 'maths', 'evs'], avatar: '🦚', voiceInput: options.voice ?? true, camera: l.camera,
    // Learners have chosen a cartoon teacher unless a test says otherwise (null: set up before teachers existed).
    ...(l.teacher === null ? {} : { teacher: l.teacher ?? 'pip' }), createdAt: new Date(2026, 0, i + 1).toISOString(),
  }));
  await page.addInitScript((data) => {
    if (!localStorage.getItem('avt:v1:profiles')) localStorage.setItem('avt:v1:profiles', data);
  }, JSON.stringify(profiles));
  // One learner (the first, unless named) has already typed their PIN in this tab. Logging in is tested on its own.
  await page.addInitScript((id) => { if (!sessionStorage.getItem('avt:v1:student')) sessionStorage.setItem('avt:v1:student', id); }, options.as ?? profiles[0].id);
  // Logging in also makes that student the tab's learner.
  if (options.as) await page.addInitScript((id) => { if (!sessionStorage.getItem('avt:v1:active-profile')) sessionStorage.setItem('avt:v1:active-profile', id); }, options.as);
  if (options.speech ?? true) await page.addInitScript(speechDoubles);
  return profiles;
}

export const room = (page: Page) => page.getByTestId('classroom');
export const phase = (page: Page) => room(page).getAttribute('data-phase');
export const sections = (page: Page) => page.locator('[data-section]');

export async function open(page: Page, query: string) {
  await page.goto(`/classroom?q=${encodeURIComponent(query)}`);
  await expect(page.locator('[data-section]').first()).toBeVisible();
}

export async function ask(page: Page, text: string) {
  await page.locator('#question').fill(text);
  await page.getByTestId('question-form').locator('button[type=submit]').click();
}

/** Lets the lesson run to the end, skipping check questions. */
export async function finish(page: Page, timeout = 80_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const now = await phase(page);
    if (now === 'finished') return;
    if (now === 'error') throw new Error(`Lesson failed: ${await page.getByTestId('caption').innerText()}`);
    if (now === 'checking') await page.getByTestId('skip-check').click().catch(() => undefined);
    else if (now === 'teaching') await page.waitForTimeout(150);
    else if (now === 'paused') throw new Error('Lesson unexpectedly paused');
    await page.waitForTimeout(100);
  }
  throw new Error(`Lesson did not finish; phase ${await phase(page)}`);
}

/** Like finish, but presses "next step" to keep long lessons short in tests that only check the outcome. */
export async function fastForward(page: Page) {
  for (let i = 0; i < 400; i++) {
    const now = await phase(page);
    if (now === 'finished') return;
    if (now === 'checking') await page.getByTestId('skip-check').click().catch(() => undefined);
    else if (now === 'teaching') await page.getByTestId('next-step').click({ timeout: 1000 }).catch(() => undefined);
    await page.waitForTimeout(80);
  }
  throw new Error(`Could not fast forward; phase ${await phase(page)}`);
}

export const spoken = (page: Page) => page.evaluate(() => (window as unknown as { __speech: { text: string; event: string }[] }).__speech.filter((e) => e.event === 'speak').map((e) => e.text).join(' '));

/** Every element on the board as "section/element". */
export const boardElements = (page: Page) => page.evaluate(() => [...document.querySelectorAll('[data-section] [data-element]')].map((e) => `${e.closest('[data-section]')!.getAttribute('data-section')}/${e.getAttribute('data-element')}`));

/** The live visual state of one section: what GSAP is currently doing to it. */
export const frame = (page: Page, sectionId: string) => page.evaluate((id) => [...document.querySelectorAll(`[data-section="${id}"] [data-anim], [data-section="${id}"] [data-element]`)]
  .map((node) => { const style = (node as HTMLElement).style; return `${style.opacity}|${style.transform}|${style.strokeDashoffset}|${node.getAttribute('transform') ?? ''}|${style.clipPath}`; }).join(';'), sectionId);

/** Waits for the teacher to say a line, skipping any check question on the way. */
export async function until(page: Page, line: string, timeout = 60_000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    if ((await page.getByTestId('caption').innerText()) === line) return;
    if ((await phase(page)) === 'checking') await page.getByTestId('skip-check').click({ timeout: 1000 }).catch(() => undefined);
    await page.waitForTimeout(100);
  }
  throw new Error(`The teacher never said "${line}"`);
}

/** A parent's permission for one child, given the way the Parent area sends it. */
export async function giveConsent(request: APIRequestContext, base: string, studentRef: string, purposes = ['speech_to_text', 'text_to_speech'], code = 'e2e-admin-passcode') {
  const response = await request.post(`${base}/api/consent`, { data: { studentRef, purposes, relationship: 'parent', adult: true, version: '2026-12-01', code } });
  expect(response.status(), await response.text()).toBe(200);
}

/** Types the family access code where the Permission panel asks for it. A device already unlocked is not asked again. */
export async function enterFamilyCode(panel: Locator, code: string) {
  const field = panel.getByLabel('Family access code');
  if (await field.count()) await field.fill(code);
}
