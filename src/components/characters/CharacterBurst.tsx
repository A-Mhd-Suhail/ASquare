'use client';

import type { CSSProperties, ReactNode } from 'react';
import type { CharacterId } from '@/lib/characters/registry';

/** Each teacher's own small shapes: Pip's sparks, Momo's stickers, Astra's stars, Fern's leaves, Cosmo's planets. */
const SHAPES: Record<CharacterId, (i: number) => ReactNode> = {
  pip: (i) => (i % 2 ? <rect width="9" height="9" rx="2" fill="#1f6fd1" /> : <path d="M5 0 L6.5 3.5 L10 5 L6.5 6.5 L5 10 L3.5 6.5 L0 5 L3.5 3.5 Z" fill="#ffc93c" />),
  momo: (i) => [<circle key="c" cx="5" cy="5" r="5" fill="#ffc533" />, <rect key="r" width="10" height="6" rx="2" fill="#e5533d" transform="rotate(20 5 3)" />, <path key="s" d="M5 0 L6.2 3.6 L10 3.8 L7 6.2 L8 10 L5 7.8 L2 10 L3 6.2 L0 3.8 L3.8 3.6 Z" fill="#f08aa8" />][i % 3],
  astra: (i) => <path d="M5 0 L6.2 3.6 L10 3.8 L7 6.2 L8 10 L5 7.8 L2 10 L3 6.2 L0 3.8 L3.8 3.6 Z" fill={i % 2 ? '#19b8d6' : '#ffd23f'} />,
  fern: (i) => <path d="M0 10 Q2 0 10 0 Q8 8 0 10 Z" fill={i % 2 ? '#7cc99a' : '#2f6b3f'} />,
  cosmo: (i) => (i % 2
    ? <g><circle cx="6" cy="6" r="4" fill="#b9a6ff" /><ellipse cx="6" cy="6" rx="6" ry="1.8" fill="none" stroke="#5146c9" strokeWidth="1.2" /></g>
    : <path d="M5 0 L6 4 L10 5 L6 6 L5 10 L4 6 L0 5 L4 4 Z" fill="#ffd23f" />),
};

/**
 * A one-off burst, drawn over the teacher. Give it a new key to play it again. It is decoration
 * only (hidden from screen readers) and does nothing when the person prefers less motion.
 */
export function CharacterBurst({ id, count = 10 }: { id: CharacterId; count?: number }) {
  return (
    <div className="ch-burst" aria-hidden="true" data-testid="character-burst">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
        const reach = 70 + (i % 3) * 18;
        const style = { '--x': `${Math.round(Math.cos(angle) * reach)}px`, '--y': `${Math.round(Math.sin(angle) * reach * 0.8)}px`, '--r': `${(i % 2 ? 1 : -1) * 140}deg`, '--d': `${(i % 4) * 0.04}s` } as CSSProperties;
        return <svg key={i} width="14" height="14" viewBox="0 0 12 12" style={style}>{SHAPES[id](i)}</svg>;
      })}
    </div>
  );
}
