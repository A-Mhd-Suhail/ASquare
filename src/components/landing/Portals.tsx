import Link from 'next/link';
import { subjectTint, subjectWash } from '@/lib/subject-tint';

/** The four portals, as small cards the same size as the "ways to learn" cards above them. */
const PORTALS = [
  {
    title: 'Institution', tone: 'maths',
    links: [{ href: '/institution', label: 'Log in' }, { href: '/institution?register=1', label: 'Register' }, { href: '/institution?demo=hm', label: 'Demo' }],
    icon: 'M3 10l9-6 9 6M5 9v11h14V9M10 20v-5h4v5',
  },
  {
    title: 'My Study Room', tone: 'evs',
    links: [{ href: '/dashboard', label: 'Open' }, { href: '/watch', label: 'Videos' }, { href: '/demo/study', label: 'Demo' }],
    icon: 'M2 9l10-5 10 5-10 5L2 9ZM6 11v5c0 1.5 3 3 6 3s6-1.5 6-3v-5',
  },
  {
    title: 'Recruiters', tone: 'english',
    links: [{ href: '/talent', label: 'Talent Hub' }, { href: '/talent?demo=1', label: 'Demo' }],
    icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
  },
  {
    title: 'Sponsors', tone: 'literacy',
    links: [{ href: '/sponsor', label: 'Open' }, { href: '/sponsor?demo=1', label: 'Demo' }],
    icon: 'M12 20s-8-4.6-8-10a4.3 4.3 0 0 1 8-2.3A4.3 4.3 0 0 1 20 10c0 5.4-8 10-8 10Z',
  },
] as const;

export function Portals() {
  return (
    <section aria-labelledby="portals" className="lp-wrap hm-portals">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <h2 id="portals" className="hm-title">Choose your portal</h2>
        <Link href="/demo" className="grownup-link !min-h-11 inline-flex items-center font-bold">Try every demo</Link>
      </div>
      <ul className="hm-ways-grid mt-5">
        {PORTALS.map((p) => (
          <li key={p.title} className="hm-way hm-portal">
            <span className="hm-way-top">
              <span className="hm-icon" style={{ background: subjectWash(p.tone), color: subjectTint(p.tone) }}><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p.icon} /></svg></span>
              <h3>{p.title}</h3>
            </span>
            <span className="hm-portal-links">
              {p.links.map((l) => <Link key={l.href} href={l.href} className="hm-way-go" aria-label={`${p.title}: ${l.label}`}>{l.label}</Link>)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
