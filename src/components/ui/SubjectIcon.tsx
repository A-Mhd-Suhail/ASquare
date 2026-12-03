import type { SubjectId } from '@/lib/curriculum';

/** Simple drawn icons that take the colour of the theme (currentColor). Decorative: the subject name is always next to it. */
export function SubjectIcon({ id, className = 'h-8 w-8' }: { id: SubjectId; className?: string }) {
  const common = { viewBox: '0 0 32 32', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, className, 'aria-hidden': true, focusable: false };
  if (id === 'maths') {
    return (
      <svg {...common}>
        <path d="M6 9h8M10 5v8" />
        <path d="M19 9h8" />
        <path d="M6 21h8M6 26h8" />
        <path d="M19.5 19l6 6M25.5 19l-6 6" />
      </svg>
    );
  }
  if (id === 'evs') {
    return (
      <svg {...common}>
        <path d="M16 28V14" />
        <path d="M16 18c-6 0-9-3-9-8 6 0 9 3 9 8z" />
        <path d="M16 15c0-5 3-8 9-8 0 5-3 8-9 8z" />
        <circle cx="25" cy="8" r="3" />
      </svg>
    );
  }
  if (id === 'english') {
    return (
      <svg {...common}>
        <path d="M4 6h10a3 3 0 013 3v17a3 3 0 00-3-3H4z" />
        <path d="M28 6H18a1 1 0 00-1 1v19a3 3 0 013-3h8z" />
        <path d="M8 12h5M8 16h4" />
      </svg>
    );
  }
  return (
    <svg {...common}>
      <path d="M5 24L11 8l6 16M7.5 18h7" />
      <circle cx="24" cy="21" r="4" />
      <path d="M28 17v8" />
    </svg>
  );
}
