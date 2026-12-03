'use client';

import { useEffect } from 'react';

/**
 * One pointer listener for the whole app. Cards, buttons and the landing page's frames glow and tilt
 * toward the pointer by reading two CSS variables. Skipped for touch screens and for people who ask
 * for less motion.
 */
export function Spotlight() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(hover: hover)').matches) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const target = (event.target as Element | null)?.closest<HTMLElement>('.panel, .stat, .card-link, .teacher-card, .glass');
        if (target) {
          const box = target.getBoundingClientRect();
          target.style.setProperty('--mx', `${event.clientX - box.left}px`);
          target.style.setProperty('--my', `${event.clientY - box.top}px`);
        }
        for (const tilt of document.querySelectorAll<HTMLElement>('.land-frame')) {
          const box = tilt.getBoundingClientRect();
          const x = (event.clientX - (box.left + box.width / 2)) / window.innerWidth;
          const y = (event.clientY - (box.top + box.height / 2)) / window.innerHeight;
          tilt.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`);
          tilt.style.setProperty('--rx', `${(-y * 6).toFixed(2)}deg`);
        }
      });
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => { window.removeEventListener('pointermove', move); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
