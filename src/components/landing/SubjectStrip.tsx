'use client';

import { useRef } from 'react';

/** The subjects in one sideways row, with arrows for people using a mouse. */
export function SubjectStrip({ children }: { children: React.ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const move = (way: number) => row.current?.scrollBy({ left: way * row.current.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  return (
    <div className="hm-strip">
      <button type="button" className="hm-arrow" data-side="left" aria-label="Earlier subjects" onClick={() => move(-1)}>‹</button>
      <ul ref={row} className="hm-tiles">{children}</ul>
      <button type="button" className="hm-arrow" data-side="right" aria-label="More subjects" onClick={() => move(1)}>›</button>
    </div>
  );
}
