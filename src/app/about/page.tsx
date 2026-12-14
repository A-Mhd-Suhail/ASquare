import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata: Metadata = { title: 'About' };

const SECTIONS: [string, string[]][] = [
  ['What it is', ['Nebula teaches Classes 1 to 12 on an animated chalkboard. The teacher, Nebula, speaks and draws one small step at a time.', 'Questions and answers can be in English, Tamil or Telugu. The app’s own screens are in English.']],
  ['Getting started', ['A parent sets up each student once, with a name (the username), a class and any password they like. The student logs in with these to open their own lessons and results. A parent can reset it in the Parent area, under My child.', 'The first screen has two choices: Learn and Test.']],
  ['Asking a doubt', ['Press “I have a doubt”, then type the question or press the microphone. The lesson stops where it is, the answer gets its own space on the board, and the lesson then carries on from the same place.']],
  ['Tests and study reports', ['Take a test at any time with the Test button. A subject test is also offered when all of a subject’s lessons are finished.', 'Maths tests are made and marked by the app. Other tests need the AI teacher. After each test a study report shows every answer, what went well and what to practise. Parents see the same results under Parent area, View student.']],
  ['Use your hand', ['With a parent’s permission for the camera, a student can point and pinch in front of it to click, turn the topic around in 3D, and write answers in the air. The camera picture stays on the device. It works best in good light, with one person’s hands in view.']],
  ['Check My Written Work', ['Solve a sum on paper and show it to the camera, or upload a photo. The app reads the lines, checks each step of the arithmetic and marks the one that is wrong. It checks a picture when you ask, not while you write. It checks arithmetic only, and reading handwriting can go wrong, so you can correct what it read. A parent has to allow the camera, and pictures are not kept.']],
  ['Your books and syllabus', ['Uploading is optional. From a PDF, JPG or PNG the app reads the words, and the AI teacher can teach or test from a page you choose. Pictures and scanned pages can only be read in English.']],
  ['What works without AI', ['Built-in lessons on letters, counting, sums, shapes and fractions are in English and need no AI service. Maths tests and checking typed or photographed sums need none either.', 'Other questions, and lessons in Tamil or Telugu, need an AI teacher. A grown-up has to switch it on and give permission for each child.']],
  ['Voices', ['Nebula speaks with the voices installed on this device. If the device has no voice for a language, the words are shown on screen instead.']],
  ['Please remember', ['Nebula is a computer and can be wrong. Listening to Tamil and Telugu speech makes more mistakes than English. A grown-up should stay involved.', 'The lessons follow the CBSE and NCERT approach, with a Tamil Nadu State Board choice. They are not endorsed by either.']],
];

export default function About() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page max-w-3xl">
        <h1 className="text-3xl font-bold">About Nebula</h1>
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
