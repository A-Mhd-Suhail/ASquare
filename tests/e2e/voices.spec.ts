/**
 * The teacher's voice, chosen per student. The device voices are STAND-INS made up for the test:
 * two with women's names and one with a man's. What is checked is that the choice is matched to
 * them honestly, saved for that student only, kept after a reload, and really used by narration.
 */
import { expect, test, type Page } from '@playwright/test';
import { open, withLearners } from './helpers';

declare global { interface Window { __voiceLog: { voice?: string; pitch: number; rate: number; text: string }[] } }

async function deviceVoices(page: Page, list: { name: string; lang: string }[] | null) {
  await page.addInitScript((voices) => {
    window.__voiceLog = [];
    const synth = window.speechSynthesis;
    if (voices) synth.getVoices = () => voices.map((v) => ({ ...v, localService: true })) as SpeechSynthesisVoice[];
    const speak = synth.speak.bind(synth);
    synth.speak = (u) => { window.__voiceLog.push({ voice: (u.voice as SpeechSynthesisVoice | null)?.name, pitch: u.pitch, rate: u.rate, text: u.text }); speak(u); };
  }, list);
}
const THREE = [{ name: 'Isha Test', lang: 'en-IN' }, { name: 'Veena Test', lang: 'en-IN' }, { name: 'Rishi Test', lang: 'en-IN' }];
const stored = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { nickname: string; voice?: string }[]).map((p) => [p.nickname, p.voice ?? null]));

test('three voices are offered, previewed, chosen, kept after a reload, and used by the lesson', async ({ page }) => {
  test.setTimeout(90_000);
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }, { grade: 'c3', nickname: 'Ravi' }]);
  await deviceVoices(page, THREE);
  await page.goto('/dashboard');
  await page.getByTestId('dashboard-voice').locator('summary').click();
  const panel = page.getByTestId('teacher-voice');
  for (const [id, label, gender] of [['female_a', 'Female Voice A', 'Female'], ['female_b', 'Female Voice B', 'Female'], ['male_a', 'Male Voice A', 'Male']]) {
    await expect(panel.getByTestId(`voice-${id}`)).toContainText(`${label} (${gender})`);
  }
  await expect(panel.getByTestId('voice-name-female_a')).toHaveText('Uses “Isha Test” on this device');
  await expect(panel.getByTestId('voice-name-female_b')).toHaveText('Uses “Veena Test” on this device');
  await expect(panel.getByTestId('voice-name-male_a')).toHaveText('Uses “Rishi Test” on this device');
  await expect(panel.getByTestId('voice-note-male_a')).toHaveCount(0);

  // Each preview is spoken in its own voice and tone, before anything is chosen.
  for (const [id, voice, pitch] of [['female_a', 'Isha Test', 1.05], ['female_b', 'Veena Test', 1.25], ['male_a', 'Rishi Test', 0.8]] as const) {
    await panel.getByRole('button', { name: `Preview ${panel.page().url() && ({ female_a: 'Female Voice A', female_b: 'Female Voice B', male_a: 'Male Voice A' })[id]}` }).click();
    await expect.poll(() => page.evaluate(() => window.__voiceLog.at(-1)?.voice)).toBe(voice);
    expect((await page.evaluate(() => window.__voiceLog.at(-1)))!.pitch).toBe(pitch);
  }
  expect(await stored(page)).toEqual([['Asha', null], ['Ravi', null]]);

  await panel.getByTestId('voice-female_b').getByRole('radio').click();
  await expect(panel.getByTestId('voice-female_b')).toHaveAttribute('data-selected', 'true');
  await expect.poll(() => stored(page)).toEqual([['Asha', 'female_b'], ['Ravi', null]]);

  // The choice is kept, belongs to this student only, and the lesson is spoken in it.
  await page.reload();
  await page.getByTestId('dashboard-voice').locator('summary').click();
  await expect(page.getByTestId('voice-female_b')).toHaveAttribute('data-selected', 'true');
  await open(page, 'Teach me addition');
  await expect.poll(() => page.evaluate(() => window.__voiceLog.filter((l) => l.pitch === 1.25).length), { timeout: 30_000 }).toBeGreaterThan(1);
  const lesson = await page.evaluate(() => window.__voiceLog);
  expect(lesson.every((l) => l.voice === 'Veena Test' && l.pitch === 1.25 && l.rate > 1)).toBe(true);

  // Changing the voice in the classroom pauses the lesson, and the next sentences use the new voice.
  await page.getByTestId('voice-button').click();
  await expect(page.getByTestId('classroom')).toHaveAttribute('data-phase', 'paused');
  await page.getByTestId('voice-male_a').getByRole('radio').click();
  await expect.poll(() => stored(page)).toEqual([['Asha', 'male_a'], ['Ravi', null]]);
  const before = await page.evaluate(() => window.__voiceLog.length);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByTestId('continue').click();
  await expect.poll(() => page.evaluate((n) => window.__voiceLog.slice(n).some((l) => l.voice === 'Rishi Test' && l.pitch === 0.8), before), { timeout: 30_000 }).toBe(true);
  // The rest of the sentence that was paused may finish in the old voice; every later sentence is in the new one.
  expect(await page.evaluate((n) => window.__voiceLog.slice(n).filter((l) => l.voice === 'Veena Test').length, before)).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => window.__voiceLog.at(-1)!.voice)).toBe('Rishi Test');
  await page.screenshot({ path: 'docs/screenshots/adaptive/6-voice-choice.png' });
});

test('with only one voice on the device the choices say so instead of pretending', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await deviceVoices(page, [{ name: 'Only Voice', lang: 'en-IN' }]);
  await page.goto('/dashboard');
  await page.getByTestId('dashboard-voice').locator('summary').click();
  for (const id of ['female_a', 'female_b', 'male_a']) await expect(page.getByTestId(`voice-name-${id}`)).toHaveText('Uses “Only Voice” on this device');
  await expect(page.getByTestId('voice-note-female_b')).toContainText('only one');
  await expect(page.getByTestId('voice-note-male_a')).toContainText('no man’s voice');
  await page.getByTestId('voice-male_a').getByRole('radio').click();
  await open(page, 'Teach me addition');
  await expect.poll(() => page.evaluate(() => window.__voiceLog.filter((l) => l.pitch === 0.8).length), { timeout: 30_000 }).toBeGreaterThan(0);
});

test('Pre-KG, LKG and UKG can be chosen and are taught at their own level', async ({ page }) => {
  await page.goto('/onboarding');
  for (const label of ['Pre-KG', 'LKG', 'UKG', 'Class 1', 'Class 5']) await expect(page.getByText(label, { exact: true }).first()).toBeVisible();
  const sent: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('/api/teach')) sent.push(r.postDataJSON().grade); });
  await withLearners(page, [{ grade: 'prek', nickname: 'Tiny' }]);
  await open(page, 'Teach me A, B, C');
  expect(sent).toEqual(['prek']);
});
