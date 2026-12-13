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
  const drawn: Partial<Record<SubjectId, string>> = {
    science: 'M12 4h8M13 4v9L6 26a2 2 0 002 3h16a2 2 0 002-3l-7-13V4M9.5 21h13',
    social: 'M16 4a12 12 0 100 24 12 12 0 000-24zM4 16h24M16 4c4 3.5 4 20.5 0 24M16 4c-4 3.5-4 20.5 0 24',
    physics: 'M16 14.5a1.5 1.5 0 100 3 1.5 1.5 0 000-3zM16 4c3.5 0 4 24 0 24s-3.5-24 0-24M5.6 10c1.8-3 22.6 9 20.8 12s-22.6-9-20.8-12M5.6 22c-1.8-3 19-15 20.8-12s-19 15-20.8 12',
    chemistry: 'M11 4h10M13 4v18a3 3 0 006 0V4M13 14h6',
    biology: 'M10 4c0 8 12 8 12 12S10 20 10 28M22 4c0 8-12 8-12 12s12 4 12 12M12 8h8M12 24h8M13 16h6',
    computer: 'M5 7h22v14H5zM2 26h28M13 11l-3 3 3 3M19 11l3 3-3 3',
    accountancy: 'M7 4h18v24H7zM11 9h10M11 15h2M15.5 15h1M19 15h2M11 20h2M15.5 20h1M19 20h2',
    business: 'M4 11h24v16H4zM12 11V6h8v5M4 18h24',
    economics: 'M5 4v23h23M9 21l6-7 4 4 8-10M22 8h5v5',
  };
  if (drawn[id]) return <svg {...common}><path d={drawn[id]} /></svg>;
  return (
    <svg {...common}>
      <path d="M5 24L11 8l6 16M7.5 18h7" />
      <circle cx="24" cy="21" r="4" />
      <path d="M28 17v8" />
    </svg>
  );
}
