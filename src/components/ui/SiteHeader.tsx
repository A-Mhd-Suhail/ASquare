'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { ChooseTeacher } from '@/components/characters/ChooseTeacher';
import { GRADES } from '@/lib/grades';
import { isDemo } from '@/lib/client/demo';
import { readSchoolLink } from '@/lib/client/school-link';
import { StudentLogin } from './StudentLogin';
import { HandToggle } from '@/components/hands/HandControl';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className={`flex min-h-11 items-center gap-2.5 font-display text-xl font-bold tracking-tight ${light ? 'text-chalk' : 'text-ink'}`}>
      {/* A slate with a chalk N: the board is the brand. */}
      <svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
        <rect x="1" y="1" width="30" height="30" rx="8" fill="#14453b" />
        <path d="M9.5 22.5V9.5l13 13v-13" fill="none" stroke="#f5f8f2" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="25" cy="7.5" r="2.1" fill="#f3c13a" />
      </svg>
      <span className="flex flex-col leading-none max-[22rem]:sr-only">
        <span>Nebula </span>
        <span className="mt-1 text-[0.7rem] font-semibold tracking-normal opacity-80">Super Intelligence</span>
      </span>
      <span className="sr-only">, home</span>
    </Link>
  );
}

/** Where a child goes. Each with a picture, so nothing has to be read first. */
const LINKS = [
  { href: '/dashboard', label: 'My learning', icon: 'M3 11.5 12 4l9 7.5M5.5 10v9.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V10M9.5 20.5v-5h5v5' },
  { href: '/test', label: 'Test', icon: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z' },
  { href: '/curriculum', label: 'Lessons', icon: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 0 4 23.5Zm0 0A2.5 2.5 0 0 0 6.5 8H20' },
  { href: '/progress', label: 'Progress', icon: 'M4 20h16M7 16v-5m5 5V7m5 9v-8' },
];
/** Games, courses beyond school, and the Globe: the Nebula Network. */
const MORE_LINKS = [
  { href: '/play', label: 'Play', icon: 'M8 5.5v13l11-6.5Z' },
  { href: '/courses', label: 'Courses', icon: 'm9 8-4 4 4 4m6-8 4 4-4 4' },
  { href: '/club', label: 'Globe', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.6 2.6 3.8 5.6 3.8 9S14.6 18.4 12 21c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3Z' },
];
/** For adults: kept in the account menu, so the bar stays calm. */
const GROWNUP_LINKS = [
  { href: '/settings', label: 'Settings' },
  { href: '/parent', label: 'Parent area' },
  { href: '/about', label: 'About' },
];

const Glyph = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

/** Who is logged in, and everything that is about them or for a grown-up. */
function AccountMenu() {
  const path = usePathname();
  const { profile, signOut } = useLearner();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (event: Event) => { if (menu.current?.open && (event instanceof KeyboardEvent ? event.key === 'Escape' : !menu.current.contains(event.target as Node))) menu.current.open = false; };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', close); };
  }, []);
  useEffect(() => { if (menu.current) menu.current.open = false; }, [path]);
  if (!profile) return null;
  return (
    <details ref={menu} className="bar-me">
      <summary title="Your account" data-testid="profile-switcher">
        <span className="bar-face" aria-hidden="true">{profile.avatar}</span>
        <span className="bar-who"><strong>{profile.nickname}<span className="sr-only">, </span></strong><small>{GRADES[profile.grade].label}</small></span>
        <Glyph d="m7 10 5 5 5-5" />
      </summary>
      <nav aria-label="Account" className="bar-drop">
        {GROWNUP_LINKS.map((link) => <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined}>{link.label}</Link>)}
        {isDemo(profile) && <Link href="/onboarding">Create account</Link>}
        <button type="button" onClick={signOut}>Log out</button>
      </nav>
    </details>
  );
}

/**
 * The student's bar shows only to a logged-in student on a student's page. Grown-up pages, sign-up and
 * pages with their own tabs (the Nebula Network) get a plain bar: where you are, and the way back.
 */
/** For a student who came in through their school login: back to School without logging in again. */
function SchoolSwitch() {
  const { profile } = useLearner();
  const [linked, setLinked] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the device's saved link after mounting.
  useEffect(() => { setLinked(Boolean(profile && readSchoolLink()?.profileId === profile.id)); }, [profile]);
  return linked ? <Link href="/institution?open=school" className="bar-back" data-testid="switch-school"><span>School</span></Link> : null;
}

export function SiteHeader({ plain, title }: { plain?: boolean; title?: string }) {
  const path = usePathname();
  const { profile, ready, signedIn } = useLearner();
  const here = Boolean(ready && profile && signedIn === profile.id);
  const tabs = here && !plain;
  // The thumb bar sits at the bottom of a phone screen: keep it clear of the page.
  useEffect(() => {
    if (!tabs) return;
    document.body.classList.add('has-bottom-nav');
    return () => document.body.classList.remove('has-bottom-nav');
  }, [tabs]);
  if (!tabs) {
    return (
      <header className="bar" data-plain>
        <div className="bar-row">
          <Logo />
          {title && <p className="bar-title">{title}</p>}
          <div className="bar-end">
            <Link href={here ? '/dashboard' : '/'} className="bar-back"><Glyph d="M19 12H5m6-6-6 6 6 6" /><span>{here ? 'Back to learning' : 'Home'}</span></Link>
            {here && <SchoolSwitch />}
            {here && <HandToggle />}
            {here && <AccountMenu />}
          </div>
        </div>
      </header>
    );
  }
  return (
    <>
      <header className="bar">
        <div className="bar-row">
          <Logo />
          <nav aria-label="Main" className="bar-nav">
            {[...LINKS, ...MORE_LINKS].map((link, i) => (
              <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} data-first={i < LINKS.length || undefined}>
                <Glyph d={link.icon} />{link.label}
              </Link>
            ))}
          </nav>
          <div className="bar-end flex items-center gap-1"><SchoolSwitch /><HandToggle /><AccountMenu /></div>
        </div>
      </header>
      {/* The thumb bar: My learning, Test, Lessons and Progress stay one tap away on a phone. */}
      <nav aria-label="Learning" className="bottom-nav md:hidden">
        <div className="bottom-nav-inner">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} aria-current={path === link.href ? 'page' : undefined} className="bottom-link">
              <Glyph d={link.icon} />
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
  const path = usePathname();
  if (bare && ready && profile && signedIn === profile.id) return <main id="main">{children}</main>;
  if (!bare && ready && profile && signedIn === profile.id && !profile.teacher) return <TeacherGate>{children}</TeacherGate>;
  // Nobody is logged in: the front door, on its own.
  if (ready && (!profile || signedIn !== profile.id)) return <StudentLogin />;
  return (
    <>
      <SiteHeader {...(path === '/club' ? { plain: true, title: 'Nebula Network' } : {})} />
      <main id="main" className="page">
        {problem && <p role="alert" className="panel mb-6 border-danger">{problem}</p>}
        {!ready ? <p role="status" className="text-soft">Loading your lessons…</p> : children}
      </main>
    </>
  );
}
