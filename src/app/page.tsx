import Link from 'next/link';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { CHARACTER_IDS, CHARACTERS } from '@/lib/characters/registry';
import { Logo } from '@/components/ui/SiteHeader';
import { CLASS_IDS, GRADES } from '@/lib/grades';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { SubjectStrip } from '@/components/landing/SubjectStrip';
import { SUBJECT_IDS } from '@/lib/curriculum/types';
import { SUBJECT_TITLES } from '@/lib/curriculum';
import { subjectTint, subjectWash } from '@/lib/subject-tint';
import './landing.css';

const MOMENTS = [
  { say: 'Nebula teaches', board: '4 + 3 = ?', note: 'She speaks and draws, one small step at a time.' },
  { say: 'You ask why', board: 'Why?', note: 'Press the button. The board freezes on the spot.' },
  { say: 'She answers', board: 'Your question gets its own space beside the lesson.', note: 'Nothing is erased and nothing is lost.' },
  { say: 'The lesson goes on', board: '4 + 3 = 7', note: 'It carries on from the exact word you stopped at.' },
];

const WAYS = [
  { title: 'Learn', href: '/dashboard', go: 'Start a lesson', tone: 'maths', icon: 'M4 5.5C4 4.7 4.7 4 5.5 4H11v15H5.5C4.7 19 4 18.3 4 17.5v-12ZM20 5.5c0-.8-.7-1.5-1.5-1.5H13v15h5.5c.8 0 1.5-.7 1.5-1.5v-12Z' },
  { title: 'Lessons', href: '/curriculum', go: 'See every lesson', tone: 'evs', icon: 'M5 6h14M5 12h14M5 18h9' },
  { title: 'Tests', href: '/test', go: 'Take a test', tone: 'english', icon: 'M9 4h6l1 2h3v14H5V6h3l1-2ZM9 13l2 2 4-4' },
  { title: 'Written work', href: '/test/written', go: 'Check my work', tone: 'literacy', icon: 'M4 20l4-1L19 8l-3-3L5 16l-1 4ZM14 7l3 3' },
];

const PROMISES = [
  'We ask for a nickname and a class. Nothing else.',
  'No advertisements and no tracking.',
  'Voice recordings and camera pictures are never saved.',
  'Grown-ups choose whether the microphone and camera are used, set spending limits and can delete everything.',
];

const Tick = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-0.5 shrink-0 text-leaf"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

export default function Home() {
  return (
    <div className="lp">
      <header>
      <div className="hm-id">
        <div className="lp-wrap hm-id-row">
          <Logo />
          <p className="hm-id-note"><strong>An AI teacher on a living chalkboard</strong>Pre-KG to Class 12</p>
          <p className="hm-langs"><span lang="en">English</span><span aria-hidden="true">·</span><span lang="ta">தமிழ்</span><span aria-hidden="true">·</span><span lang="te">తెలుగు</span></p>
        </div>
      </div>
      <div className="hm-nav">
        <div className="lp-wrap hm-nav-row">
          <nav aria-label="Main" className="hm-nav-links">
            <Link href="/" aria-current="page">Home</Link>
            <Link href="/about">About</Link>
            <Link href="/privacy" className="hm-opt">Privacy</Link>
            <Link href="/parent" className="hm-opt">Parent area</Link>
          </nav>
          <Link href="/dashboard" className="btn btn-primary !min-h-11 whitespace-nowrap">Start learning</Link>
        </div>
      </div>
      </header>

      <main id="main">
        <nav aria-label="Who is using Nebula" className="lp-wrap hm-doors">
          <Link href="/dashboard" className="hm-door" data-door="student"><span aria-hidden="true">🎒</span><span><strong>I am a student</strong>Log in and learn</span></Link>
          <Link href="/parent" className="hm-door" data-door="parent"><span aria-hidden="true">👨‍👩‍👧</span><span><strong>I am a parent</strong>Open the parent portal</span></Link>
          <Link href="/talent" className="hm-door" data-door="talent"><span aria-hidden="true">🚀</span><span><strong>I am a recruiter</strong>Nebula Talent Hub</span></Link>
        </nav>

        <section aria-label="Ways to learn" className="hm-ways">
          <div className="lp-wrap hm-ways-grid">
            {WAYS.map((w) => (
              <Link key={w.title} href={w.href} className="hm-way">
                <span className="hm-way-top">
                  <span className="hm-icon" style={{ background: subjectWash(w.tone), color: subjectTint(w.tone) }}><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={w.icon} /></svg></span>
                  <h2>{w.title}</h2>
                </span>
                <span className="hm-way-go">{w.go}<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></span>
              </Link>
            ))}
          </div>
        </section>

        <section aria-labelledby="subjects" className="lp-wrap hm-subjects">
          <h2 id="subjects">Browse by Subject</h2>
          <SubjectStrip>
            {SUBJECT_IDS.map((id) => (
              <li key={id}>
                <Link href={`/curriculum?subject=${id}`} className="hm-tile">
                  <span className="hm-icon" style={{ background: subjectWash(id), color: subjectTint(id) }}><SubjectIcon id={id} className="h-8 w-8" /></span>
                  {SUBJECT_TITLES[id]}
                </Link>
              </li>
            ))}
          </SubjectStrip>
          <div className="hm-more"><Link href="/curriculum" className="btn btn-primary btn-big">See all lessons</Link></div>
        </section>

        {/* The first screen is the board itself: the promise in chalk, and the real lesson beside it. */}
        <div className="lp-hero on-board">
          <section aria-labelledby="hero" className="lp-wrap grid items-center gap-12 pt-12 pb-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:pt-20 lg:pb-20">
            <div>
              <h1 id="hero" className="lp-h1 lp-rise font-display">
                A teacher who stops when you{' '}
                <span className="relative inline-block whitespace-nowrap">
                  ask why.
                  <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 300 14" preserveAspectRatio="none" aria-hidden="true" height="12"><path className="lp-chalk-line" d="M3 9c60-6 150-8 294-3" /></svg>
                </span>
              </h1>
              <p className="lp-lead lp-rise lp-rise-2 mt-7 text-chalk/85">Nebula teaches Pre-KG to Class 12 on a live chalkboard. Stop her in the middle of a sentence, ask your doubt, and the lesson picks up exactly where it paused.</p>
              <div className="lp-rise lp-rise-3 mt-9 flex flex-wrap items-center gap-3">
                <Link href="/dashboard" className="btn btn-sun btn-big">Learn</Link>
                <Link href="/test" className="btn btn-quiet btn-big">Take a test</Link>
                <Link href="/curriculum" className="inline-flex min-h-14 items-center px-2 font-display text-lg font-semibold underline decoration-2 underline-offset-[6px]">See the lessons</Link>
              </div>
              <p className="lp-rise lp-rise-3 mt-8 flex flex-wrap items-center gap-x-4 gap-y-1 text-chalk/75">
                <span lang="en">English</span><span aria-hidden="true">·</span><span lang="ta">தமிழ்</span><span aria-hidden="true">·</span><span lang="te">తెలుగు</span>
              </p>
            </div>
            <div className="lp-rise lp-rise-2">
              <LiveDemo />
            </div>
          </section>
          <div className="lp-ledge" aria-hidden="true" />
        </div>

        {/* How an interruption works: one board, four moments. */}
        <section aria-labelledby="how" className="lp-wrap lp-section">
          <h2 id="how" className="lp-h2">Ask why. The board waits.</h2>
          <p className="mt-5 max-w-xl text-lg text-soft">Most videos keep playing. Nebula stops, listens and answers, then goes back to your lesson.</p>
          <ol className="lp-strip mt-10">
            {MOMENTS.map((m) => (
              <li key={m.say}>
                <h3 className="font-display text-lg font-semibold text-chalk-yellow">{m.say}</h3>
                <p aria-hidden="true" className="lp-strip-board">{m.board}</p>
                <p className="text-chalk/80">{m.note}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="more" className="lp-wrap pb-8">
          <h2 id="more" className="lp-h2">Everything a young learner needs, in one classroom.</h2>
          <ul className="mt-10">
            <li className="lp-row">
              <div>
                <h3 className="text-2xl">Show your paper</h3>
                <p className="mt-3 max-w-md text-soft">Hold a notebook up to the camera. Nebula reads each line, finds the step where a sum went wrong and points right at it.</p>
              </div>
              <div className="lp-sample space-y-2 text-xl" aria-hidden="true">
                <p className="text-sm font-semibold text-soft">Example</p>
                <p className="tnum">47 + 38</p>
                <p className="tnum flex items-center justify-between rounded-lg border-2 border-danger bg-danger-soft px-3 py-1 text-danger"><span>= 75</span><span className="text-sm font-semibold">Check this step</span></p>
                <p className="tnum">Ans: 75</p>
              </div>
            </li>
            <li className="lp-row">
              <div>
                <h3 className="text-2xl">Say it or type it</h3>
                <p className="mt-3 max-w-md text-soft">Press the microphone or write a question. Every answer is spoken and written, so it works with the sound off.</p>
              </div>
              <div className="lp-sample" aria-hidden="true">
                <div className="lp-wave">{[40, 70, 100, 60, 85, 45, 95, 55, 75, 35, 80, 50].map((h, i) => <i key={i} style={{ '--h': `${h}%`, '--i': i } as React.CSSProperties} />)}</div>
              </div>
            </li>
            <li className="lp-row">
              <div>
                <h3 className="text-2xl">Tests that teach</h3>
                <p className="mt-3 max-w-md text-soft">Every test ends with a report: what went well and what to practise next.</p>
              </div>
              <div className="lp-sample" aria-hidden="true">
                <p className="text-sm font-semibold text-soft">Example report</p>
                <p className="mt-1 text-xl font-semibold">5 of 6 right</p>
                <div className="mt-3 flex gap-1.5">{[1, 1, 1, 1, 1, 0].map((ok, i) => <span key={i} className={`h-3 flex-1 rounded-full ${ok ? 'bg-leaf' : 'bg-danger'}`} />)}</div>
              </div>
            </li>
            <li className="lp-row">
              <div>
                <h3 className="text-2xl">Use your phone as a camera</h3>
                <p className="mt-3 max-w-md text-soft">Scan a QR code, tap Start Camera, and your phone’s picture appears in the app. Nothing to install.</p>
              </div>
              <div className="lp-sample flex items-center justify-center gap-6" aria-hidden="true">
                <svg viewBox="0 0 120 80" className="h-20 w-auto"><rect x="12" y="8" width="96" height="58" rx="6" fill="none" stroke="#14453b" strokeWidth="4" /><path d="M2 72h116" stroke="#14453b" strokeWidth="4" strokeLinecap="round" /></svg>
                <svg viewBox="0 0 60 20" className="h-5 w-12"><path d="M2 10h56" stroke="#d9a31c" strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" /></svg>
                <svg viewBox="0 0 50 90" className="h-20 w-auto"><rect x="6" y="4" width="38" height="82" rx="8" fill="none" stroke="#14453b" strokeWidth="4" /><circle cx="25" cy="38" r="9" fill="#f3c13a" /></svg>
              </div>
            </li>
          </ul>
        </section>

        <section aria-labelledby="teachers" className="lp-wrap lp-section">
          <h2 id="teachers" className="lp-h2">Choose the teacher you like best.</h2>
          <p className="mt-5 max-w-xl text-lg text-soft">Five original teachers. Each one explains in their own way.</p>
          <ul className="lp-shelf mt-12">
            {CHARACTER_IDS.map((id) => (
              <li key={id} className="flex flex-col items-center text-center">
                <CharacterFigure id={id} state="idle" className="h-32 w-auto sm:h-40" label={CHARACTERS[id].name} />
                <p className="mt-2 font-display text-lg font-bold">{CHARACTERS[id].name}</p>
                <p className="mt-1 hidden px-1 pb-4 text-sm text-soft sm:block">{CHARACTERS[id].role}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="classes" className="border-y border-line bg-surface">
          <div className="lp-wrap lp-section">
            <h2 id="classes" className="lp-h2">From Pre-KG to Class 12, one lesson at a time.</h2>
            <nav aria-label="Lessons by class" className="lp-ruler mt-10">
              {CLASS_IDS.map((g) => (
                <Link key={g} href={`/curriculum?grade=${g}`}>
                  {/^c\d+$/.test(g) ? (
                    <><span className="text-sm text-soft">Class</span><span className="num">{g.replace('c', '')}</span></>
                  ) : (
                    <><span className="num !text-xl">{GRADES[g].label}</span><span className="text-sm text-soft">{GRADES[g].typicalAge}</span></>
                  )}
                </Link>
              ))}
            </nav>
            <p className="mt-8 max-w-2xl text-soft">Pre-KG, LKG and UKG have their own picture-first lessons. Everything is built around the National Curriculum Framework and NCERT learning outcomes, with CBSE as the starting point. For Tamil Nadu State Board students, the teacher can be set to follow the Samacheer Kalvi books.</p>
          </div>
        </section>

        <section aria-labelledby="parents" className="lp-wrap lp-section grid gap-12 lg:grid-cols-2">
          <div>
            <h2 id="parents" className="lp-h2">Made for children, run by grown-ups.</h2>
            <Link href="/privacy" className="btn btn-primary mt-8">How information is handled</Link>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {PROMISES.map((text) => (
              <li key={text} className="flex gap-3 py-4"><Tick /><p className="text-lg">{text}</p></li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="start" className="on-board bg-board text-chalk">
          <div className="lp-wrap flex flex-col items-start justify-between gap-8 py-16 sm:py-20 md:flex-row md:items-center">
            <h2 id="start" className="lp-h2">Ready when you are.</h2>
            <Link href="/dashboard" className="btn btn-sun btn-big">Start learning</Link>
          </div>
          <div className="lp-ledge" aria-hidden="true" />
        </section>
      </main>

      <footer className="lp-wrap py-10 text-sm text-soft">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-2">
            <Link href="/about" className="grownup-link">About this app</Link>
            <Link href="/privacy" className="grownup-link">Privacy</Link>
            <Link href="/parent" className="grownup-link">Parent area</Link>
            <Link href="/curriculum" className="grownup-link">Lessons</Link>
            <Link href="/admin" className="grownup-link">Admin access</Link>
          </nav>
        </div>
        <p className="mt-6 max-w-3xl">AI explanations can be wrong. A grown-up should stay involved, especially with young children.</p>
      </footer>
    </div>
  );
}
