'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { CHARACTERS, type CharacterId } from '@/lib/characters/registry';
import { NOT_DEFINED, resultBand, teacherLine } from '@/lib/tests/feedback';
import { studyReport, type TopicResult } from '@/lib/tests/report';
import { rightAnswer, type Attempt } from '@/lib/tests/types';
import type { Profile } from '@/lib/storage/types';
import { CharacterBurst } from '../characters/CharacterBurst';
import { CharacterFigure } from '../characters/CharacterFigure';
import { usePointAt } from '../characters/usePointAt';
import { useTeacherVoice, useTestSound } from './TestCompanion';
import { SHOWN_MARK, shownAs } from './testFlow';
import { Icon } from '@/components/ui/Icon';

function Topics({ title, topics, empty }: { title: string; topics: TopicResult[]; empty: string }) {
  return (
    <div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {topics.length ? <ul className="mt-1 list-disc pl-5">{topics.map((t) => <li key={t.topic}>{t.topic} ({t.correct} of {t.marked})</li>)}</ul> : <p className="mt-1 text-soft">{empty}</p>}
    </div>
  );
}

/** Who is looking at the report, so their own teacher can celebrate with them. Absent in the parent area. */
export interface Viewer { profile: Profile; teacher: CharacterId; /** Just finished: the teacher speaks and celebrates. Past tests are reviewed quietly. */ live: boolean }

function Scoreboard({ attempt, accuracy }: { attempt: Attempt; accuracy: number | null }) {
  const counts = attempt.answers.reduce((n, a) => {
    const shown = shownAs(a);
    n[shown]++;
    return n;
  }, { correct: 0, wrong: 0, skipped: 0, pending: 0 });
  const tiles = [
    ['result-correct', counts.correct, 'Right'], ['result-wrong', counts.wrong, 'Not right'], ['result-skipped', counts.skipped, 'Skipped'], ['result-unmarked', counts.pending, 'To be checked'],
  ] as const;
  return (
    <div className="space-y-3">
      <p className="font-display text-5xl font-bold" data-testid="score">{attempt.correct} of {attempt.marked}</p>
      <p className="text-lg"><span data-testid="accuracy">{accuracy === null ? 'Not marked' : `${accuracy}%`}</span><span className="sr-only"> right</span></p>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map(([id, n, label]) => (
          <li key={id} className="rounded-xl border border-line bg-surface px-3 py-2 text-ink">
            <span className="font-display text-2xl font-bold" data-testid={id}>{n}</span> <span className="text-soft">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Hero({ attempt, viewer, accuracy }: { attempt: Attempt; viewer: Viewer; accuracy: number | null }) {
  const band = resultBand(attempt.correct, attempt.marked);
  const happy = band === 'high' || band === 'medium';
  const language = attempt.paper.language;
  const line = teacherLine({ moment: 'complete', character: viewer.teacher, language, index: 0, total: attempt.total, seed: attempt.id, band, name: viewer.profile.nickname });
  const [sound] = useTestSound();
  const voice = useTeacherVoice(viewer.profile, language);
  const { speak, stop } = voice;
  // First the reaction to the score; then the teacher turns to the review and practice choices and points at them.
  const figure = useRef<HTMLDivElement>(null);
  const [reacted, setReacted] = useState(!viewer.live);
  useEffect(() => { const t = setTimeout(() => setReacted(true), 2800); return () => clearTimeout(t); }, []);
  const point = usePointAt(viewer.teacher, figure, () => (reacted ? document.querySelector('[data-anchor="review-action"]') : null), `${attempt.id}:${reacted}`);
  useEffect(() => {
    if (viewer.live && sound) speak(line);
    return stop;
    // Said once when the results appear.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const name = CHARACTERS[viewer.teacher].name;
  return (
    <section className="rounded-[var(--radius-card)] p-5 sm:p-7" style={{ background: 'var(--hero)', color: 'var(--hero-ink)' }} data-testid="results-hero" data-anchor="score-panel" data-band={band} aria-labelledby="results-title">
      <div className="grid items-center gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
        <div className="mx-auto flex flex-col items-center gap-3 md:mx-0">
          <div className="relative" ref={figure}>
            <CharacterFigure id={viewer.teacher} state={reacted && point !== null ? 'explaining' : happy ? 'celebrating' : 'encouraging'} point={reacted ? point : null} talking={voice.talking} className="h-36 w-auto sm:h-40" label={`${name}, your teacher`} />
            {viewer.live && happy && <CharacterBurst id={viewer.teacher} />}
          </div>
        </div>
        <div className="space-y-4">
          <h2 id="results-title" className="font-display text-2xl font-bold sm:text-3xl">{attempt.paper.title}: results</h2>
          <p className="rounded-[var(--radius-card)] bg-surface px-4 py-3 text-lg font-bold text-ink" data-testid="teacher-line" aria-live="polite">{line}</p>
          <Scoreboard attempt={attempt} accuracy={accuracy} />
          {band === 'low' && <p className="rounded-xl bg-surface px-4 py-3 text-ink" data-testid="not-defined">{NOT_DEFINED[language === 'ta' || language === 'te' ? language : 'en']}</p>}
        </div>
      </div>
    </section>
  );
}

/** One test's marks, every answer with its explanation, and what to study next. */
export function StudyReport({ attempt, viewer }: { attempt: Attempt; viewer?: Viewer }) {
  const report = studyReport(attempt);
  const jump = () => {
    const list = document.getElementById('review-answers');
    list?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    list?.focus({ preventScroll: true });
  };
  return (
    <article className="space-y-5" data-testid="study-report">
      {viewer ? <Hero attempt={attempt} viewer={viewer} accuracy={report.accuracy} /> : (
        <div className="panel space-y-3">
          <h2 className="font-display text-2xl font-bold">Study report: {attempt.paper.title}</h2>
          <Scoreboard attempt={attempt} accuracy={report.accuracy} />
        </div>
      )}
      <p className="text-sm text-soft">{new Date(attempt.at).toLocaleString('en-IN')}. Questions {attempt.paper.source === 'ai' ? 'written by the AI teacher, which can make mistakes' : 'made and checked by the app'}.</p>
      <div className="panel grid gap-4 sm:grid-cols-2">
        <Topics title="Understood well" topics={report.strong} empty="Nothing here yet." />
        <Topics title="Needs practice" topics={report.weak} empty="No topic stands out as needing practice." />
        <div className="sm:col-span-2">
          <h3 className="font-display text-lg font-bold">What to study next</h3>
          <ul className="mt-2 space-y-2">{report.suggestions.map((s) => <li key={s.text}>{s.href ? <Link href={s.href} className="btn btn-quiet !justify-start text-left">{s.text}</Link> : s.text}</li>)}</ul>
          {viewer && <button type="button" className="btn btn-primary mt-3" data-anchor="review-action" onClick={jump}>Review answers</button>}
        </div>
      </div>
      <section aria-labelledby="review-title">
        <h3 id="review-title" tabIndex={-1} className="font-display text-xl font-bold outline-none">Review your answers</h3>
        <ol id="review-answers" tabIndex={-1} className="mt-3 space-y-3 outline-none">
          {attempt.paper.questions.map((question, i) => {
            const answer = attempt.answers.find((a) => a.questionId === question.id);
            const shown = answer ? shownAs(answer) : 'pending';
            const mark = SHOWN_MARK[shown];
            const border = shown === 'correct' ? 'border-leaf' : shown === 'wrong' ? 'border-danger' : 'border-marigold';
            return (
              <li key={question.id} className={`rounded-xl border-2 bg-surface p-4 ${border}`} data-testid="reviewed" data-verdict={answer?.verdict ?? 'unmarked'} data-shown={shown}>
                <p className="text-sm font-bold"><Icon name={mark.icon} size={16} className="mr-1" />{mark.text}. {question.topic}{question.page ? ` (page ${question.page})` : ''}</p>
                <p className="mt-1 font-display text-lg font-bold">{i + 1}. {question.prompt}</p>
                <p className="mt-1" data-testid="review-given">{shown === 'skipped' ? <strong>Skipped</strong> : <>Your answer: <strong>{answer?.given || 'none'}</strong></>}</p>
                {shown !== 'correct' && <p data-testid="review-right">Right answer: <strong>{rightAnswer(question)}</strong></p>}
                <p className="mt-1 text-soft">{question.explanation}</p>
                {answer?.feedback && <p className="mt-1">{answer.feedback}</p>}
              </li>
            );
          })}
        </ol>
      </section>
    </article>
  );
}
