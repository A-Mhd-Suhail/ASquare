import type { Page } from '@playwright/test';
import { FIXTURES, stepsOf } from '../fixtures/lessons';

/** Answers fixture questions with MOCKED lessons in the browser; everything else reaches the app's server. */
export async function mockLessons(page: Page) {
  await page.route('**/api/teach', async (route) => {
    const { message } = route.request().postDataJSON() as { message: string };
    const fixture = FIXTURES.find((item) => item.question === message);
    if (!fixture) return route.continue();
    const events = [
      { type: 'meta', source: 'ai', title: fixture.question },
      ...stepsOf(fixture).map((step) => ({ type: 'step', step })),
      { type: 'done', timing: { totalMs: 1 } },
    ];
    await route.fulfill({ contentType: 'application/x-ndjson', body: events.map((e) => JSON.stringify(e)).join('\n') + '\n' });
  });
}
