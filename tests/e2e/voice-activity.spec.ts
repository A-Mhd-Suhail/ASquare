/**
 * Real microphone pipeline: Chromium plays a generated sound file into
 * getUserMedia, and the app's own voice detection must stop the lesson.
 * Only the speech-to-text step is a test double.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, chromium } from '@playwright/test';
import { MOCK_URL } from '../../playwright.config';
import { room, sections, withLearners } from './helpers';

/** 16 kHz mono WAV: quiet background, then a loud voice-like burst. */
function makeWav(file: string, quietSeconds: number, loudSeconds: number) {
  const rate = 16_000;
  const total = Math.round(rate * (quietSeconds + loudSeconds));
  const data = Buffer.alloc(total * 2);
  for (let i = 0; i < total; i++) {
    const t = i / rate;
    const loud = t >= quietSeconds;
    const syllable = 0.6 + 0.4 * Math.sin(2 * Math.PI * 4 * t);
    const voice = loud ? syllable * (0.35 * Math.sin(2 * Math.PI * 180 * t) + 0.2 * Math.sin(2 * Math.PI * 520 * t) + 0.1 * Math.sin(2 * Math.PI * 1400 * t)) : 0;
    const noise = 0.002 * Math.sin(i * 12.9898) ;
    data.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round((voice + noise) * 32767))), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  writeFileSync(file, Buffer.concat([header, data]));
}

test('speaking while the teacher talks stops the lesson and asks the question', async () => {
  const dir = path.resolve('test-results/audio');
  mkdirSync(dir, { recursive: true });
  const wav = path.join(dir, 'child-speaks.wav');
  makeWav(wav, 7, 2);
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}`, '--autoplay-policy=no-user-gesture-required'] });
  try {
    const context = await browser.newContext({ permissions: ['microphone'], baseURL: MOCK_URL });
    const page = await context.newPage();
    await withLearners(page, [{ grade: 'c2' }]);
    await page.goto('/classroom?q=Teach%20me%20addition');
    await expect(room(page)).toHaveAttribute('data-phase', 'teaching');
    await page.evaluate(() => { (window as unknown as { __heard: string }).__heard = 'What is 9 - 4?'; });
    await page.getByLabel('Stop when I speak').check();
    await expect(page.locator('html[data-hands-free="on"]')).toBeAttached();

    // The recording is quiet at first: the lesson must keep going.
    await page.waitForTimeout(2500);
    await expect(sections(page)).toHaveCount(1);
    // Then the "child" speaks.
    await expect(sections(page)).toHaveCount(2, { timeout: 20_000 });
    await expect(page.locator('[data-section="s2"]')).toContainText('What is 9 - 4?');
    const timing = await page.evaluate(() => (JSON.parse(localStorage.getItem('avt:v1:metrics') ?? '[]') as { name: string; ms: number }[]).filter((m) => m.name === 'interrupt_pause'));
    expect(timing.length).toBeGreaterThan(0);
    console.log(`voice detection to board paused: ${timing.map((m) => m.ms).join(', ')} ms`);
  } finally {
    await browser.close();
  }
});

test('denied microphone permission is reported by the real browser', async ({ browser }) => {
  const context = await browser.newContext({ permissions: [], baseURL: MOCK_URL });
  const page = await context.newPage();
  await withLearners(page, [{ grade: 'c2' }]);
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
  await page.goto('/classroom');
  await page.getByLabel('Stop when I speak').click();
  await expect(page.getByTestId('mic-message')).toContainText('The microphone is blocked');
  await expect(page.getByLabel('Stop when I speak')).not.toBeChecked();
  await context.close();
});
