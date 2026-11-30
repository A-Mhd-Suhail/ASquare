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
        u.addEventListener('boundary', (e) => events.push(`boundary ${(e as SpeechSynthesisEvent).charIndex}`));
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

      // Whether the real voice reports words, and so whether speech resumes part way through a sentence.
      const log = () => page.evaluate(() => (window as unknown as { __real: string[] }).__real);
      const before = (await log()).length;
      await page.getByRole('button', { name: 'Replay this step' }).click();
      await page.waitForTimeout(1_600);
      await page.getByTestId('pause').click();
      const spoken = (await log()).slice(before);
      const sentence = spoken.filter((e) => e.startsWith('start ')).at(-1)?.replace(/^start \d+ /, '') ?? '';
      const lastStart = spoken.map((e) => e.startsWith('start ')).lastIndexOf(true);
      const reached = Number(spoken.slice(lastStart).filter((e) => e.startsWith('boundary ')).at(-1)?.split(' ')[1] ?? 0);
      const mark = (await log()).length;
      await page.getByTestId('continue').click();
      await expect.poll(async () => (await log()).slice(mark).some((e) => e.startsWith('start '))).toBe(true);
      const resumed = (await log()).slice(mark).find((e) => e.startsWith('start '))!.replace(/^start \d+ /, '');
      console.log(name, JSON.stringify({ sentence, wordReportedAt: reached, resumedWith: resumed }));
      expect(resumed).toBe(sentence.slice(reached));
    }
    await browser.close();
  });
}

const SENTENCES = {
  'en-IN': 'The leaf makes food using sunlight.', 'hi-IN': 'पत्ती धूप से अपना भोजन बनाती है।',
  'ta-IN': 'இலை சூரிய ஒளியால் உணவு தயாரிக்கிறது.', 'te-IN': 'ఆకు సూర్యకాంతితో ఆహారం తయారు చేస్తుంది.',
};

for (const [name, type] of [['webkit', webkit], ['chromium', chromium]] as const) {
  test(`device voices for English, Hindi, Tamil and Telugu in ${name}`, async ({ baseURL }) => {
    test.setTimeout(90_000);
    const browser = await type.launch(name === 'chromium' ? { channel: 'chromium' } : {});
    const page = await browser.newPage({ baseURL });
    await page.goto('/privacy');
    const results = await page.evaluate(async (sentences) => {
      if (!speechSynthesis.getVoices().length) await new Promise((r) => { speechSynthesis.addEventListener('voiceschanged', r, { once: true }); setTimeout(r, 2_000); });
      const out: Record<string, unknown> = {};
      for (const [language, text] of Object.entries(sentences)) {
        const voice = speechSynthesis.getVoices().find((v) => v.localService && v.lang.replace('_', '-') === language);
        if (!voice) { out[language] = 'no voice on this device'; continue; }
        out[language] = await new Promise((resolve) => {
          const u = new SpeechSynthesisUtterance(text);
          u.voice = voice; u.lang = voice.lang; u.volume = 0;
          let words = 0;
          const started = performance.now();
          let startMs = -1;
          u.onstart = () => { startMs = Math.round(performance.now() - started); };
          u.onboundary = (e) => { if (e.name !== 'sentence') words++; };
          u.onend = () => resolve({ voice: voice.name, startMs, spokeMs: Math.round(performance.now() - started), wordEvents: words });
          u.onerror = (e) => resolve(`error ${e.error}`);
          setTimeout(() => resolve({ voice: voice.name, startMs, timedOut: true }), 15_000);
          speechSynthesis.speak(u);
        });
      }
      return out;
    }, SENTENCES);
    console.log(name, JSON.stringify(results));
    await browser.close();
  });
}
