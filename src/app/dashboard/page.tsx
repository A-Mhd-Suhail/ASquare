'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { currentStreak, dayOf, readStreak } from '@/lib/games/streak';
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
import { CURRICULUM, findTopic, topicsFor } from '@/lib/curriculum';
import { useLearningPrefs } from '@/lib/client/learning-prefs';
import { GRADES } from '@/lib/grades';

function Dashboard() {
  const router = useRouter();
  const { profile, save } = useLearner();
  const teacher = useTeacher();
  const { sessions, progress, loading, failed, reload } = useLearningData();
  const [question, setQuestion] = useState('');
  const { data: records } = useStudentData(profile?.id);
  const { prefs } = useLearningPrefs(profile?.id ?? 'none');
  if (!profile) return null;
  const streak = currentStreak(readStreak(profile.id).days, dayOf(new Date()));
  const due = records ? subjectStatus(profile, records.progress, records.tests).filter((s) => s.due) : [];
  const unfinished = sessions.find((s) => s.status === 'in-progress');
  const done = new Set(progress.filter((p) => p.completed > 0).map((p) => p.key));
  const topics = topicsFor(profile.grade, profile.subjects);
  const next = topics.filter((t) => !done.has(t.id)).slice(0, 4);
  const subjects = CURRICULUM[profile.grade].subjects.filter((s) => profile.subjects.includes(s.id));

  const teacherName = CHARACTERS[teacher.id].name;

  return (
    <div className="space-y-8">
      {/* Who is teaching, and the one big thing to do: ask. The hero is the board itself. */}
      <section aria-labelledby="ask" className="on-board overflow-hidden rounded-[var(--radius-card)]" style={{ background: 'var(--hero)', color: 'var(--hero-ink)' }}>
        <div className="grid items-end gap-x-8 gap-y-4 px-5 pt-6 sm:px-8 sm:pt-8 md:grid-cols-[minmax(0,1fr)_auto]">
          <div className="min-w-0 pb-6 sm:pb-8">
            <p className="text-base font-semibold opacity-80">{GRADES[profile.grade].label}</p>
            <h1 className="font-display text-4xl font-bold sm:text-5xl">Hello, {profile.nickname}</h1>
            <h2 id="ask" className="mt-6 text-xl font-semibold">What do you want to learn?</h2>
            <form className="mt-3 flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); if (question.trim()) router.push(`/classroom?q=${encodeURIComponent(question.trim())}`); }}>
              <label htmlFor="dash-question" className="sr-only">What do you want to learn?</label>
              <input id="dash-question" className="field !min-h-14 !border-transparent !text-lg" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} placeholder="Type a question, like “Teach me fractions”" />
              <button type="submit" className="btn btn-sun btn-big whitespace-nowrap" disabled={!question.trim()}>Teach me</button>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">
              {suggestions(profile.grade).map((s) => <Link key={s} href={`/classroom?q=${encodeURIComponent(s)}`} className="chip">{s}</Link>)}
              <Link href="/classroom" className="chip">
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
                Ask with your voice
              </Link>
            </div>
          </div>
          {/* The teacher stands on the chalk ledge at the foot of the board. */}
          <div className="flex items-end gap-4 md:flex-col md:items-center md:gap-2 md:pb-0" data-testid="dashboard-teacher" data-character={teacher.id}>
            <CharacterFigure id={teacher.id} state="idle" className="h-28 w-auto sm:h-44" label={`${teacherName}, your teacher`} />
            <p className="min-w-0 pb-3 text-sm md:pb-3 md:text-center">
              <span className="block font-semibold">{teacherName} is ready.</span>
              <Link href="/settings#teacher" className="inline-flex min-h-11 items-center underline underline-offset-4">Change teacher</Link>
            </p>
          </div>
        </div>
        <div className="lp-ledge" aria-hidden="true" />
      </section>

      {failed && <p role="alert" className="notice" data-tone="bad">Your saved lessons could not be loaded. <button type="button" className="link" onClick={() => void reload()}>Try again</button></p>}

      {unfinished && (
        <section aria-labelledby="continue" className="panel flex flex-wrap items-center gap-4 !border-marigold-deep !bg-marigold-soft">
          <div className="min-w-0 flex-1"><h2 id="continue" className="text-xl font-bold">Continue where you stopped</h2><p className="text-soft">{unfinished.title}</p></div>
          <Link href={`/classroom?session=${unfinished.id}`} className="btn btn-sun btn-big">Continue lesson</Link>
        </section>
      )}

      {due.map((s) => (
        <p key={s.subject} role="status" className="notice !p-4" data-testid="test-due">
          <span className="min-w-0 flex-1 font-semibold">You have finished all the {s.title} lessons. Your subject test is ready.</span>
          <Link href={`/test?subject=${s.subject}`} className="btn btn-sun">Take the {s.title} test</Link>
        </p>
      ))}

      <nav aria-label="Learn or test" className="flex flex-wrap gap-3" data-testid="learn-test">
        <a href="#ask" className="btn btn-primary btn-big">Learn</a>
        <Link href="/test" className="btn btn-quiet btn-big">Test</Link>
      </nav>

      <nav aria-label="Play, courses and campus" className="fill-row [--min:14rem]">
        <Link href="/play" className="hub-card" data-hub="play"><span aria-hidden="true" className="hub-mark">🔥</span><span><span className="block font-display text-xl font-bold">Play</span><span className="block text-sm opacity-90">{streak ? `${streak} day streak. Keep it going!` : '10 brain games and a daily streak'}</span></span></Link>
        <Link href="/courses" className="hub-card" data-hub="courses"><span aria-hidden="true" className="hub-mark">💻</span><span><span className="block font-display text-xl font-bold">Courses</span><span className="block text-sm opacity-90">Coding, JEE and NEET</span></span></Link>
        <Link href="/club" className="hub-card" data-hub="club"><span aria-hidden="true" className="hub-mark">🌍</span><span><span className="block font-display text-xl font-bold">Globe</span><span className="block text-sm opacity-90">Nebula Network: posts, projects and your score</span></span></Link>
      </nav>

      {/* Subjects come first and big: a child taps a picture, not a sentence. */}
      {prefs.topics.length > 0 && (
        <section aria-labelledby="picked" className="panel space-y-2" data-testid="picked-topics">
          <h2 id="picked" className="text-xl font-bold">Topics I picked</h2>
          <ul className="flex flex-wrap gap-2">
            {prefs.topics.flatMap((id) => { const t = findTopic(id); return t ? [t] : []; }).slice(0, 12).map((t) => (
              <li key={t.id}><Link href={`/classroom?topic=${encodeURIComponent(t.id)}`} className="chip !min-h-10 !px-3 text-sm">{t.title} · {GRADES[t.grade].label}</Link></li>
            ))}
          </ul>
          <p className="text-sm text-soft">Change these in <Link href="/settings#learning" className="link">Settings, Learning settings</Link>.</p>
        </section>
      )}

      <section aria-labelledby="subjects">
        <h2 id="subjects" className="text-2xl">Pick a subject</h2>
        <ul className="fill-row mt-4 [--min:17rem]">
          {subjects.map((s) => {
            const all = s.chapters.flatMap((c) => c.topics);
            const completed = all.filter((t) => done.has(t.id)).length;
            const tint = subjectTint(s.id);
            return (
              <li key={s.id}><Link href={`/curriculum?grade=${profile.grade}&subject=${s.id}`} className="panel card-link flex items-center gap-4 !p-4">
                <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl" style={{ background: subjectWash(s.id), color: tint }}><SubjectIcon id={s.id} className="h-10 w-10" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-xl font-bold leading-tight">{s.title}</span>
                  <span className="mt-0.5 block text-sm text-soft tnum">{completed} of {all.length} topics completed</span>
                  <span className="meter mt-2"><span style={{ width: `${all.length ? (completed / all.length) * 100 : 0}%`, background: tint }} /></span>
                </span>
              </Link></li>
            );
          })}
        </ul>
      </section>

      {next.length > 0 && (
        <section aria-labelledby="next">
          <h2 id="next" className="text-xl">Try next</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {next.map((t) => (
              <li key={t.id}><Link href={`/classroom?topic=${t.id}`} className="group flex min-h-16 items-center gap-3 py-2">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg" style={{ background: subjectWash(t.subject), color: subjectTint(t.subject) }}><SubjectIcon id={t.subject} className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold group-hover:underline">{t.title}</span><span className="block text-sm text-soft">{t.chapter}</span></span>
                <span className="btn btn-quiet !min-h-10 !px-3 text-sm" aria-hidden="true">Start</span>
              </Link></li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
        <section aria-labelledby="recent">
          <h2 id="recent" className="text-xl">Recent lessons</h2>
          <div className="mt-3">
            {loading ? <p className="text-soft">Loading…</p> : sessions.length ? <SessionList sessions={sessions.slice(0, 5)} /> : <p className="text-soft">Your lessons will appear here after you start one.</p>}
          </div>
          <Link href="/progress" className="link mt-3 inline-flex min-h-11 items-center">See all progress</Link>
        </section>

        <div className="space-y-4">
          <details className="panel" data-testid="dashboard-voice">
            <summary className="flex min-h-11 items-center text-lg font-bold">Teacher voice{profile.voice ? '' : ' (not chosen yet)'}</summary>
            <div className="mt-3"><TeacherVoice profile={profile} onChoose={(id) => void save({ ...profile, voice: id })} /></div>
            <p className="mt-3 text-sm text-soft">The voice is separate from your cartoon teacher. <Link href="/settings" className="link">Open settings</Link></p>
          </details>

          <section aria-labelledby="books" className="panel-quiet">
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
