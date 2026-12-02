'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLearner } from '@/lib/client/learner';
import { GRADES } from '@/lib/grades';
import { StudentLogin } from './StudentLogin';

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-lg font-bold text-ink">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect x="1" y="3" width="30" height="24" rx="5" fill="#14453b" stroke="#b98250" strokeWidth="2.5" />
        <path d="M8 21 L13 9 L18 21 M10 17 H16" stroke="#ffe07a" strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23" cy="19" r="3" fill="#9edbff" />
      </svg>
      AI Visual Teacher
    </Link>
  );
}

const LINKS = [
  { href: '/dashboard', label: 'My learning' },
  { href: '/test', label: 'Test' },
  { href: '/curriculum', label: 'Lessons' },
  { href: '/progress', label: 'Progress' },
  { href: '/parent', label: 'Parent area' },
  { href: '/about', label: 'About' },
];

export function SiteHeader() {
  const path = usePathname();
  const { profiles, profile, select, ready, signedIn, signOut } = useLearner();
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="order-3 flex w-full flex-wrap gap-1 sm:order-none sm:w-auto">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined}
              className="whitespace-nowrap rounded-lg px-3 py-2 text-soft hover:text-ink aria-[current=page]:bg-marigold-soft aria-[current=page]:font-bold aria-[current=page]:text-ink">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          {ready && profile && (
            <div className="flex items-center gap-2">
              <label className="flex items-center gap-2">
                <span aria-hidden="true" className="text-2xl">{profile.avatar}</span>
                <span className="sr-only">Who is learning</span>
                <select className="field w-auto" value={profile.id} onChange={(e) => select(e.target.value)} data-testid="profile-switcher">
                  {profiles.map((p) => <option key={p.id} value={p.id}>{p.nickname}, {GRADES[p.grade].label}</option>)}
                </select>
              </label>
              {signedIn && <button type="button" className="link whitespace-nowrap text-sm" onClick={signOut}>Log out</button>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/** A page that needs to know which child is learning. */
export function LearnerPage({ children }: { children: React.ReactNode }) {
  const { ready, profile, problem, signedIn } = useLearner();
  return (
    <>
      <SiteHeader />
      <main id="main" className="page">
        {problem && <p role="alert" className="panel mb-6 border-danger">{problem}</p>}
        {!ready ? <p role="status" className="text-soft">Loading your lessons…</p> : profile ? (signedIn === profile.id ? children : <StudentLogin />) : (
          <div className="panel mx-auto max-w-xl text-center">
            <h1 className="text-2xl font-bold">Who is learning?</h1>
            <p className="mt-2 text-soft">A parent or guardian can set up a child in about a minute.</p>
            <Link href="/onboarding" className="btn btn-sun mt-5">Set up a learner</Link>
          </div>
        )}
      </main>
    </>
  );
}
