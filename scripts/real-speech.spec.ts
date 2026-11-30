/**
 * Checks the app against a REAL browser speech engine (no test double), with
 * volume set to zero. Reports which engines have voices on this machine.
 */
import { test, expect, chromium, webkit } from '@playwright/test';
import { withLearners } from '../tests/e2e/helpers';

for (const [name, type] of [['webkit', webkit], ['chromium', chromium]] as const) {
  test(`real speech synthesis in ${name}`, async ({ baseURL }) => {
    const browser = await type.launch(name === 'chromium' ? { channel: 'chromium' } : {});
    const page = await browser.newPage({ baseURL });
    await withLearners(page, [{ grade: 'c2' }], { speech: false });
    await page.addInitScript(() => {
      const events: string[] = [];
      (window as unknown as { __real: string[] }).__real = events;
      const speak = window.speechSynthesis?.speak.bind(window.speechSynthesis);
      if (!speak) return;
      window.speechSynthesis.speak = (u) => {
        u.volume = 0;
        u.addEventListener('start', () => events.push(`start ${Math.round(performance.now())} ${u.text}`));
        u.addEventListener('end', () => events.push(`end ${Math.round(performance.now())}`));
        u.addEventListener('error', (e) => events.push(`error ${(e as SpeechSynthesisErrorEvent).error}`));
        speak(u);
      };
    });
    await page.goto('/classroom?q=Teach%20me%20shapes');
    await page.waitForTimeout(9000);
    const info = await page.evaluate(() => ({ voices: speechSynthesis.getVoices().length, events: (window as unknown as { __real: string[] }).__real }));
    console.log(name, JSON.stringify({ voices: info.voices, events: info.events.slice(0, 8), metrics: await page.evaluate(() => localStorage.getItem('avt:v1:metrics')) }));
    if (info.events.some((e) => e.startsWith('start'))) {
      await page.getByTestId('pause').click();
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => speechSynthesis.speaking)).toBe(false);
      const count = await page.evaluate(() => (window as unknown as { __real: string[] }).__real.filter((e) => e.startsWith('start')).length);
      await page.getByTestId('continue').click();
      await expect.poll(() => page.evaluate(() => (window as unknown as { __real: string[] }).__real.filter((e) => e.startsWith('start')).length)).toBeGreaterThan(count);
      console.log(name, 'real pause and resume of speech: passed');
    }
    await browser.close();
  });
}
