import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { DEMO_ROLES } from '@/lib/institution';

export const metadata = { title: 'Demos' };

const GROUPS: [string, [string, string, string][]][] = [
  ['Inside a school or college', Object.entries(DEMO_ROLES).map(([id, label]) => [label, `/institution?demo=${id}`, 'A made-up school with a timetable, notes, attendance and reports.'])],
  ['Other portals', [
    ['My Study Room', '/demo/study', 'A sample of a student’s lessons, tests and progress.'],
    ['Recruiters', '/talent?demo=1', 'Made-up students with skills, certificates and projects.'],
    ['Investors', '/sponsor?demo=1', 'Made-up students an investor could support.'],
    ['Site admin', '/demo/admin', 'A sample of the owner’s checking screen. It cannot change anything.'],
  ]],
];

export default function DemoPage() {
  return (
    <>
      <SiteHeader plain title="Demos" />
      <main id="main" className="page space-y-7">
        <div><h1 className="text-3xl font-bold">Try any portal</h1><p className="mt-1 text-soft">One click, no password. Every name and number here is made up.</p></div>
        {GROUPS.map(([title, demos]) => (
          <section key={title} aria-label={title} className="space-y-3">
            <h2 className="text-xl font-bold">{title}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {demos.map(([name, href, about]) => (
                <li key={href} className="panel flex flex-col gap-3">
                  <h3 className="text-lg font-bold">{name}</h3>
                  <p className="text-soft">{about}</p>
                  <Link href={href} className="btn btn-primary mt-auto" aria-label={`Open the ${name} demo`}>Open demo</Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  );
}
