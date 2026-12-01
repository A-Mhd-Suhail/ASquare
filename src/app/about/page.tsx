import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata: Metadata = { title: 'About' };

const SECTIONS: [string, string[]][] = [
  ['What it is', ['AI Visual Teacher teaches Classes 1 to 5 on an animated chalkboard. The teacher, Tara, speaks and draws one small step at a time.', 'Questions and answers can be in English, Tamil or Telugu. The app’s own screens are in English.']],
  ['Asking a doubt', ['Press “I have a doubt”, then type the question or press the microphone. The lesson stops where it is, the answer gets its own space on the board, and the lesson then carries on from the same place.']],
  ['What works without AI', ['Built-in lessons on letters, counting, sums, shapes and fractions are in English and need no AI service.', 'Other questions, and lessons in Tamil or Telugu, need an AI teacher. A grown-up has to switch it on and give permission for each child.']],
  ['Voices', ['Tara speaks with the voices installed on this device. If the device has no voice for a language, the words are shown on screen instead.']],
  ['Please remember', ['Tara is a computer and can be wrong. Listening to Tamil and Telugu speech makes more mistakes than English. A grown-up should stay involved.', 'The lessons follow the CBSE and NCERT approach. They are not endorsed by either.']],
];

export default function About() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page max-w-3xl">
        <h1 className="text-3xl font-bold">About AI Visual Teacher</h1>
        {SECTIONS.map(([title, lines]) => (
          <section key={title} className="mt-6"><h2 className="text-xl font-bold">{title}</h2>{lines.map((l) => <p key={l} className="mt-2">{l}</p>)}</section>
        ))}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/dashboard" className="btn btn-primary">Start learning</Link>
          <Link href="/curriculum" className="btn btn-quiet">See the lessons</Link>
          <Link href="/parent" className="btn btn-quiet">Parent area</Link>
          <Link href="/privacy" className="btn btn-quiet">How information is handled</Link>
        </div>
      </main>
    </>
  );
}
