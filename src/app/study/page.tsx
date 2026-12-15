import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata = { title: 'My Study Room' };

const WAYS = [
  { title: 'Open my room', about: 'Your lessons, tests and progress.', href: '/dashboard' },
  { title: 'Watch videos', about: 'Lessons with nothing to distract you.', href: '/watch' },
  { title: 'Try a demo', about: 'A sample room with a made-up student.', href: '/demo/study' },
];

/** What the home page's "My Study Room" box opens: the choice of where to go. */
export default function StudyPage() {
  return (
    <>
      <SiteHeader plain title="My Study Room" />
      <main id="main" className="page space-y-5">
        <h1 className="text-3xl font-bold">My Study Room</h1>
        <ul className="grid gap-3 sm:grid-cols-3">
          {WAYS.map((w) => (
            <li key={w.href}>
              <Link href={w.href} className="panel block h-full">
                <h2 className="text-lg font-bold">{w.title}</h2>
                <p className="mt-1 text-soft">{w.about}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
