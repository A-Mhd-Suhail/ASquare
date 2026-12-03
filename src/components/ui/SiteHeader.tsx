'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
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
      {/* On a phone the mark alone is enough; the full name returns with the space for it. */}
      <span className="hidden min-[420px]:inline">AI Visual Teacher</span>
    </Link>
  );
}

/** Where a child goes. Four places, each with a picture, so nothing has to be read first. */
const LINKS = [
  { href: '/dashboard', label: 'My learning', icon: 'M3 11.5 12 4l9 7.5M5.5 10v9.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V10M9.5 20.5v-5h5v5' },
  { href: '/test', label: 'Test', icon: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z' },
  { href: '/curriculum', label: 'Lessons', icon: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 0 4 23.5Zm0 0A2.5 2.5 0 0 0 6.5 8H20' },
  { href: '/progress', label: 'Progress', icon: 'M4 20h16M7 16v-5m5 5V7m5 9v-8' },
];
/** For adults: present on every screen, but never the first thing a child taps. */
const GROWNUP_LINKS = [
  { href: '/parent', label: 'Parent area' },
  { href: '/about', label: 'About' },
];

export function SiteHeader() {
  const path = usePathname();
  const { profiles, profile, select, ready, signedIn, signOut } = useLearner();
  const teacher = useTeacher();
  // The thumb bar sits at the bottom of a phone screen: keep it clear of the page.
  useEffect(() => {
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, []);
  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:gap-x-4 sm:px-6">
          <Logo />
          <nav aria-label="Main" className="ml-2 hidden gap-1 md:flex">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="nav-link">
                {link.label}
              </Link>
            ))}
          </nav>
          {/* All the adult things sit together at the right, so the child's places keep the left to themselves. */}
          <div className="ml-auto flex items-center gap-2 lg:gap-3">
            <nav aria-label="For grown-ups" className="hidden items-center gap-0.5 lg:flex">
              {GROWNUP_LINKS.map((link) => <Link key={link.href} href={link.href} className="grownup-link">{link.label}</Link>)}
            </nav>
            {ready && profile && (
              <div className="flex items-center gap-2">
                <CharacterFigure id={teacher.id} className="h-9 w-auto" />
                <label className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="text-2xl">{profile.avatar}</span>
                  <span className="sr-only">Who is learning</span>
                  <select className="field w-auto max-w-[8.5rem] !min-h-11 !px-2 !py-1 text-sm sm:max-w-none sm:!px-3.5 sm:text-base" value={profile.id} onChange={(e) => select(e.target.value)} data-testid="profile-switcher">
                    {profiles.map((p) => <option key={p.id} value={p.id}>{p.nickname}, {GRADES[p.grade].label}</option>)}
                  </select>
                </label>
                {signedIn && <button type="button" className="link inline-flex min-h-11 items-center whitespace-nowrap" onClick={signOut}>Log out</button>}
              </div>
            )}
          </div>
        </div>
        {/* On phones and small tablets the child's four places move to the thumb bar below. */}
        <div className="flex items-center justify-between gap-1 border-t border-line px-2 pb-1 pt-0.5 md:hidden">
          <nav aria-label="For grown-ups" className="flex items-center gap-0.5">
            {GROWNUP_LINKS.map((link) => <Link key={link.href} href={link.href} className="grownup-link !text-[0.8125rem]">{link.label}</Link>)}
          </nav>
          {ready && profile && (
            <Link href="/settings" aria-label="Settings" className="btn-tool !px-2">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v2.4M12 18.8v2.4M4.2 4.2l1.7 1.7M18.1 18.1l1.7 1.7M2.8 12h2.4M18.8 12h2.4M4.2 19.8l1.7-1.7M18.1 5.9l1.7-1.7" /></svg>
            </Link>
          )}
        </div>
      </header>
      {/* The thumb bar: My learning, Test, Lessons and Progress stay one tap away on a phone. */}
      <nav aria-label="Main" className="bottom-nav md:hidden">
        <div className="bottom-nav-inner">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="bottom-link">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={link.icon} /></svg>
              {link.label}
            </Link>
          ))}
        </div>
      </nav>
    </>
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
            <Link href="/onboarding" className="btn btn-sun btn-big mt-5">Set up a learner</Link>
          </div>
        )}
      </main>
    </>
  );
}
