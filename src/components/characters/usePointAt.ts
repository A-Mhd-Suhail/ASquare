'use client';

import { useEffect, useState, type RefObject } from 'react';
import type { CharacterId } from '@/lib/characters/registry';
import { SHOULDER } from './figures';

/**
 * The screen angle from a character's pointing shoulder to an element on the page, for
 * CharacterFigure's "point". Null when there is nothing to point at. Follows scrolling and resizing.
 * "figure" holds the CharacterFigure's svg; "target" is found again whenever "key" changes.
 */
export function usePointAt(id: CharacterId, figure: RefObject<HTMLElement | null>, target: () => Element | null, key: string): number | null {
  const [angle, setAngle] = useState<number | null>(null);
  useEffect(() => {
    let frame = 0;
    const aim = () => {
      const svg = figure.current?.querySelector('svg')?.getBoundingClientRect();
      const box = target()?.getBoundingClientRect();
      if (!svg || !box || !box.width) return setAngle(null);
      const [sx, sy] = SHOULDER[id];
      const from = { x: svg.left + (sx / 200) * svg.width, y: svg.top + (sy / 300) * svg.height };
      const to = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
      setAngle((Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI);
    };
    const soon = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(aim); };
    soon();
    // Once more after any slide has finished, so the arm aims from where the teacher now stands.
    const settle = setTimeout(soon, 150);
    const late = setTimeout(soon, 750);
    window.addEventListener('scroll', soon, { passive: true, capture: true });
    window.addEventListener('resize', soon);
    return () => { cancelAnimationFrame(frame); clearTimeout(settle); clearTimeout(late); window.removeEventListener('scroll', soon, { capture: true }); window.removeEventListener('resize', soon); };
    // "target" is read fresh each time; "key" says when what it finds has changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, figure, key]);
  return angle;
}
