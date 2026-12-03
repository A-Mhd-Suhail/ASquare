'use client';

import { useEffect } from 'react';

/**
 * One pointer listener for the whole app. Cards glow under the pointer by reading two CSS variables. Skipped for touch screens and for people who ask
 * for less motion.
 */
export function Spotlight() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(hover: hover)').matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = (event.target as Element | null)?.closest<HTMLElement>('.panel, .stat, .card-link, .teacher-card, .lp-card');
        if (target) {
          const box = target.getBoundingClientRect();
          target.style.setProperty('--mx', `${event.clientX - box.left}px`);
          target.style.setProperty('--my', `${event.clientY - box.top}px`);
        }
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
