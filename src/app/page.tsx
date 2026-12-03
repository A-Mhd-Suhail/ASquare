import Link from 'next/link';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { CHARACTER_IDS, CHARACTERS } from '@/lib/characters/registry';
import { Logo } from '@/components/ui/SiteHeader';
import { CLASS_IDS, GRADES } from '@/lib/grades';

const STEPS = [
  ['Ask', 'Type or say what you want to learn, or what is puzzling you.'],
  ['Watch', 'Nebula speaks and draws on the board, one small step at a time.'],
  ['Interrupt', 'Stop her whenever you like. The board freezes and your question gets its own space.'],
  ['Carry on', 'The first lesson continues from the exact spot where you stopped it.'],
];

const FACTS = [
  ['Class 1 to 5', 'Built around NCERT learning outcomes'],
  ['5 teachers', 'Each one changes how the whole app looks'],
  ['No ads', 'No tracking, ever'],
  ['Nothing saved', 'Camera pictures and voice are never stored'],
];

const TILES = [
  ['🎙️', 'Type it or say it', 'Press the microphone or type. Every explanation is spoken and written, so lessons work with the sound off.'],
  ['✅', 'Checked sums', 'Letters, counting, sums, shapes and fractions come from built-in lessons whose calculations are checked.'],
  ['📱', 'Show your paper', 'Point a computer or phone camera at a notebook. Nebula finds the step where a sum went wrong.'],
  ['🛡️', 'Run by grown-ups', 'Parents choose whether the microphone and camera are used, set spending limits and can delete everything.'],
  ['🧠', 'Open questions', 'Why does ice melt? Open questions go to an AI model that a grown-up sets up.'],
  ['📝', 'Tests that teach', 'Subject tests end with a study report: what went well, and what to practise next.'],
];

export default function Home() {
  return (
    <div className="land relative">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060a17]/75 backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <Logo light />
          <nav aria-label="Main" className="flex items-center gap-1">
            <Link href="/about" className="hidden rounded-lg px-3 py-2 text-sm font-bold text-[var(--muted)] hover:text-white sm:inline-flex">About</Link>
            <Link href="/parent" className="hidden rounded-lg px-3 py-2 text-sm font-bold text-[var(--muted)] hover:text-white sm:inline-flex">Parent area</Link>
            <Link href="/dashboard" className="btn btn-sun ml-1 !min-h-11 !px-5">Start learning</Link>
          </nav>
        </div>
      </header>

      <main id="main" className="relative">
        <div className="land-aurora" aria-hidden="true"><i /><i /><i /></div>
        <div className="land-grid" aria-hidden="true" />

        {/* Hero: the promise, and the real thing running beside it. */}
        <section className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-12 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pb-24 lg:pt-24">
          <div>
            <p className="land-rise inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm font-bold text-[var(--mint)]"><span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--mint)]" />Classes 1 to 5, in English, Tamil and Telugu</p>
            <h1 className="land-title land-rise land-rise-2 mt-6">A teacher who stops when you ask why</h1>
            <p className="land-rise land-rise-3 land-muted mt-6 max-w-xl text-xl leading-relaxed">AI Visual Teacher speaks, draws and answers doubts in the middle of a lesson, then picks up exactly where it left off.</p>
            <div className="land-rise land-rise-3 mt-9 flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className="btn btn-sun btn-big">Learn</Link>
              <Link href="/test" className="btn btn-primary btn-big">Test</Link>
              <Link href="/curriculum" className="btn btn-quiet btn-big">See the lessons</Link>
            </div>
          </div>
          <div className="land-frame land-rise land-rise-2">
            <div><LiveDemo /></div>
          </div>
        </section>

        {/* Four plain facts, equal in size. */}
        <section aria-label="At a glance" className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {FACTS.map(([big, small]) => (
              <li key={big} className="glass flex flex-col justify-center p-5">
                <p className="land-stat whitespace-nowrap">{big}</p>
                <p className="land-muted mt-1 text-sm">{small}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="how" className="relative z-10 mx-auto w-full max-w-6xl px-4 py-20 sm:px-6">
          <h2 id="how" className="land-h2 max-w-2xl">A lesson that listens back</h2>
          <ol className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="glass p-6">
                <span aria-hidden="true" className="land-tile-icon font-display font-bold text-white">{i + 1}</span>
                <h3 className="mt-5 text-xl font-bold">{title}</h3>
                <p className="land-muted mt-2">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="more" className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <h2 id="more" className="land-h2 max-w-2xl">Everything a young learner needs, nothing they do not</h2>
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TILES.map(([icon, title, body]) => (
              <li key={title} className="glass p-6">
                <span aria-hidden="true" className="land-tile-icon">{icon}</span>
                <h3 className="mt-5 text-xl font-bold">{title}</h3>
                <p className="land-muted mt-2">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="teachers" className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <h2 id="teachers" className="land-h2 max-w-2xl">Pick the teacher you like best</h2>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {CHARACTER_IDS.map((id, i) => (
              <li key={id} className={`glass flex flex-col items-center p-5 text-center ${i === CHARACTER_IDS.length - 1 ? 'col-span-2 sm:col-span-1' : ''}`}>
                <div className="teacher-fig grid h-36 place-items-end"><CharacterFigure id={id} state="idle" className="h-32 w-auto" label={CHARACTERS[id].name} /></div>
                <p className="mt-3 font-display text-lg font-bold">{CHARACTERS[id].name}</p>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Classes" className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-20 sm:px-6">
          <ul className="grid grid-cols-5 gap-3">
            {CLASS_IDS.map((g) => <li key={g} className="glass py-5 text-center font-display text-lg font-bold">{GRADES[g].label}</li>)}
          </ul>
          <p className="land-muted mt-4 max-w-2xl">Organised around the National Curriculum Framework and NCERT learning outcomes, with CBSE as the starting point. State board syllabuses are not covered yet.</p>
        </section>

        <section aria-labelledby="start" className="relative z-10 mx-auto w-full max-w-6xl px-4 pb-24 sm:px-6">
          <div className="glass overflow-hidden p-10 text-center sm:p-16">
            <h2 id="start" className="land-h2 mx-auto max-w-2xl">Made for children, run by grown-ups</h2>
            <p className="land-muted mx-auto mt-5 max-w-xl text-lg">We ask only for a nickname and a class. No advertisements, no tracking, and no saved voice or camera pictures.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/dashboard" className="btn btn-sun btn-big">Start learning</Link>
              <Link href="/privacy" className="btn btn-quiet btn-big">How information is handled</Link>
            </div>
          </div>
        </section>
      </main>
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-4 py-8 text-sm text-[var(--muted)] sm:px-6">AI explanations can be wrong. A grown-up should stay involved, especially with young children. <Link href="/about" className="font-bold text-white underline underline-offset-4">About this app</Link></footer>
    </div>
  );
}
