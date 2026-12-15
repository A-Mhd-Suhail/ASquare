import Link from 'next/link';
import { subjectTint, subjectWash } from '@/lib/subject-tint';

/**
 * The four portals, first on the home page. Each is one box and nothing else: login, registering and demos
 * are chosen inside.
 */
const PORTALS = [
  { title: 'Institution', href: '/institution', tone: 'maths', icon: 'M3 10l9-6 9 6M5 9v11h14V9M10 20v-5h4v5' },
  { title: 'My Study Room', href: '/dashboard', tone: 'evs', icon: 'M2 9l10-5 10 5-10 5L2 9ZM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5' },
  { title: 'Recruiters', href: '/talent', tone: 'english', icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16' },
  { title: 'Investors', href: '/sponsor', tone: 'literacy', icon: 'M12 20s-8-4.6-8-10a4.3 4.3 0 0 1 8-2.3A4.3 4.3 0 0 1 20 10c0 5.4-8 10-8 10Z' },
] as const;

export function Portals() {
  return (
    <section aria-labelledby="portals" className="lp-wrap hm-portals">
      <h2 id="portals" className="hm-title">Choose your portal</h2>
      <ul className="hm-ways-grid mt-5">
        {PORTALS.map((p) => (
          <li key={p.title} className="flex">
            <Link href={p.href} className="hm-way hm-portal">
              <span className="hm-icon" style={{ background: subjectWash(p.tone), color: subjectTint(p.tone) }}><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg></span>
              <h3>{p.title}</h3>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
