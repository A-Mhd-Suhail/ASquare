/**
 * Asking doubts never gets stuck, the About page works and the Parent area says
 * what is left to do. The AI here is a mock or absent: nothing real is asked.
 */
import { expect, test, type Page } from '@playwright/test';
import { BARE_URL } from '../../playwright.config';
import { ask, room, sections, withLearners } from './helpers';

const doubt = (page: Page) => page.getByTestId('raise-hand');

/** Errors the page itself raises or logs. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  return errors;
}

test('the doubt button works after a pause and after an answer, one question after another', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await page.getByTestId('pause').click();
  await expect(doubt(page)).toBeEnabled();
  await doubt(page).click();
  await expect(page.getByLabel('Type your question')).toBeFocused();
  await ask(page, 'Why does ice melt?');
  await expect(sections(page)).toHaveCount(2);
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await expect(doubt(page)).toBeEnabled();
  await ask(page, 'Why is the sea salty?');
  await expect(sections(page)).toHaveCount(3);
});

test('while the answer is on its way it says so, and a dropped connection can be retried or left', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  let release!: () => void;
  const held = new Promise<void>((r) => { release = r; });
  await page.route('**/api/teach', async (route) => { await held; await route.abort('connectionreset'); }, { times: 1 });
  await doubt(page).click();
  await ask(page, 'Why does ice melt?');
  await expect(page.getByTestId('thinking')).toBeVisible();
  release();
  await expect(room(page)).toHaveAttribute('data-phase', 'error');
  await expect(page.getByTestId('thinking')).toHaveCount(0);
  await expect(page.getByTestId('caption')).toContainText('connection was lost');
  // The question stays on the board, the doubt button still works, and trying again answers it.
  await expect(page.locator('[data-section="s2"]')).toContainText('Why does ice melt?');
  await expect(doubt(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await expect(sections(page)).toHaveCount(2);
});

test('an empty question cannot be sent and a long one is cut at 500 letters', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom');
  const box = page.getByLabel('Type your question');
  await box.fill('    ');
  await expect(page.getByRole('button', { name: 'Ask', exact: true })).toBeDisabled();
  await box.fill('');
  await box.pressSequentially('why '.repeat(2));
  await expect(box).toHaveAttribute('maxlength', '500');
});

test('a blocked microphone is explained and typing still works', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto('/classroom?q=Teach%20me%20addition');
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await page.evaluate(() => { (window as unknown as { __micError: string }).__micError = 'not-allowed'; });
  await page.getByTestId('mic').click();
  await expect(page.getByTestId('mic-message')).toContainText('microphone is blocked');
  await ask(page, 'Why does ice melt?');
  await expect(sections(page)).toHaveCount(2);
});

test('without approval the doubt gets a clear answer, and the lesson can be carried on', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3' }]);
  await page.goto(`${BARE_URL}/classroom?q=Teach%20me%20addition`);
  await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
  await doubt(page).click();
  await ask(page, 'Why does ice melt?');
  await expect(room(page)).toHaveAttribute('data-phase', 'error');
  await expect(doubt(page)).toBeEnabled();
  await page.getByRole('button', { name: 'Back to the lesson' }).click();
  await expect(room(page)).toHaveAttribute('data-phase', /returning|teaching/);
  await expect(sections(page)).toHaveCount(1);
});

test('the Parent area lists what is left before the AI teacher works', async ({ page }) => {
  await withLearners(page, [{ grade: 'c3', nickname: 'Meena' }]);
  await page.goto(`${BARE_URL}/parent?tab=privacy`);
  await page.getByLabel('PIN', { exact: true }).fill('2468');
  await page.getByLabel('PIN again').fill('2468');
  await page.getByRole('button', { name: 'Create PIN' }).click();
  await page.getByTestId('ai-off').getByRole('link', { name: 'Admin page' }).click();
  const steps = page.getByTestId('groq-steps');
  await expect(steps).toContainText('The AI teacher is switched off');
  await expect(steps).toContainText('Groq Setup.command');
  await expect(steps).toContainText('Groq key saved: Not done');
  await expect(steps.getByRole('button', { name: 'Check again' })).toBeVisible();
  await expect(page.getByTestId('groq-steps')).toContainText('Permission for each child');
});

for (const [name, viewport] of [['a computer', { width: 1280, height: 800 }], ['a phone', { width: 375, height: 740 }]] as const) {
  test(`About opens and every link on it works on ${name}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await withLearners(page, [{ grade: 'c3' }]);
    const errors = watchErrors(page);
    await page.goto('/');
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    await expect(page.getByRole('banner').getByRole('link', { name: 'Start learning' })).toBeInViewport();
    expect(await fits()).toBe(true);
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'About Nebula' })).toBeVisible();
    expect(await fits()).toBe(true);
    await page.getByTestId('profile-switcher').click();
    await expect(page.getByRole('navigation', { name: 'Account' }).getByRole('link', { name: 'Parent area' })).toBeInViewport();
    for (const [link, path] of [['Start learning', '/dashboard'], ['See the lessons', '/curriculum'], ['Parent area', '/parent'], ['How information is handled', '/privacy']]) {
      await page.goto('/about');
      await page.getByRole('main').getByRole('link', { name: link }).click();
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    }
    expect(errors).toEqual([]);
  });
}

for (const [language, tag] of [['ta', 'ta-IN'], ['te', 'te-IN']] as const) {
  test(`“Test the voice” speaks the child’s language (${language}), with that language’s voice`, async ({ page }) => {
    await withLearners(page, [{ grade: 'c3', language }]);
    await page.addInitScript(() => {
      const used: string[] = [];
      (window as unknown as { __voices: string[] }).__voices = used;
      const synth = window.speechSynthesis;
      synth.getVoices = () => ['en-IN', 'ta-IN', 'te-IN'].map((lang) => ({ name: `Test ${lang}`, lang, localService: true })) as SpeechSynthesisVoice[];
      const speak = synth.speak.bind(synth);
      synth.speak = (u) => { used.push(u.voice?.lang ?? 'none'); speak(u); };
    });
    await page.goto('/parent?tab=voice');
    await page.getByLabel('PIN', { exact: true }).fill('2468');
    await page.getByLabel('PIN again').fill('2468');
    await page.getByRole('button', { name: 'Create PIN' }).click();
    await page.getByRole('button', { name: 'Test the voice' }).click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __voices: string[] }).__voices[0])).toBe(tag);
  });
}
