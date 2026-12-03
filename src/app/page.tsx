import Link from 'next/link';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { CHARACTER_IDS, CHARACTERS } from '@/lib/characters/registry';
import { Logo } from '@/components/ui/SiteHeader';
import { CLASS_IDS, GRADES } from '@/lib/grades';

const MOMENTS = [
  { say: 'Nebula teaches', board: '4 + 3 = ?', note: 'She speaks and draws, one small step at a time.' },
  { say: 'You ask why', board: 'Why?', note: 'Press the button. The board freezes on the spot.' },
  { say: 'She answers', board: 'Your question gets its own space beside the lesson.', note: 'Nothing is erased and nothing is lost.' },
  { say: 'The lesson goes on', board: '4 + 3 = 7', note: 'It carries on from the exact word you stopped at.' },
];

const PROMISES = [
  'We ask for a nickname and a class. Nothing else.',
  'No advertisements and no tracking.',
  'Voice recordings and camera pictures are never saved.',
  'Grown-ups choose whether the microphone and camera are used, set spending limits and can delete everything.',
];

export default function Home() {
  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-wrap flex items-center justify-between gap-3 py-2">
          <Logo />
          <nav aria-label="Main" className="flex items-center gap-1">
            <Link href="/about" className="lp-nav-link">About</Link>
            <Link href="/parent" className="lp-nav-link">Parent area</Link>
            <Link href="/dashboard" className="lp-btn lp-btn-ink !min-h-11 !px-4 !text-sm whitespace-nowrap sm:!px-5 sm:!text-base">Start learning</Link>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* The promise, and the real thing running next to it. */}
        <section className="lp-wrap lp-section grid items-center gap-14 !pt-14 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-10 lg:!pt-20">
          <div>
            <h1 className="lp-serif lp-h1 lp-rise">A teacher who stops when you ask why.</h1>
            <p className="lp-lead lp-rise lp-rise-2 mt-7">Nebula teaches Classes 1 to 5 on a live chalkboard. Stop her in the middle of a sentence, ask your doubt, and the lesson picks up exactly where it paused.</p>
            <div className="lp-rise lp-rise-3 mt-9 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href="/dashboard" className="lp-btn lp-btn-gold">Learn</Link>
              <Link href="/test" className="lp-btn lp-btn-ink">Take a test</Link>
              <Link href="/curriculum" className="lp-btn-ghost inline-flex items-center font-bold">See the lessons</Link>
            </div>
            <div className="lp-rise lp-rise-3 mt-10 flex items-center gap-4">
              <div className="flex -space-x-3" aria-hidden="true">
                {CHARACTER_IDS.map((id) => <span key={id} className="grid h-12 w-12 place-items-center overflow-hidden rounded-full border-2 border-[var(--lp-paper)] bg-white"><CharacterFigure id={id} state="idle" className="mt-2 h-14 w-auto" /></span>)}
              </div>
              <p className="text-sm font-bold text-[var(--lp-soft)]">Five teachers to choose from.<br />English, Tamil and Telugu.</p>
            </div>
          </div>
          <div className="lp-frame lp-rise lp-rise-2">
            <span className="lp-sticker" aria-hidden="true">Try it, it’s live</span>
            <div className="lp-board-inner"><LiveDemo /></div>
          </div>
        </section>

        {/* How an interruption works, drawn as four small boards. */}
        <section aria-labelledby="how" className="lp-band lp-section">
          <div className="lp-wrap relative">
            <h2 id="how" className="lp-serif lp-h2 max-w-3xl text-[var(--lp-chalk)]">Ask why. The board waits.</h2>
            <p className="mt-5 max-w-xl text-lg text-[var(--lp-chalk)]/80">Most videos keep playing. Nebula stops, listens and answers, then goes back to your lesson.</p>
            <ol className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {MOMENTS.map((m, i) => (
                <li key={m.say} className="lp-board-card flex flex-col">
                  <p className="lp-chalk text-sm font-bold opacity-70">Step {i + 1}</p>
                  <h3 className="lp-chalk mt-1 text-xl font-bold">{m.say}</h3>
                  <p aria-hidden="true" className="lp-chalk my-6 grid min-h-28 flex-1 place-items-center rounded-xl border border-dashed border-white/25 bg-black/15 p-3 text-center text-2xl font-bold">{m.board}</p>
                  <p className="text-[var(--lp-chalk)]/80">{m.note}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section aria-labelledby="more" className="lp-wrap lp-section">
          <h2 id="more" className="lp-serif lp-h2 max-w-3xl">Everything a young learner needs, in one classroom.</h2>
          <ul className="mt-12 grid gap-4 md:grid-cols-3">
            <li className="lp-card grid gap-6 md:col-span-2 md:grid-cols-2 md:items-center">
              <div>
                <h3 className="text-2xl font-bold">Show your paper</h3>
                <p className="mt-3 text-[var(--lp-soft)]">Hold a notebook up to the camera. Nebula reads each line, finds the step where a sum went wrong and points right at it.</p>
              </div>
              <div className="lp-mock space-y-2 text-xl" aria-hidden="true">
                <p>47 + 38</p>
                <p className="flex items-center justify-between rounded-lg border-2 border-[#a8231c] bg-red-50 px-2 py-1 text-[#a8231c]"><span>= 75</span><span className="text-sm font-bold">Check this step</span></p>
                <p>Ans: 75</p>
              </div>
            </li>
            <li className="lp-card">
              <h3 className="text-2xl font-bold">Tests that teach</h3>
              <p className="mt-3 text-[var(--lp-soft)]">Every test ends with a report: what went well and what to practise next.</p>
              <div className="lp-mock mt-6" aria-hidden="true">
                <p className="text-lg font-bold">5 of 6 right</p>
                <div className="mt-2 flex gap-1.5">{[1, 1, 1, 1, 1, 0].map((ok, i) => <span key={i} className={`h-3 flex-1 rounded-full ${ok ? 'bg-[#17703f]' : 'bg-[#d6453d]'}`} />)}</div>
              </div>
            </li>
            <li className="lp-card">
              <h3 className="text-2xl font-bold">Say it or type it</h3>
              <p className="mt-3 text-[var(--lp-soft)]">Press the microphone or write a question. Every answer is spoken and written, so it works with the sound off.</p>
              <div className="lp-mock mt-6" aria-hidden="true">
                <div className="lp-wave">{[40, 70, 100, 60, 85, 45, 95, 55, 75, 35].map((h, i) => <i key={i} style={{ '--h': `${h}%`, '--i': i } as React.CSSProperties} />)}</div>
              </div>
            </li>
            <li className="lp-card grid gap-6 md:col-span-2 md:grid-cols-2 md:items-center">
              <div>
                <h3 className="text-2xl font-bold">Use your phone as a camera</h3>
                <p className="mt-3 text-[var(--lp-soft)]">Scan a QR code, tap Start Camera, and your phone’s picture appears in the app. Nothing to install.</p>
              </div>
              <div className="lp-mock flex items-center justify-center gap-5" aria-hidden="true">
                <svg viewBox="0 0 120 80" className="h-20 w-auto"><rect x="12" y="8" width="96" height="58" rx="6" fill="none" stroke="#0e1b3d" strokeWidth="4" /><path d="M2 72h116" stroke="#0e1b3d" strokeWidth="4" strokeLinecap="round" /></svg>
                <svg viewBox="0 0 60 20" className="h-5 w-12"><path d="M2 10h56" stroke="#ffb800" strokeWidth="4" strokeDasharray="2 8" strokeLinecap="round" /></svg>
                <svg viewBox="0 0 50 90" className="h-20 w-auto"><rect x="6" y="4" width="38" height="82" rx="8" fill="none" stroke="#0e1b3d" strokeWidth="4" /><circle cx="25" cy="38" r="9" fill="#ffb800" /></svg>
              </div>
            </li>
          </ul>
        </section>

        <section aria-labelledby="teachers" className="lp-wrap lp-section !pt-0">
          <h2 id="teachers" className="lp-serif lp-h2 max-w-3xl">Choose the teacher you like best.</h2>
          <ul className="mt-12 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {CHARACTER_IDS.map((id, i) => (
              <li key={id} className={`lp-card lp-teacher-card flex flex-col items-center !px-4 text-center ${i === CHARACTER_IDS.length - 1 ? 'col-span-2 sm:col-span-1' : ''}`}>
                <div className="lp-teacher grid h-36 place-items-end"><CharacterFigure id={id} state="idle" className="h-32 w-auto" label={CHARACTERS[id].name} /></div>
                <p className="mt-4 font-display text-xl font-bold">{CHARACTERS[id].name}</p>
                <p className="mt-1 text-sm text-[var(--lp-soft)]">{CHARACTERS[id].role}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="classes" className="border-y border-[var(--lp-line)] bg-white">
          <div className="lp-wrap lp-section">
            <h2 id="classes" className="lp-serif lp-h2 max-w-3xl">Classes 1 to 5, one lesson at a time.</h2>
            <ul className="mt-10 grid grid-cols-5 gap-2">
              {CLASS_IDS.filter((g) => /^c\d$/.test(g)).map((g) => (
                <li key={g}>
                  <Link href={`/curriculum?grade=${g}`} className="lp-class block text-center" aria-label={`Lessons for ${GRADES[g].label}`}>
                    <span className="lp-numeral block">{g.replace('c', '')}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-8 max-w-2xl text-[var(--lp-soft)]">Pre-K, LKG and UKG have their own picture-first lessons. Everything is built around the National Curriculum Framework and NCERT learning outcomes, with CBSE as the starting point. State board syllabuses are not covered yet.</p>
          </div>
        </section>

        <section aria-labelledby="parents" className="lp-wrap lp-section grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <h2 id="parents" className="lp-serif lp-h2">Made for children, run by grown-ups.</h2>
            <Link href="/privacy" className="lp-btn lp-btn-ink mt-8">How information is handled</Link>
          </div>
          <ul className="space-y-3">
            {PROMISES.map((text) => (
              <li key={text} className="lp-card flex gap-4 !p-5">
                <span aria-hidden="true" className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--lp-gold)] text-sm font-bold">✓</span>
                <p className="text-lg">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="start" className="lp-wrap pb-24">
          <div className="lp-band overflow-hidden rounded-[2rem] px-6 py-16 text-center sm:py-24">
            <h2 id="start" className="lp-serif lp-h2 relative mx-auto max-w-2xl text-[var(--lp-chalk)]">Ready when you are.</h2>
            <Link href="/dashboard" className="lp-btn lp-btn-gold relative mt-9">Start learning</Link>
          </div>
        </section>
      </main>

      <footer className="lp-wrap pb-10 text-sm text-[var(--lp-soft)]">AI explanations can be wrong. A grown-up should stay involved, especially with young children. <Link href="/about" className="font-bold text-[var(--lp-ink)] underline underline-offset-4">About this app</Link></footer>
    </div>
  );
}
