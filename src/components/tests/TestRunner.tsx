'use client';

import { Thinking } from '@/components/ui/Thinking';
import { useEffect, useRef, useState } from 'react';
import { useTeacher } from '@/lib/client/learner';
import { CHARACTERS } from '@/lib/characters/registry';
import type { LearnerStore, Profile } from '@/lib/storage/types';
import { clearDraft, saveDraft, type TestDraft } from '@/lib/tests/draft';
import { progressMoment, teacherLine, type TestMoment } from '@/lib/tests/feedback';
import { markLocally, scoreAttempt } from '@/lib/tests/marking';
import type { Answer, Attempt, Paper } from '@/lib/tests/types';
import { TestCompanion, useTeacherVoice, useTestSound } from './TestCompanion';
import { TestHeader } from './TestHeader';
import { TestQuestion } from './TestQuestion';
import { Verdict } from '@/components/ui/Moments';
import { companionState, markPending, MOMENT_FOR, shownAs, type Phase } from './testFlow';

/** One paper, one question at a time: answer, Next, hear how it went, Continue. */
export function TestRunner({ paper, profile, store, retryOf, draft, onDone, onLeave }: {
  paper: Paper; profile: Profile; store: LearnerStore; retryOf?: string; draft?: TestDraft; onDone(attempt: Attempt): void; onLeave(): void;
}) {
  const teacher = useTeacher().id;
  const total = paper.questions.length;
  // One id per sitting, so a save that is tried again cannot record the test twice.
  const [attemptId] = useState(() => draft?.attemptId ?? crypto.randomUUID());
  const [phase, setPhaseState] = useState<Phase>('intro');
  const [index, setIndexState] = useState(draft?.index ?? 0);
  const [answers, setAnswersState] = useState<Answer[]>(draft?.answers ?? []);
  const [selected, setSelected] = useState('');
  const [quietFor, setQuietFor] = useState('');
  const [problem, setProblem] = useState('');
  const [sound, setSound] = useTestSound();
  const voice = useTeacherVoice(profile, paper.language);
  const card = useRef<HTMLDivElement>(null);
  // The refs are the truth for locking: they change at once, before React has drawn again.
  const phaseRef = useRef<Phase>('intro');
  const indexRef = useRef(draft?.index ?? 0);
  const answersRef = useRef<Answer[]>(draft?.answers ?? []);
  const finalRef = useRef<Answer[] | null>(null);
  const savingRef = useRef(false);
  const startedAt = useRef('');
  const setPhase = (value: Phase) => { phaseRef.current = value; setPhaseState(value); };
  const goTo = (value: number) => { indexRef.current = value; setIndexState(value); };

  const question = paper.questions[Math.min(index, total - 1)];
  const last = index >= total - 1;
  const answer = phase === 'feedback' ? answers[index] : undefined;
  const shown = answer ? shownAs(answer) : undefined;
  const hasSelection = selected.trim() !== '';
  const quiet = phase === 'answering' && !hasSelection && quietFor === question.id;
  const arrival = progressMoment(index, total);
  const encourage = arrival !== 'ready';

  const moment: TestMoment = phase === 'intro' ? 'intro' : phase === 'finishing' ? 'checking' : phase === 'feedback' ? MOMENT_FOR[shown ?? 'pending'] : hasSelection ? 'selected' : arrival;
  const line = teacherLine({ moment, character: teacher, language: paper.language, index, total, seed: attemptId, name: profile.nickname });
  const state = companionState({ phase, selected: hasSelection, quiet, shown, encourage });
  const lineKey = `${phase}:${phase === 'intro' ? 'start' : question.id}:${moment}`;

  // Say each new line once; anything still playing from the line before is stopped first.
  const { speak, stop } = voice;
  useEffect(() => {
    if (sound) speak(line); else stop();
    // The line is read when its key changes, not whenever its words are re-worked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineKey, sound]);

  // After ten quiet seconds on a question the teacher waits thoughtfully. No sound, no pressure.
  useEffect(() => {
    if (phase !== 'answering' || hasSelection) return;
    const timer = setTimeout(() => setQuietFor(question.id), 10_000);
    return () => clearTimeout(timer);
  }, [phase, hasSelection, question.id]);

  // Focus follows the screen: the heading of a new question, the Continue button after an answer.
  useEffect(() => {
    if (phase === 'answering') card.current?.querySelector<HTMLElement>(`[role="radio"][tabindex="0"], input`)?.focus({ preventScroll: true });
    if (phase === 'feedback') card.current?.querySelector<HTMLElement>('[data-testid="continue"]')?.focus({ preventScroll: true });
  }, [phase, question.id]);

  async function finish() {
    if (savingRef.current) return;
    savingRef.current = true;
    setPhase('finishing');
    setProblem('');
    try {
      finalRef.current ??= await markPending(paper, profile.id, answersRef.current, profile.curriculum);
      startedAt.current ||= new Date().toISOString();
      const attempt = scoreAttempt(paper, finalRef.current, { id: attemptId, at: startedAt.current, retryOf });
      await store.saveRecord(profile.id, 'test', attempt);
      clearDraft(profile.id);
      voice.stop();
      onDone(attempt);
    } catch (error) {
      console.error(error);
      setProblem('The result could not be saved. Your answers are still here.');
      savingRef.current = false;
    }
  }

  function start() {
    if (phaseRef.current !== 'intro') return;
    if (indexRef.current >= total) return void finish();
    setPhase('answering');
  }

  /** Records one answer, keeps the test safe to resume, and shows how it went. */
  function record(made: Answer) {
    if (phaseRef.current !== 'answering') return;
    setPhase('feedback');
    const at = indexRef.current;
    answersRef.current = [...answersRef.current.slice(0, at), made];
    setAnswersState(answersRef.current);
    saveDraft({ version: 1, attemptId, profileId: profile.id, paper, retryOf, index: at + 1, answers: answersRef.current, savedAt: new Date().toISOString() });
  }

  function next() {
    if (phaseRef.current !== 'answering' || !selected.trim()) return;
    const q = paper.questions[indexRef.current];
    // Free text the app cannot judge waits to be marked together at the end.
    record(markLocally(q, selected, paper.grade) ?? { questionId: q.id, given: selected, verdict: 'unmarked' });
  }

  function skip() {
    if (phaseRef.current !== 'answering') return;
    const q = paper.questions[indexRef.current];
    record(markLocally(q, '')!);
  }

  function carryOn() {
    if (phaseRef.current !== 'feedback') return;
    if (indexRef.current >= total - 1) return void finish();
    setPhase('answering');
    goTo(indexRef.current + 1);
    setSelected('');
    window.scrollTo?.({ top: 0 });
  }

  function leave() {
    voice.stop();
    onLeave();
  }

  const resumed = Boolean(draft) && draft!.index > 0;
  // Only what the evaluation has decided is pointed at: nothing before an answer is picked, the picked
  // answer (without saying if it is right) while choosing, then the right answer or the explanation.
  const verdict = answer?.verdict;
  const pointTarget = () => {
    if (phase === 'feedback') return card.current?.querySelector(verdict === 'correct' ? '[data-anchor="correct-answer"], [data-anchor="correct-answer-feedback"]' : '[data-anchor$="answer-feedback"]') ?? null;
    return selected ? card.current?.querySelector('[data-anchor="selected-answer"]') ?? null : null;
  };
  const standBeside = () => card.current?.querySelector(phase === 'feedback' ? '[data-anchor$="answer-feedback"]' : selected ? '[data-anchor="selected-answer"]' : '[data-anchor="question-panel"]') ?? card.current ?? null;
  const name = CHARACTERS[teacher].name;

  return (
    <div className="mx-auto w-full max-w-6xl" data-testid="test-runner" data-phase={phase}>
      {(shown === 'correct' || shown === 'wrong') && <Verdict key={question.id} right={shown === 'correct'} label={shown === 'correct' ? 'Correct!' : 'Not quite'} />}
      <TestHeader paper={paper} index={index} answers={answers} phase={phase} sound={sound} onSound={setSound} onLeave={leave} disabled={phase === 'finishing' && !problem} />
      <div className="mt-4 grid gap-4 pb-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
        <TestCompanion id={teacher} state={state} line={line} talking={voice.talking} burstKey={state === 'cheering' ? question.id : undefined} pointTarget={pointTarget} standBeside={standBeside} pointKey={`${question.id}:${phase}:${selected ? 1 : 0}`} />
        <div className="mx-auto w-full min-w-0 lg:max-w-[760px]">
          {phase === 'intro' && (
            <section className="panel space-y-4 !p-6 sm:!p-8" data-testid="test-intro" aria-labelledby="test-intro-title">
              <h2 id="test-intro-title" className="font-display text-3xl font-bold">{paper.title}</h2>
              <p className="text-lg text-soft">{paper.subject === 'book' ? `From ${paper.material?.title ?? 'your book'}. ` : ''}{total} {total === 1 ? 'question' : 'questions'}</p>
              {paper.source === 'ai' && <p className="text-sm text-soft">These questions were written by the AI teacher, which can make mistakes.</p>}
              {resumed && <p className="text-lg font-bold" data-testid="welcome-back">Welcome back! You are on question {Math.min(draft!.index + 1, total)} of {total}.</p>}
              <p className="text-lg">One question at a time. There is no timer.</p>
              <button type="button" className="btn btn-sun !px-8 !text-lg" data-testid="start-test" onClick={start}>{resumed ? 'Continue test' : 'Start test'}</button>
              <span className="sr-only">Your teacher is {name}.</span>
            </section>
          )}
          {(phase === 'answering' || phase === 'feedback') && (
            <>
              <TestQuestion
                key={question.id} ref={card} question={question} index={index} selected={selected} onSelect={setSelected} onEnter={next}
                studentRef={profile.id} answer={answer} teacherText={line} onContinue={carryOn} last={last} onRead={sound ? () => voice.speak(question.prompt) : undefined}
              />
              {phase === 'answering' && (
                <div className="sticky bottom-0 z-10 mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-line bg-paper p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
                  <button type="button" className="btn btn-sun !px-8 !text-lg" data-testid="next" disabled={!hasSelection} onClick={next}>Next</button>
                  <button type="button" className="btn btn-quiet" data-testid="skip" onClick={skip}>Skip this question</button>
                </div>
              )}
            </>
          )}
          {phase === 'finishing' && (
            <section className="panel space-y-3 !p-6" data-testid="finishing">
              {problem ? (
                <>
                  <p role="alert" className="font-bold text-danger">{problem}</p>
                  <button type="button" className="btn btn-sun" data-testid="finish-retry" onClick={() => void finish()}>Try again</button>
                </>
              ) : (
                <div className="grid justify-items-center gap-3">
                  <p className="font-display text-xl font-bold">Checking your answers…</p>
                  <Thinking active kind="marking" />
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
