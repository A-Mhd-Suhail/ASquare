import Link from 'next/link';

/**
 * The portal chooser at the top of the home page: four framed slates for the main portals, and the parent
 * portal and admin on the ledge below. Each slate's picture is drawn in chalk strokes.
 */
const PORTALS = [
  {
    id: 'institution', title: 'Institution', line: 'Schools, colleges and coaching centres. Timetable, notes, attendance and class reports.',
    links: [{ href: '/institution', label: 'Institution login' }, { href: '/institution?register=1', label: 'Register an institution' }],
    art: 'M6 26V13l12-7 12 7v13M10 26v-8h5v8M21 26v-8h5v8M4 26h28M18 10v4',
  },
  {
    id: 'student', title: 'Student', line: 'Learn with the AI teacher, take tests, play, and build your Skill Locker on Campus.',
    links: [{ href: '/dashboard', label: 'Start learning' }, { href: '/institution', label: 'My school login' }, { href: '/watch', label: 'Watch lessons' }],
    art: 'M5 12l13-6 13 6-13 6-13-6ZM10 15v6c0 2 4 4 8 4s8-2 8-4v-6M31 12v8',
  },
  {
    id: 'recruiter', title: 'Recruiters and companies', line: 'Verified companies post roles and meet students by skills, certificates and projects.',
    links: [{ href: '/talent', label: 'Open Talent Hub' }],
    art: 'M6 12h24v14H6zM13 12V8h10v4M6 18h24M17 18v3h2v-3',
  },
  {
    id: 'sponsor', title: 'Sponsors and investors', line: 'Verified sponsors support students with fees, devices or mentoring. Parents decide.',
    links: [{ href: '/sponsor', label: 'Open Sponsors' }],
    art: 'M18 28s-11-6.5-11-14a6 6 0 0 1 11-3.3A6 6 0 0 1 29 14c0 7.5-11 14-11 14ZM14 15h8M18 11v8',
  },
] as const;

export function Portals() {
  return (
    <section aria-labelledby="portals" className="pt-band">
      <div className="lp-wrap">
        <h2 id="portals" className="pt-title">Choose your portal</h2>
        <ul className="pt-grid">
          {PORTALS.map((p) => (
            <li key={p.id} className="pt-slate" data-portal={p.id}>
              <svg className="pt-art" viewBox="0 0 36 32" aria-hidden="true"><path d={p.art} /></svg>
              <h3>{p.title}</h3>
              <p>{p.line}</p>
              <div className="pt-links">
                {p.links.map((l, i) => <Link key={l.href} href={l.href} className={i === 0 ? 'pt-go' : 'pt-alt'}>{l.label}</Link>)}
              </div>
            </li>
          ))}
        </ul>
        <nav aria-label="Parents and admin" className="pt-ledge">
          <Link href="/parent" className="pt-small"><strong>Parent portal</strong><span>Your child’s progress, school reports and permissions</span></Link>
          <Link href="/admin" className="pt-small"><strong>Admin</strong><span>For the people who run this site</span></Link>
        </nav>
      </div>
    </section>
  );
}
