'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { suggestions } from '@/components/classroom/Classroom';
import { SessionList } from '@/components/ui/SessionList';
import { TeacherVoice } from '@/components/classroom/TeacherVoice';
import { CharacterFigure } from '@/components/characters/CharacterFigure';
import { subjectTint, subjectWash } from '@/lib/subject-tint';
import { SubjectIcon } from '@/components/ui/SubjectIcon';
import { CHARACTERS } from '@/lib/characters/registry';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { useLearner, useTeacher } from '@/lib/client/learner';
import { useLearningData } from '@/lib/client/useLearningData';
import { useStudentData } from '@/lib/client/useRecords';
import { subjectStatus } from '@/lib/tests/completion';
import { CURRICULUM, topicsFor } from '@/lib/curriculum';
import { GRADES } from '@/lib/grades';

function Dashboard() {
  const router = useRouter();
  const { profile, save } = useLearner();
  const teacher = useTeacher();
  const { sessions, progress, loading, failed, reload } = useLearningData();
  const [question, setQuestion] = useState('');
  const { data: records } = useStudentData(profile?.id);
  if (!profile) return null;
  const due = records ? subjectStatus(profile, records.progress, records.tests).filter((s) => s.due) : [];
  const unfinished = sessions.find((s) => s.status === 'in-progress');
  const done = new Set(progress.filter((p) => p.completed > 0).map((p) => p.key));
  const topics = topicsFor(profile.grade, profile.subjects);
  const next = topics.filter((t) => !done.has(t.id)).slice(0, 4);
  const subjects = CURRICULUM[profile.grade].subjects.filter((s) => profile.subjects.includes(s.id));

  const teacherName = CHARACTERS[teacher.id].name;
  const card = 'rounded-[var(--radius-card)] border-2 border-line bg-surface p-4 sm:p-5 shadow-[var(--shadow-card)]';

  return (
    <div className="space-y-6">
      {/* Who is teaching, and the one big thing to do: ask. */}
      <section aria-labelledby="ask" className="rounded-[var(--radius-card)] p-5 shadow-[var(--shadow-lift)] sm:p-7" style={{ background: 'var(--hero)', color: 'var(--hero-ink)' }}>
        <div className="grid items-center gap-5 sm:grid-cols-[1fr_auto] sm:gap-6">
          <div className="min-w-0">
            <p className="text-sm font-bold uppercase tracking-wide">{GRADES[profile.grade].label}</p>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">Hello, {profile.nickname}</h1>
            <h2 id="ask" className="mt-4 text-lg font-bold">Ask your AI teacher</h2>
            <form className="mt-2 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (question.trim()) router.push(`/classroom?q=${encodeURIComponent(question.trim())}`); }}>
              <label htmlFor="dash-question" className="sr-only">What do you want to learn?</label>
              <input id="dash-question" className="field !text-lg" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="What do you want to learn?" />
              <button type="submit" className="btn btn-sun whitespace-nowrap !text-lg" disabled={!question.trim()}>Teach me</button>
            </form>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions(profile.grade).map((s) => <Link key={s} href={`/classroom?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>)}
              <Link href="/classroom" className="chip !bg-transparent">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                Ask with your voice
              </Link>
            </div>
          </div>
          <div className="flex flex-row items-end gap-3 sm:flex-col sm:items-center" data-testid="dashboard-teacher" data-character={teacher.id}>
            <CharacterFigure id={teacher.id} state="idle" className="h-32 w-auto sm:h-48" label={`${teacherName}, your teacher`} />
            <div className="min-w-0 sm:text-center">
              <p className="inline-block rounded-[var(--radius-btn)] bg-surface px-3 py-2 font-bold text-ink">{teacherName}: Ready when you are!</p>
              <p><Link href="/settings#teacher" className="inline-flex min-h-11 items-center underline underline-offset-4">Change teacher</Link></p>
            </div>
          </div>
        </div>
      </section>

      {failed && <p role="alert" className="panel border-danger">Your saved lessons could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}

      {unfinished && (
        <section aria-labelledby="continue" className={`${card} flex flex-wrap items-center gap-4 !border-marigold bg-marigold-soft`}>
          <div className="min-w-0 flex-1"><h2 id="continue" className="text-xl font-bold">Continue learning</h2><p>{unfinished.title}</p></div>
          <Link href={`/classroom?session=${unfinished.id}`} className="btn btn-sun">Continue lesson</Link>
        </section>
      )}

      {due.map((s) => (
        <p key={s.subject} role="status" className="panel flex flex-wrap items-center gap-3 !border-marigold bg-marigold-soft" data-testid="test-due">
          <span className="min-w-0 flex-1 font-bold">You have finished all the {s.title} lessons. Your subject test is ready.</span>
          <Link href={`/test?subject=${s.subject}`} className="btn btn-sun">Take the {s.title} test</Link>
        </p>
      ))}

      <nav aria-label="Learn or test" className="grid grid-cols-2 gap-3" data-testid="learn-test">
        <a href="#ask" className="flex min-h-24 flex-col items-start justify-center rounded-[var(--radius-card)] border-2 border-board bg-board px-5 py-4 text-left text-chalk shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none">
          <span className="block font-display text-2xl font-bold sm:text-3xl">Learn</span>
          <span className="block text-base opacity-90">Ask {teacherName} or open a lesson</span>
        </a>
        <Link href="/test" className="flex min-h-24 flex-col items-start justify-center rounded-[var(--radius-card)] border-2 border-ink bg-marigold px-5 py-4 text-left text-ink shadow-[var(--shadow-card)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none">
          <span className="block font-display text-2xl font-bold sm:text-3xl">Test</span>
          <span className="block text-base">Check what you know</span>
        </Link>
      </nav>

      {/* Subjects come first and big: a child taps a picture, not a sentence. */}
      <section aria-labelledby="subjects">
        <h2 id="subjects" className="text-2xl font-bold">Pick a subject</h2>
        <ul className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
          {subjects.map((s) => {
            const all = s.chapters.flatMap((c) => c.topics);
            const completed = all.filter((t) => done.has(t.id)).length;
            const tint = subjectTint(s.id);
            return (
              <li key={s.id}><Link href={`/curriculum?grade=${profile.grade}&subject=${s.id}`} className={`${card} card-link flex h-full flex-col items-center gap-2 !p-4 text-center`}>
                <span className="flex h-20 w-20 items-center justify-center rounded-3xl" style={{ background: subjectWash(s.id), color: tint }}><SubjectIcon id={s.id} className="h-12 w-12" /></span>
                <span className="block font-display text-xl font-bold">{s.title}</span>
                <span className="block text-sm text-soft">{completed} of {all.length} topics completed</span>
                <span className="block h-3 w-full overflow-hidden rounded-full bg-paper"><span className="block h-full rounded-full" style={{ width: `${all.length ? (completed / all.length) * 100 : 0}%`, background: tint }} /></span>
              </Link></li>
            );
          })}
        </ul>
      </section>
      {next.length > 0 && (
        <section aria-labelledby="next">
          <h2 id="next" className="text-xl font-bold">Try next</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {next.map((t) => (
              <li key={t.id}><Link href={`/classroom?topic=${t.id}`} className={`${card} card-link flex h-full items-center gap-3`}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-paper text-pen-deep"><SubjectIcon id={t.subject} className="h-6 w-6" /></span>
                <span className="min-w-0"><span className="block font-bold">{t.title}</span><span className="block text-sm text-soft">{t.chapter}</span></span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6 self-start lg:col-span-2 lg:grid lg:grid-cols-2 lg:gap-6 lg:space-y-0">
          <section aria-labelledby="recent" className={card}>
            <h2 id="recent" className="text-xl font-bold">Recent lessons</h2>
            <div className="mt-3">
              {loading ? <p className="text-soft">Loading…</p> : sessions.length ? <SessionList sessions={sessions.slice(0, 5)} /> : <p className="text-soft">Your lessons will appear here after you start one.</p>}
            </div>
            <Link href="/progress" className="link mt-3 inline-flex min-h-11 items-center">See all progress</Link>
          </section>

          <details className={card} data-testid="dashboard-voice">
            <summary className="flex min-h-11 cursor-pointer items-center text-lg font-bold">Teacher voice{profile.voice ? '' : ' (not chosen yet)'}</summary>
            <div className="mt-3"><TeacherVoice profile={profile} onChoose={(id) => void save({ ...profile, voice: id })} /></div>
            <p className="mt-3 text-sm text-soft">The voice is separate from your cartoon teacher. <Link href="/settings" className="link">Open settings</Link></p>
          </details>

          <section aria-labelledby="books" className={`${card} border-dashed`}>
            <h2 id="books" className="text-lg font-bold">Upload Your Books / Syllabus (Optional)</h2>
            <p className="mt-1 text-sm text-soft">PDF, JPG or PNG. Learn and be tested from your own pages. You can learn without uploading anything.</p>
            <Link href="/books" className="btn btn-quiet mt-3">Open my books</Link>
          </section>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return <LearnerPage><Dashboard /></LearnerPage>;
}
