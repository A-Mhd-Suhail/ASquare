import Link from 'next/link';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { CHARACTER_IDS } from '@/lib/characters/registry';
import { Logo } from '@/components/ui/SiteHeader';
import { CLASS_IDS, GRADES } from '@/lib/grades';

const FLOW = [
  ['Ask', 'Type or say what you want to learn, or what is puzzling you.'],
  ['Watch', 'Nebula speaks and draws on the board, one small step at a time.'],
  ['Interrupt', 'Stop her whenever you like. The board freezes right there and your question gets its own space.'],
  ['Carry on', 'The first lesson continues from the exact spot where you stopped it.'],
];

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-30 border-b-2 border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
          <Logo />
          <div className="flex flex-wrap items-center justify-end gap-1">
            <nav aria-label="For grown-ups" className="flex gap-0.5">
              <Link href="/about" className="grownup-link">About</Link>
              <Link href="/parent" className="grownup-link">Parent area</Link>
            </nav>
            <Link href="/dashboard" className="btn btn-primary ml-1 !min-h-11 !px-5">Start learning</Link>
          </div>
        </div>
      </header>
      <main id="main">
        {/* One question, one answer, one button: what is this, and how do I start. */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:py-16">
          <div className="lg:pt-4">
            <h1 className="ruled py-2 text-4xl font-bold sm:text-5xl lg:text-[3.4rem]">A teacher who stops when you ask why</h1>
            <p className="mt-6 max-w-xl text-xl text-soft">AI Visual Teacher teaches Classes 1 to 5 on a living chalkboard. It speaks, draws and answers doubts in the middle of a lesson, then picks up where it left off.</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className="btn btn-sun btn-big">Start learning</Link>
              <Link href="/test" className="btn btn-primary">Test</Link>
              <Link href="/curriculum" className="btn btn-quiet">See the lessons</Link>
            </div>
            <div className="mt-8 flex items-end gap-1 sm:gap-2" aria-hidden="true">
              {CHARACTER_IDS.map((id) => <CharacterFigure key={id} id={id} state="idle" className="h-20 w-auto sm:h-28" />)}
            </div>
            <p className="mt-2 text-soft">Pick one of five teachers to learn with.</p>
          </div>
          <LiveDemo />
        </section>

        <section aria-labelledby="how" className="border-y border-line bg-surface">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
            <h2 id="how" className="text-3xl font-bold">How a lesson goes</h2>
            <ol className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
              {FLOW.map(([title, body], i) => (
                <li key={title} className="rounded-[var(--radius-card)] border-2 border-line bg-paper p-4 pt-5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-pen font-display text-lg font-bold text-white" aria-hidden="true">{i + 1}</span>
                  <h3 className="mt-3 text-xl font-bold">{title}</h3>
                  <p className="mt-2 text-soft">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-6xl gap-12 px-4 py-12 sm:px-6 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Type it or say it</h2>
            <p className="mt-4 max-w-lg">Children can type a question or press the microphone and speak. Every explanation is spoken and written, so the lesson still works with the sound off or when a browser cannot listen.</p>
            <p className="mt-3 max-w-lg">Letters, counting, sums, shapes and fractions are taught by built-in lessons whose calculations are checked. Open questions, such as why ice melts, go to an AI model that a grown-up sets up.</p>
          </div>
          <div>
            <h2 className="text-3xl font-bold">Classes we teach</h2>
            <ul className="mt-4 flex flex-wrap gap-3">
              {CLASS_IDS.map((g) => <li key={g} className="rounded-xl border-2 border-line bg-surface px-5 py-3 font-display font-bold">{GRADES[g].label}</li>)}
            </ul>
            <p className="mt-4 max-w-lg text-soft">Organised around the National Curriculum Framework and NCERT learning outcomes, with CBSE as the starting point. State board syllabuses are not covered yet.</p>
          </div>
        </section>

        <section aria-labelledby="parents" className="border-t border-line bg-marigold-soft">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
            <h2 id="parents" className="text-3xl font-bold">Made for children, run by grown-ups</h2>
            <p className="mt-4 max-w-2xl">We ask only for a nickname and a class. There are no advertisements and no tracking. Voice recordings and camera pictures are not saved. Parents decide whether the microphone and camera are used, can delete everything, and set spending limits.</p>
            <Link href="/privacy" className="link mt-4 inline-block">Read how information is handled</Link>
          </div>
        </section>
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 py-8 text-sm text-soft sm:px-6">AI explanations can be wrong. A grown-up should stay involved, especially with young children. <Link href="/about" className="link">About this app</Link></footer>
    </>
  );
}
