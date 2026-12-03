'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { ChooseTeacher } from '@/components/characters/ChooseTeacher';
import { GRADES } from '@/lib/grades';
import { StudentLogin } from './StudentLogin';

export function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2 font-display text-lg font-bold text-ink">
      <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
        <rect x="1" y="3" width="30" height="24" rx="5" style={{ fill: 'var(--hero)', stroke: 'var(--line)' }} strokeWidth="2.5" />
        <path d="M8 21 L13 9 L18 21 M10 17 H16" style={{ stroke: 'var(--hero-ink)' }} strokeWidth="2.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23" cy="19" r="3" style={{ fill: 'var(--marigold)' }} />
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
  { href: '/settings', label: 'Settings' },
  { href: '/parent', label: 'Parent area' },
  { href: '/about', label: 'About' },
];

export function SiteHeader() {
  const path = usePathname();
  const { profiles, profile, select, ready, signedIn, signOut } = useLearner();
  const teacher = useTeacher();
  return (
    <header className="border-b-2 border-line bg-surface">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-5 gap-y-1 px-4 py-2 sm:px-6">
        <Logo />
        <nav aria-label="Main" className="order-3 flex w-full flex-wrap gap-x-0.5 gap-y-0 sm:order-none sm:w-auto sm:gap-1">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined}
              className="inline-flex min-h-11 items-center whitespace-nowrap rounded-[var(--radius-btn)] px-3 text-soft hover:bg-paper hover:text-ink aria-[current=page]:bg-marigold-soft aria-[current=page]:font-bold aria-[current=page]:text-ink aria-[current=page]:underline aria-[current=page]:decoration-2 aria-[current=page]:underline-offset-4">
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto">
          {ready && profile && (
            <div className="flex items-center gap-2">
              <CharacterFigure id={teacher.id} className="h-9 w-auto" />
              <label className="flex items-center gap-2">
                <span aria-hidden="true" className="text-2xl">{profile.avatar}</span>
                <span className="sr-only">Who is learning</span>
                <select className="field w-auto max-w-[11rem] sm:max-w-none" value={profile.id} onChange={(e) => select(e.target.value)} data-testid="profile-switcher">
                  {profiles.map((p) => <option key={p.id} value={p.id}>{p.nickname}, {GRADES[p.grade].label}</option>)}
                </select>
              </label>
              {signedIn && <button type="button" className="link inline-flex min-h-11 items-center whitespace-nowrap" onClick={signOut}>Log out</button>}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

/**
 * A student who has never chosen a cartoon teacher (everyone set up before teachers existed)
 * chooses once, on whatever student page they open first; then that page carries on.
 */
export function TeacherGate({ children }: { children: React.ReactNode }) {
  const { profile } = useLearner();
  const { chosen, choose } = useTeacher();
  if (!profile || chosen) return <>{children}</>;
  return <main id="main"><ChooseTeacher profile={profile} mode="first" onConfirm={choose} /></main>;
}

/** A page that needs to know which child is learning. "bare" pages draw their own full screen. */
export function LearnerPage({ children, bare = false }: { children: React.ReactNode; bare?: boolean }) {
  const { ready, profile, problem, signedIn } = useLearner();
  if (bare && ready && profile && signedIn === profile.id) return <main id="main">{children}</main>;
  if (!bare && ready && profile && signedIn === profile.id && !profile.teacher) return <TeacherGate>{children}</TeacherGate>;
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
