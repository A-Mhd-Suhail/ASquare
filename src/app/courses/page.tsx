'use client';

import Link from 'next/link';
import { useState } from 'react';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearningData } from '@/lib/client/useLearningData';
import { COURSES, courseById, courseQuestion, type Course, type CourseId, type CourseKind } from '@/lib/courses';

const SECTIONS: { kind: CourseKind; title: string; blurb: string }[] = [
  { kind: 'programming', title: 'Programming', blurb: 'Learn to code, one small program at a time.' },
  { kind: 'exam', title: 'Competitive exams', blurb: 'JEE Main and NEET, concept first and then the problems.' },
];
const lesson = (course: Course, question: string) => `/classroom?course=${course.id}&q=${encodeURIComponent(question)}`;

function Courses() {
  const [open, setOpen] = useState<CourseId | null>(null);
  const course = courseById(open);
  const { sessions } = useLearningData();
  if (course) {
    const finished = new Set(sessions.filter((s) => s.status === 'completed').map((s) => s.request));
    const done = course.topics.filter((t) => finished.has(courseQuestion(course, t))).length;
    return (
      <div className="space-y-5">
        <button type="button" className="btn btn-quiet" onClick={() => setOpen(null)}>All courses</button>
        <header className="course-hero" data-kind={course.kind}>
          <span className="course-mark" aria-hidden="true">{course.mark}</span>
          <div className="min-w-0"><h1 className="font-display text-3xl font-bold sm:text-4xl">{course.title}</h1><p className="opacity-85">{course.blurb}</p></div>
        </header>
        <Link href={`/club?exam=${course.id}`} className="notice !p-4" data-tone="info">
          <span className="min-w-0 flex-1"><strong className="block">Final exam and Nebula certificate</strong><span data-testid="course-progress">{done === course.topics.length ? 'All lessons finished. Take the exam now.' : `${done} of ${course.topics.length} lessons finished. Finish them, then pass the exam.`}</span></span>
          <span className="btn btn-quiet" aria-hidden="true">Take exam</span>
        </Link>
        <ol className="divide-y divide-line border-y border-line">
          {course.topics.map((topic, i) => {
            const read = finished.has(courseQuestion(course, topic));
            return (
            <li key={topic}>
              <Link href={lesson(course, courseQuestion(course, topic))} className="group flex min-h-16 items-center gap-3 py-2">
                <span className="course-step tnum" data-done={read || undefined}>{read ? '✓' : i + 1}</span>
                <span className="min-w-0 flex-1 font-semibold group-hover:underline">{topic}</span>
                {read && <span className="sr-only">Finished.</span>}
                <span className="btn btn-quiet !min-h-10 !px-3 text-sm" aria-hidden="true">{read ? 'Again' : 'Start'}</span>
              </Link>
            </li>
            );
          })}
        </ol>
      </div>
    );
  }
  return (
    <div className="space-y-8">
      <header><h1 className="font-display text-3xl font-bold sm:text-4xl">Other courses</h1><p className="mt-1 text-soft">Beyond your school books. Your AI teacher teaches these too.</p></header>
      {SECTIONS.map((section) => (
        <section key={section.kind} aria-labelledby={`courses-${section.kind}`}>
          <h2 id={`courses-${section.kind}`} className="text-2xl">{section.title}</h2>
          <p className="text-soft">{section.blurb}</p>
          <ul className="fill-row mt-4 [--min:15rem]">
            {COURSES.filter((c) => c.kind === section.kind).map((c) => (
              <li key={c.id}>
                <button type="button" className="panel card-link flex w-full items-center gap-4 !p-4 text-left" onClick={() => { setOpen(c.id); window.scrollTo(0, 0); }}>
                  <span className="course-mark" data-kind={c.kind} aria-hidden="true">{c.mark}</span>
                  <span className="min-w-0"><span className="block font-display text-xl font-bold leading-tight">{c.title}</span><span className="block text-sm text-soft">{c.blurb}</span></span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export default function CoursesPage() {
  return <LearnerPage><Courses /></LearnerPage>;
}
