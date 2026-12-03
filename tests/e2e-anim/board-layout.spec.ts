import { expect, test, type Page } from '@playwright/test';
import { ask, fastForward, open, withLearners } from '../e2e/helpers';
import { FIXTURES } from '../fixtures/lessons';
import type { GradeId } from '../../src/lib/grades';
import { mockLessons } from './lesson-routes';

/**
 * Layout checks for the green board at phone, tablet and desktop sizes. The AI is the labelled mock
 * or hand written fixtures. Pictures are saved to docs/screenshots/boards.
 */
const SIZES = [
  { name: 'phone', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 },
] as const;

const fixture = (id: string) => FIXTURES.find((f) => f.id === id)!.question;
const LESSONS: { id: string; grade: GradeId; question: string; doubt?: string }[] = [
  { id: 'addition', grade: 'c1', question: 'What is 5 + 3?', doubt: 'What is 2 + 2?' },
  { id: 'letters', grade: 'lkg', question: 'Teach me A, B, C.' },
  { id: 'shapes', grade: 'c1', question: 'Teach me shapes' },
  { id: 'fractions', grade: 'c2', question: 'Teach me fractions' },
  { id: 'place-value', grade: 'c2', question: 'Teach me place value' },
  { id: 'multiplication', grade: 'c2', question: fixture('multiplication') },
  { id: 'subtract', grade: 'c2', question: fixture('subtract') },
  { id: 'division', grade: 'c3', question: fixture('division') },
  { id: 'angles', grade: 'c5', question: fixture('angles') },
  { id: 'noun', grade: 'c1', question: fixture('noun') },
  { id: 'plant-growth', grade: 'c2', question: fixture('plant-growth') },
  { id: 'rain', grade: 'c3', question: fixture('rain') },
  { id: 'solar', grade: 'c4', question: fixture('solar') },
  { id: 'food-chain', grade: 'c4', question: fixture('food-chain') },
];

/** The smallest label, in screen pixels, in a labelled diagram squeezed onto a phone. */
const FLOOR_PHONE_DRAWING = 9;

interface Box { l: number; t: number; r: number; b: number }

async function measure(page: Page) {
  return page.evaluate((phoneFloor) => {
    const board = document.querySelector<HTMLElement>('[data-testid=board]')!;
    const sections = [...board.querySelectorAll<HTMLElement>('[data-section]')];
    const active = board.querySelector<HTMLElement>('[data-section][data-active]') ?? sections[sections.length - 1];
    const box = (e: Element): Box => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom }; };
    const out: { overflow: string[]; overlaps: string[]; small: string[]; teacher: string[]; view: string[] } = { overflow: [], overlaps: [], small: [], teacher: [], view: [] };
    const label = (e: Element) => e.getAttribute('data-element') ?? e.getAttribute('data-style') ?? e.getAttribute('data-kind') ?? e.tagName;

    // Horizontal overflow: the board scrolls sideways, or part of a section lies outside it.
    const bb = box(board);
    if (board.scrollWidth > board.clientWidth + 2) out.overflow.push(`board scrollWidth ${board.scrollWidth} > clientWidth ${board.clientWidth}`);
    for (const e of active.querySelectorAll<HTMLElement>('[data-element], [data-card]')) {
      const b = box(e);
      if (b.r > bb.r + 2 || b.l < bb.l - 2) out.overflow.push(`${label(e)} ${Math.round(b.l)}..${Math.round(b.r)} outside board ${Math.round(bb.l)}..${Math.round(bb.r)}`);
    }

    // Overlap between unrelated drawings of one section.
    const items = [...active.querySelectorAll<HTMLElement>('[data-element], [data-card]')].filter((e) => { const b = box(e); return b.r - b.l > 4 && b.b - b.t > 4; });
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      if (items[i].contains(items[j]) || items[j].contains(items[i])) continue;
      const a = box(items[i]); const b = box(items[j]);
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l); const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 6 && h > 6) out.overlaps.push(`${label(items[i])} x ${label(items[j])} ${Math.round(w)}x${Math.round(h)}`);
    }

    // Text should be readable: HTML text by font size, SVG text by its size on screen.
    for (const e of active.querySelectorAll('text, p, span, h2, h3, li, figcaption, label')) {
      if (e.closest('[aria-hidden=true]') || !(e.textContent ?? '').trim()) continue;
      if (e.tagName !== 'text' && e.children.length) continue;
      const r = e.getBoundingClientRect(); if (r.width === 0 || r.height === 0) continue;
      let px = parseFloat(getComputedStyle(e).fontSize);
      if (e.tagName === 'text') { const m = (e as SVGGraphicsElement).getScreenCTM(); if (m) px *= Math.hypot(m.a, m.b); }
      // Drawings on a phone are scaled to the narrow board, so their labels get a lower floor than written text.
      const floor = e.tagName === 'text' && innerWidth < 640 ? phoneFloor : 14;
      if (px < floor) out.small.push(`"${(e.textContent ?? '').trim().slice(0, 20)}" ${px.toFixed(1)}px`);
    }

    // The teacher never covers lesson content and is wholly on screen.
    const teacher = document.querySelector('[data-testid=teacher]');
    if (teacher) {
      const tb = box(teacher);
      for (const e of board.querySelectorAll('[data-section]')) {
        // Only the part of the section that can be seen on the board counts: the rest is scrolled away.
        const raw = box(e); const c = { l: Math.max(raw.l, bb.l), t: Math.max(raw.t, bb.t), r: Math.min(raw.r, bb.r), b: Math.min(raw.b, bb.b) };
        const w = Math.min(tb.r, c.r) - Math.max(tb.l, c.l); const h = Math.min(tb.b, c.b) - Math.max(tb.t, c.t);
        if (w > 2 && h > 2) out.teacher.push(`teacher meets section ${e.getAttribute('data-section')} (${Math.round(w)}x${Math.round(h)})`);
      }
      const svg = teacher.querySelector('svg');
      if (svg) {
        const s = box(svg);
        if (s.l < -1 || s.t < -1 || s.r > innerWidth + 1 || s.b > innerHeight + 1) out.view.push(`teacher figure ${Math.round(s.l)},${Math.round(s.t)}..${Math.round(s.r)},${Math.round(s.b)} outside ${innerWidth}x${innerHeight}`);
      }
    }
    return out;
  }, FLOOR_PHONE_DRAWING);
}

for (const size of SIZES) {
  test.describe(size.name, () => {
    test.use({ viewport: { width: size.width, height: size.height } });
    for (const lesson of LESSONS) {
      test(`${lesson.id} board layout`, async ({ page }) => {
        await withLearners(page, [{ grade: lesson.grade }]);
        await mockLessons(page);
        await open(page, lesson.question);
        await fastForward(page);
        if (lesson.doubt) {
          await ask(page, lesson.doubt);
          await expect(page.locator('[data-section][data-kind="doubt"]')).toBeVisible();
          await fastForward(page);
        }
        await page.waitForTimeout(1200);
        const found = await measure(page);
        await page.screenshot({ path: `docs/screenshots/boards/${lesson.id}-${size.name}.png` });
        const problems = Object.entries(found).flatMap(([kind, list]) => list.map((m) => `${kind}: ${m}`));
        expect(problems, problems.join('\n')).toEqual([]);
      });
    }
  });
}
