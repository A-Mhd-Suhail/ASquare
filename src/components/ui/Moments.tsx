'use client';

import type { CSSProperties } from 'react';

/*
 * Short celebrations of what just happened. They are drawn by CSS alone, never take a tap, and carry
 * no text nodes: what they say is already on the page for reading aloud. Give each a new key to replay it.
 */

const SPARKS = Array.from({ length: 14 }, (_, i) => ({ '--a': `${(360 / 14) * i}deg`, '--d': `${i % 2 ? 6.5 : 8.5}rem`, '--c': ['#ffd23f', '#53d38a', '#7cc4ff', '#ff8fab'][i % 4] }) as CSSProperties);

/** A big tick or cross the moment an answer is known. */
export function Verdict({ right, label }: { right: boolean; label: string }) {
  return (
    <div className="moment verdict" data-right={right} aria-hidden="true">
      {right && SPARKS.map((style, i) => <i key={i} className="spark" style={style} />)}
      <div className="verdict-disc" data-label={label}>
        <svg viewBox="0 0 100 100">
          <circle cx="50" cy="50" r="44" pathLength="1" />
          {right ? <path d="M28 52l15 15 30-34" pathLength="1" /> : <><path d="M34 34l32 32" pathLength="1" /><path d="M66 34L34 66" pathLength="1" /></>}
        </svg>
      </div>
    </div>
  );
}

/** The teacher says "yes" when a hand goes up, and "okay" when the question arrives. */
export function DoubtMoment({ say, question }: { say: string; question?: string }) {
  return (
    <div className="moment doubt-moment" aria-hidden="true">
      <div className="doubt-card">
        <span className="doubt-hand">✋</span>
        <span className="doubt-say" data-say={say} />
        {question && <span className="doubt-asked" data-q={question} />}
      </div>
    </div>
  );
}

/** A light passing over a paper while it is read. */
export function ScanOverlay() {
  return <span className="scan" aria-hidden="true"><i /></span>;
}
