'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { ChooseTeacher } from '@/components/characters/ChooseTeacher';
import { GRADES } from '@/lib/grades';
import { StudentLogin } from './StudentLogin';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" aria-label="Nebula, home" className={`flex min-h-11 items-center gap-2.5 font-display text-xl font-bold tracking-tight ${light ? 'text-chalk' : 'text-ink'}`}>
      {/* A slate with a chalk N: the board is the brand. */}
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="8" fill="#14453b" />
        <path d="M9.5 22.5V9.5l13 13v-13" fill="none" stroke="#f5f8f2" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="7.5" r="2.1" fill="#f3c13a" />
      </svg>
      <span className="max-[22rem]:sr-only">Nebula</span>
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
/** Games, courses beyond school, and the student Club. */
const MORE_LINKS = [
  { href: '/play', label: 'Play' },
  { href: '/courses', label: 'Courses' },
  { href: '/club', label: 'Campus' },
];
/** For adults: present on every screen, but never the first thing a child taps. */
const GROWNUP_LINKS = [
  { href: '/settings', label: 'Settings' },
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
      <header className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 sm:gap-x-4 sm:px-6 sm:py-2.5 xl:gap-x-2 xl:px-4">
          <Logo />
          {/* One landmark for the whole bar: the child's four places first, the grown-up links quietly at its right end. */}
          <nav aria-label="Main" className="ml-2 hidden flex-1 items-center gap-1 md:flex xl:ml-0 xl:gap-0.5">
            {LINKS.map((link) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="nav-link lg:!px-2 xl:!px-1.5">
                {link.label}
              </Link>
            ))}
            {MORE_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="nav-link hidden !px-1.5 xl:inline-flex">{link.label}</Link>)}
            {GROWNUP_LINKS.map((link, i) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className={`grownup-link hidden xl:inline-flex xl:!px-1.5 ${i === 0 ? 'xl:ml-auto' : ''}`}>{link.label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-2 xl:ml-0 xl:gap-3 md:max-xl:ml-auto">
            {ready && profile && (
              <div className="flex items-center gap-1 sm:gap-2">
                <span className="hidden 2xl:block"><CharacterFigure id={teacher.id} className="h-9 w-auto" /></span>
                <label className="flex items-center gap-1.5">
                  <span className="sr-only">Who is learning</span>
                  <select className="field w-auto max-w-[8.75rem] max-[22rem]:max-w-[7rem] !min-h-11 !py-1 !pl-3 !pr-8 text-sm sm:max-w-none sm:text-base xl:max-w-[10.5rem] xl:text-sm" value={profile.id} onChange={(e) => select(e.target.value)} data-testid="profile-switcher">
                    {profiles.map((p) => <option key={p.id} value={p.id}>{p.nickname}, {GRADES[p.grade].label}</option>)}
                  </select>
                </label>
                {signedIn && <button type="button" className="grownup-link !px-1 !text-sm sm:!px-2 sm:!text-base" onClick={signOut}>Log out</button>}
              </div>
            )}
          </div>
        </div>
        {/* On phones and small tablets the child's four places move to the thumb bar below. */}
        <div className="flex items-center gap-1 border-t border-line px-2 xl:hidden">
          {/* On a phone the bottom bar is "Learning"; this row is the bar that holds About, Parent area and Settings. */}
          <nav aria-label="Main" className="flex w-full items-center justify-between overflow-x-auto md:hidden">
            {MORE_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="grownup-link !px-1.5 !text-[0.8125rem] !font-bold !text-pen">{link.label}</Link>)}
            {GROWNUP_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="grownup-link !px-1.5 !text-[0.8125rem]">{link.label}</Link>)}
          </nav>
          <nav aria-label="More" className="hidden flex-wrap items-center gap-0.5 md:flex">
            {MORE_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="grownup-link !font-bold !text-pen">{link.label}</Link>)}
            {GROWNUP_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="grownup-link !text-[0.8125rem]">{link.label}</Link>)}
          </nav>
        </div>
      </header>
      {/* The thumb bar: My learning, Test, Lessons and Progress stay one tap away on a phone. */}
      <nav aria-label="Learning" className="bottom-nav md:hidden">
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
