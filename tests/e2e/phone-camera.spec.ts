/**
 * Phone Camera: pairing, live picture, selection, capture and clean-up, between TWO separate browser
 * windows (a computer and a phone) in Chromium with FAKE cameras. This proves the pairing, signalling
 * and WebRTC wiring end to end. It does NOT prove a real Android phone on a different network works;
 * that needs a real device (see docs/PHONE-CAMERA-IMPLEMENTATION-REPORT.md).
 */
import path from 'node:path';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { withLearners } from './helpers';

test.use({
  permissions: ['camera'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${path.resolve('tests/fixtures/work-wrong.mjpeg')}`] },
});

async function computer(page: Page) {
  const [learner] = await withLearners(page, [{ grade: 'c3', nickname: 'Asha' }]);
  await page.addInitScript((id) => {
    const profiles = JSON.parse(localStorage.getItem('avt:v1:profiles')!) as { id: string; camera?: boolean }[];
    localStorage.setItem('avt:v1:profiles', JSON.stringify(profiles.map((p) => (p.id === id ? { ...p, camera: true } : p))));
  }, learner.id);
  await page.goto('/test/written/live');
}

async function qrLink(page: Page) {
  await page.getByRole('button', { name: /Connect Phone Camera/ }).click();
  const qr = page.getByTestId('phone-qr');
  await expect(qr).toBeVisible();
  return (await qr.getAttribute('data-link'))!;
}

async function phone(browser: Browser, baseURL: string) {
  const context = await browser.newContext({ baseURL, permissions: ['camera'], viewport: { width: 390, height: 800 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36' });
  return { context, page: await context.newPage() };
}

test('a phone pairs by QR, its live picture can be chosen, captured, and is switched off on disconnect', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  await computer(page);
  // Every connection message either side leaves for the other.
  const sent: { type: string; data: string }[] = [];
  const note = (p: Page) => p.on('request', (r) => { const body = r.url().endsWith('/api/phone-camera') ? r.postDataJSON() : null; if (body?.op === 'send') sent.push(body); });
  note(page);
  const link = await qrLink(page);
  await expect(page.getByTestId('phone-step-waiting')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByText('Open the camera on your phone.')).toBeVisible();
  await page.screenshot({ path: 'test-results/phone-camera-qr.png' });

  // The code is in the address after "#", so it is never sent to a server; it is removed once used.
  expect(link).toContain('/phone-camera#s=');
  expect(new URL(link).search).toBe('');
  const { context, page: mobile } = await phone(browser, baseURL!);
  note(mobile);
  await mobile.goto(link);
  await expect(mobile.getByTestId('phone-page')).toHaveAttribute('data-phase', 'ready');
  expect(mobile.url()).not.toContain('t=');
  await expect(page.getByTestId('phone-step-paired')).toHaveAttribute('aria-current', 'step');
  await expect(page.getByRole('button', { name: 'Start Camera' })).toBeVisible();
  await mobile.screenshot({ path: 'test-results/phone-camera-phone-ready.png' });
  // The computer says what is still to be done on the phone.
  await expect(page.getByTestId('phone-next')).toContainText('tap Start Camera on your phone');

  await mobile.getByRole('button', { name: 'Start Camera' }).click();
  await expect(mobile.getByTestId('phone-status')).toHaveText('Connected', { timeout: 30_000 });
  await expect(page.getByTestId('phone-step-ready')).toHaveAttribute('aria-current', 'step');
  await page.screenshot({ path: 'test-results/phone-camera-ready.png' });
  // Each side's addresses travel inside its one offer or answer. Sent separately, on the hosted site they
  // arrived before the offer and were thrown away, and the picture never came.
  expect(sent.map((s) => s.type).sort()).toEqual(['answer', 'offer']);
  for (const message of sent) expect(message.data).toContain('a=candidate');
  await page.getByRole('button', { name: 'Done' }).click();
  await mobile.screenshot({ path: 'test-results/phone-camera-phone-live.png' });

  // It is offered only now, next to the computer's own camera.
  const select = page.getByTestId('camera-select');
  // All three sources are listed; the Desk View camera is not on this test machine, so it is shown as not found.
  await expect(select.getByRole('radio', { name: /^MacBook Camera/ })).toHaveCount(1);
  await expect(select.getByRole('radio', { name: /Desk View/ })).toBeDisabled();
  await expect(select.getByRole('radio', { name: /^Phone Camera/ })).toBeEnabled();
  // The phone's picture is already showing, with a question on the board, without another press here.
  await expect(page.getByTestId('camera-on')).toHaveAttribute('data-source', 'phone');
  await expect(page.getByTestId('board-question')).toContainText('= ?');
  const playing = () => page.locator('video[aria-label="Live camera picture"]').evaluate((v: HTMLVideoElement) => ({ w: v.videoWidth, tracks: (v.srcObject as MediaStream | null)?.getVideoTracks().map((t) => t.readyState) }));
  await expect.poll(playing).toMatchObject({ tracks: ['live'] });
  await expect.poll(async () => (await playing()).w).toBeGreaterThan(100);
  await page.screenshot({ path: 'test-results/phone-camera-selected.png', fullPage: true });

  // Switching to this computer's camera and back keeps the phone connected.
  await page.getByTestId('camera-select').getByRole('radio', { name: /^MacBook Camera/ }).click();
  await expect(page.getByTestId('camera-on')).toHaveAttribute('data-source', 'device');
  await page.getByTestId('camera-select').getByRole('radio', { name: /^Phone Camera/ }).click();
  await expect(page.getByTestId('camera-on')).toHaveAttribute('data-source', 'phone');

  await expect.poll(async () => (await playing()).w).toBeGreaterThan(100);
  // The phone's picture is followed exactly like this computer's camera: the paper is found and outlined.
  await expect(page.getByTestId('paper-status')).toHaveAttribute('data-state', 'tracking', { timeout: 30_000 });
  // (Reading the page is covered by camera.spec.ts; it is not repeated here, so the two do not compete for this Mac's reader.)
  await expect(page.getByTestId('paper-outline')).toBeVisible();
  await expect(page.getByTestId('live-overlay')).toHaveAttribute('data-has-paper', 'true');
  // Stopping the camera leaves the phone connected.
  await page.getByRole('button', { name: 'Stop camera' }).click();
  await expect(page.getByTestId('phone-connected')).toBeVisible();
  await expect(page.getByTestId('camera-select').getByRole('radio', { name: /^Phone Camera/ })).toBeEnabled();

  // The phone turns the camera off: the stream stops and the option disappears.
  await mobile.getByRole('button', { name: 'Disconnect' }).click();
  await expect(mobile.getByTestId('phone-ended')).toBeVisible();
  expect(await mobile.evaluate(() => (document.querySelector('video')?.srcObject as MediaStream | null)?.getTracks().length ?? 0)).toBe(0);
  await expect(page.getByTestId('phone-connected')).toHaveCount(0, { timeout: 20_000 });
  await context.close();
});

test('a used or invalid code, and strangers, are refused', async ({ page, browser, baseURL }) => {
  await computer(page);
  const link = await qrLink(page);
  const a = await phone(browser, baseURL!);
  await a.page.goto(link);
  await expect(a.page.getByTestId('phone-page')).toHaveAttribute('data-phase', 'ready');
  // The same code on a second phone: already used.
  const b = await phone(browser, baseURL!);
  await b.page.goto(link);
  await expect(b.page.getByTestId('phone-invalid')).toBeVisible();
  await b.page.screenshot({ path: 'test-results/phone-camera-invalid.png' });
  // No code at all.
  await b.page.goto('/phone-camera');
  await expect(b.page.getByTestId('phone-invalid')).toBeVisible();
  // A stranger who knows the session address but not a secret.
  const id = new URL(link).hash.match(/s=([^&]+)/)![1];
  const guess = (op: string) => page.request.post('/api/phone-camera', { data: { op, id, secret: 'A'.repeat(43), after: 0, type: 'bye', data: '' } });
  for (const op of ['poll', 'send', 'close']) expect((await guess(op)).status()).toBe(403);
  expect((await page.request.post('/api/phone-camera', { data: { op: 'claim', id, token: 'A'.repeat(43) } })).status()).toBe(410);
  expect((await page.request.post('/api/phone-camera', { headers: { origin: 'https://evil.example' }, data: { op: 'create' } })).status()).toBe(403);
  await a.context.close(); await b.context.close();
});

test('refreshing the computer page or the phone page reconnects', async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000);
  await computer(page);
  const link = await qrLink(page);
  const { context, page: mobile } = await phone(browser, baseURL!);
  await mobile.goto(link);
  await mobile.getByRole('button', { name: 'Start Camera' }).click();
  await expect(mobile.getByTestId('phone-status')).toHaveText('Connected', { timeout: 30_000 });

  await page.reload();
  await expect(page.getByTestId('phone-connected')).toBeVisible();
  await expect(page.getByTestId('camera-select').getByRole('radio', { name: /^Phone Camera/ })).toBeEnabled({ timeout: 30_000 });

  // The phone's camera needs one new tap after its page reloads, then it is back on the computer.
  await mobile.reload();
  await expect(mobile.getByTestId('phone-page')).toHaveAttribute('data-phase', 'ready');
  await mobile.getByRole('button', { name: 'Start Camera' }).click();
  await expect(mobile.getByTestId('phone-status')).toHaveText('Connected', { timeout: 30_000 });
  await expect(page.getByTestId('camera-select').getByRole('radio', { name: /^Phone Camera/ })).toBeEnabled({ timeout: 30_000 });
  await context.close();
});

test('a phone page without a camera permission explains what to do', async ({ page, browser, baseURL }) => {
  await computer(page);
  const link = await qrLink(page);
  const context = await browser.newContext({ baseURL, viewport: { width: 390, height: 800 } });
  const mobile = await context.newPage();
  await mobile.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await mobile.goto(link);
  await mobile.getByRole('button', { name: 'Start Camera' }).click();
  await expect(mobile.getByTestId('phone-problem')).toContainText('not allowed');
  await expect(mobile.getByRole('button', { name: 'Start Camera' })).toBeVisible();
  await context.close();
});
