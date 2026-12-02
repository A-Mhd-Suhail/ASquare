import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ask, fastForward, open, withLearners } from '../e2e/helpers';
import { FIXTURES } from '../fixtures/lessons';
import { mockLessons } from './lesson-routes';

/** Measures the cost of the animations on a slowed processor. MOCKED lessons. */
test('animations stay light on a processor slowed four times', async ({ page, context }) => {
  test.setTimeout(240_000);
  await withLearners(page, [{ grade: 'c3' }]);
  await mockLessons(page);
  await page.addInitScript(() => {
    const w = window as unknown as { __long: number[]; __frames: number[] };
    w.__long = [];
    w.__frames = [];
    new PerformanceObserver((list) => { for (const e of list.getEntries()) w.__long.push(e.duration); }).observe({ entryTypes: ['longtask'] });
    let last = 0;
    const tick = (now: number) => {
      if (last && document.querySelector('[data-testid="classroom"][data-phase="teaching"]')) w.__frames.push(now - last);
      last = now;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const client = await context.newCDPSession(page);
  await client.send('Performance.enable');
  const heap = async () => {
    await client.send('HeapProfiler.collectGarbage');
    const { metrics } = await client.send('Performance.getMetrics');
    const get = (name: string) => metrics.find((m) => m.name === name)!.value;
    return { heapMB: Math.round(get('JSHeapUsedSize') / 104857.6) / 10, nodes: get('Nodes') };
  };

  const results: Record<string, unknown>[] = [];
  for (const id of ['plant-growth', 'rain', 'solar', 'noun', 'multiplication', 'habitat']) {
    const fixture = FIXTURES.find((f) => f.id === id)!;
    await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    await open(page, fixture.question);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.evaluate(() => { const w = window as unknown as { __long: number[]; __frames: number[] }; w.__long.length = 0; w.__frames.length = 0; });
    // The whole lesson plays at its own pace.
    await expect(page.getByTestId('classroom')).toHaveAttribute('data-phase', 'finished', { timeout: 60_000 });
    const seen = await page.evaluate(() => {
      const w = window as unknown as { __long: number[]; __frames: number[] };
      const sorted = [...w.__frames].sort((a, b) => a - b);
      return {
        frames: sorted.length,
        medianFrameMs: Math.round(sorted[Math.floor(sorted.length / 2)] * 10) / 10,
        p95FrameMs: Math.round(sorted[Math.floor(sorted.length * 0.95)] * 10) / 10,
        longTasks: w.__long.length,
        longestTaskMs: Math.round(Math.max(0, ...w.__long)),
        pictureNodes: document.querySelectorAll('[data-card] *').length,
      };
    });
    results.push({ lesson: id, ...seen });
  }
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  // Memory after many pictures in one page, then after a clean board.
  const before = await heap();
  await page.goto('/classroom');
  for (let round = 0; round < 3; round++) {
    for (const id of ['rain', 'solar', 'noun']) {
      const fixture = FIXTURES.find((f) => f.id === id)!;
      await ask(page, fixture.question);
      await expect(page.locator('[data-card]').last()).toBeAttached();
      await fastForward(page);
    }
    await page.getByRole('button', { name: 'New lesson' }).click();
    results.push({ memoryAfterRound: round + 1, ...(await heap()) });
  }
  writeFileSync('test-results/anim-performance.json', JSON.stringify({ throttle: '4x CPU', before, results }, null, 2));
});
