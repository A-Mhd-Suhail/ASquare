'use client';

import type { CourseId } from '@/lib/courses';
import { Thinking } from '@/components/ui/Thinking';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Board } from '@/components/board/Board';
import { useServerStatus, type ServerStatus } from '@/lib/client/status';
import { useLearner } from '@/lib/client/learner';
import { findTopic } from '@/lib/curriculum';
import { matchChoice } from '@/lib/scene/math';
import { GRADES, isEarlyYears, isUpperSchool, type GradeId } from '@/lib/grades';
import { asLanguage, LANGUAGE_IDS, LANGUAGES } from '@/lib/languages';
import { uiText } from '@/lib/ui-text';
import type { LearnerStore, Profile } from '@/lib/storage/types';
import { TeacherStage, type TeacherMood } from './TeacherStage';
import { asCharacter } from '@/lib/characters/registry';
import { useClassroom } from './useClassroom';
import { StyleBar } from './StyleBar';
import { useLearningPrefs } from '@/lib/client/learning-prefs';
import { useListening } from './useListening';
import { addReport } from '@/lib/storage/reports';
import { sendReport } from '@/lib/client/report';
import { TeacherGate } from '@/components/ui/SiteHeader';
import { StudentLogin } from '@/components/ui/StudentLogin';
import { TestOffer } from './TestOffer';
import { DoubtMoment, Verdict } from '@/components/ui/Moments';
import { useWideLesson } from '@/lib/client/wide';
import { PermissionLink } from '@/components/ui/PermissionLink';
import { TeacherVoice } from './TeacherVoice';
import { HandToggle } from '@/components/hands/HandControl';
import { Hologram } from '@/components/hands/Hologram';
import { pickModel } from '@/lib/hologram/view';
import type { Model } from '@/lib/hologram/models';
import { boardAt } from '@/lib/scene/reduce';

/** What the teacher says as a hand goes up, as a doubt arrives, and when an answer is checked. */
const MOMENTS = {
  en: { yes: 'Yes? Tell me your doubt.', okay: 'Okay! Let me explain.', right: 'Correct!', wrong: 'Not quite' },
  ta: { yes: 'சொல்லு, என்ன சந்தேகம்?', okay: 'சரி! விளக்குகிறேன்.', right: 'சரியான விடை!', wrong: 'சரியில்லை' },
  te: { yes: 'చెప్పు, ఏం సందేహం?', okay: 'సరే! వివరిస్తాను.', right: 'సరైన జవాబు!', wrong: 'సరికాదు' },
};

export const suggestions = (grade: GradeId) => {
  if (isEarlyYears(grade)) return ['Teach me A, B, C', 'Teach me numbers from 1 to 10', 'Teach me shapes'];
  if (!isUpperSchool(grade)) return ['Teach me addition', 'Teach me fractions', 'Why do plants need sunlight?'];
  if (grade === 'c11' || grade === 'c12') return ['Explain projectile motion', 'What is a derivative?', 'How do chemical bonds form?'];
  if (grade === 'c9' || grade === 'c10') return ['Explain Newton’s laws of motion', 'How do I solve a quadratic equation?', 'How does photosynthesis work?'];
  return ['Explain integers on a number line', 'How do I solve a linear equation?', 'Why does the Moon have phases?'];
};

/** Shown when the device cannot speak the language of the answer. */
const NO_VOICE: Record<string, string> = {
  en: 'This device has no English voice, so the words are shown instead.',
  ta: 'இந்தக் கருவியில் தமிழ் குரல் இல்லை, அதனால் சொற்கள் காட்டப்படுகின்றன. (This device has no Tamil voice, so the words are shown instead.)',
  te: 'ఈ పరికరంలో తెలుగు గొంతు లేదు, అందుకే మాటలు చూపిస్తున్నాం. (This device has no Telugu voice, so the words are shown instead.)',
};

export interface Start { sessionId?: string; topicId?: string; question?: string; material?: { id: string; page: number }; course?: CourseId }

const icon = (d: string) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const ICON = {
  pause: 'M8 5v14M16 5v14', play: 'M7 4l12 8-12 8z', replay: 'M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5', restart: 'M6 5v14M20 5l-10 7 10 7z', skip: 'M5 5l10 7-10 7zM19 5v14',
  sound: 'M4 9v6h4l5 4V5L8 9zM17 9a4 4 0 0 1 0 6M20 6a8 8 0 0 1 0 12', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6', mic: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3',
  hand: 'M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v7M14 10V5.5a1.5 1.5 0 0 1 3 0V14c0 4-2.5 7-6 7-3 0-4-1.5-7-6a1.5 1.5 0 0 1 2.5-1.5L8 15',
  notes: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h3', back: 'M15 5l-7 7 7 7', new: 'M12 5v14M5 12h14',
};

const PACE_LABELS = { slow: '0.8×', normal: '1×', fast: '1.2×' } as const;

function SourceTag({ source, status }: { source?: string; status: ServerStatus | null }) {
  if (!source) return null;
  const text = source === 'builtin' ? 'Built-in lesson' : source === 'safety' ? 'Safety message' : status?.mock ? 'Test mode answer' : 'AI teacher';
  return <span className="tag" data-testid="source">{text}</span>;
}

function Session({ profile, store, start, status }: { profile: Profile; store: LearnerStore; start: Start; status: ServerStatus }) {
  const { save } = useLearner();
  const { prefs, update: updatePrefs } = useLearningPrefs(profile.id);
  const room = useClassroom(profile, store, status.voice, start.course, prefs.style);
  const { state, director, startLesson, restore } = room;
  const [text, setText] = useState('');
  const [notes, setNotes] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [reported, setReported] = useState<{ id: string; sent: boolean } | null>(null);
  const [loadProblem, setLoadProblem] = useState<string | null>(null);
  const begun = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  /** Bumped when a step or the lesson is replayed, so the teacher counts it again from the start. */
  const [replays, setReplays] = useState(0);
  /** How many times the hand has gone up, so each gets its own greeting. */
  const [hands, setHands] = useState(0);
  const { wide, turned, toggle: turn } = useWideLesson();

  /** The 3D view that is open, and whether the lesson should carry on when it closes. */
  const [solid, setSolid] = useState<{ model: Model; resume: boolean } | null>(null);

  const active = director.active();
  const latest = active ?? state.tracks[state.tracks.length - 1];
  const { phase } = state;
  const finished = phase === 'finished';

  const submit = useCallback((message: string, eventAt?: number) => {
    const value = message.trim();
    if (!value) return;
    setText('');
    const current = director.getState();
    // A typed or spoken reply to a practice question answers it.
    const track = director.active();
    if (track?.check && !track.check.resolved) {
      const choice = matchChoice(value, track.steps[track.check.stepIndex].check!.choices);
      if (choice >= 0) {
        director.resume();
        director.answerCheck(choice);
        return;
      }
    }
    const wantsNewLesson = /^(teach|start)\b/i.test(value) && current.phase === 'finished';
    if (current.tracks.length === 0 || wantsNewLesson) startLesson(value);
    else if (current.phase === 'clarifying' || director.active()?.clarify) director.answerClarification(value);
    else director.ask(value, eventAt);
  }, [director, startLesson]);

  const mic = useListening({
    director, allowed: profile.voiceInput, serverStt: status.voice.serverStt, browserCloud: status.voice.browserCloud,
    language: asLanguage(profile.language), studentRef: profile.id,
    sessionRef: '', onQuestion: submit,
  });

  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    if (start.sessionId) {
      store.getSession(profile.id, start.sessionId)
        .then((saved) => (saved ? restore(saved) : setLoadProblem('That lesson was not found for this learner.')))
        .catch(() => setLoadProblem('The saved lesson could not be loaded.'));
      return;
    }
    const topic = start.topicId ? findTopic(start.topicId) : undefined;
    // Deferred so React's development double mount does not start two lessons.
    const timer = setTimeout(() => {
      if (topic) startLesson(topic.prompt, topic.id);
      else if (start.question) startLesson(start.question.slice(0, 500), undefined, start.material);
    }, 0);
    return () => { clearTimeout(timer); begun.current = false; };
  }, [start, store, profile.id, startLesson, restore]);

  // A child who looks away misses nothing: the lesson and the microphone stop until they come back.
  const hide = useRef(() => {});
  useEffect(() => { hide.current = () => { mic.cancel(); director.interrupt(); }; }, [mic, director]);
  useEffect(() => {
    const away = () => { if (document.visibilityState === 'hidden') hide.current(); };
    document.addEventListener('visibilitychange', away);
    return () => document.removeEventListener('visibilitychange', away);
  }, []);

  function viewIn3D() {
    if (!latest) return;
    const model = pickModel({ title: latest.title, request: latest.request, visuals: boardAt(latest.steps, latest.cursor).map((e) => e.visual) });
    // The lesson waits, so nothing is missed while the picture is being turned about.
    const teaching = ['teaching', 'returning'].includes(director.getState().phase);
    mic.cancel();
    if (teaching) director.interrupt();
    setSolid({ model, resume: teaching });
  }
  const close3D = () => { if (solid?.resume) director.resume(); setSolid(null); };

  const toggle = useCallback((eventAt?: number) => {
    const current = director.getState().phase;
    if (current === 'paused') director.resume();
    else director.interrupt(eventAt);
  }, [director]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') mic.cancel();
      const target = event.target as HTMLElement;
      if (target.closest?.('[role="dialog"]')) return;
      if (event.code !== 'Space' || event.repeat || target.closest('input, textarea, select, button, a, [role="button"]')) return;
      event.preventDefault();
      toggle(event.timeStamp);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, mic]);

  const mood: TeacherMood = mic.listening ? 'listening' : state.sounding ? 'speaking' : phase === 'teaching' || phase === 'returning' ? 'explaining' : phase === 'preparing' ? 'thinking' : phase === 'paused' ? 'paused' : 'waiting';
  const busy = phase === 'teaching' || phase === 'returning' || phase === 'preparing';
  const check = phase !== 'idle' && active?.check && !active.check.resolved ? active.steps[active.check.stepIndex]?.check : undefined;
  const t = uiText(asLanguage(profile.language));
  const caption = phase === 'preparing' ? (active?.steps.length ? t.gettingNext : t.thinking)
    : phase === 'finished' ? t.finished
    : phase === 'idle' ? t.idle
    : state.caption;
  const inDoubt = state.stack.length > 1;
  const moments = MOMENTS[asLanguage(profile.language) as keyof typeof MOMENTS] ?? MOMENTS.en;
  const needsSetup = active?.error && ['ai_not_configured', 'access_required', 'consent_required', 'ai_setup'].includes(active.error.code);
  /** A grown-up can put these right in the app, after which the same question can be sent again. */
  const allowable = active?.error && ['access_required', 'consent_required'].includes(active.error.code);

  return (
    <div className="flex h-dvh flex-col gap-2 p-2 sm:px-3" data-testid="classroom" data-phase={phase} data-wide={wide || undefined} data-turned={turned || undefined}>
      {/* A slim, quiet frame: the board is the screen, the lesson needs nothing else around it. */}
      <header className="flex items-center gap-x-1 sm:gap-3">
        <Link href="/dashboard" className="btn btn-tool !px-3" aria-label="Back to my learning">{icon(ICON.back)}</Link>
        <div className="min-w-0 flex-1 max-sm:sr-only">
          <h1 className="truncate text-lg sm:text-xl" data-testid="lesson-title">{state.tracks[0]?.title ?? 'Classroom'}</h1>
          <p className="hidden items-center gap-2 overflow-hidden whitespace-nowrap text-sm text-soft lg:flex lg:flex-wrap">
            <span><span aria-hidden="true">{profile.avatar} </span>{profile.nickname}, {GRADES[profile.grade].label}</span>
            <SourceTag source={latest?.source} status={status} />
            {status.mock && <span className="tag !bg-red-100 !text-danger" data-testid="mock-banner">TEST MODE: mock AI, not a real teacher</span>}
          </p>
        </div>
        <div className="flex flex-1 items-center justify-end gap-1 sm:flex-none sm:gap-2">
        <select
          className="field !min-h-11 !w-auto shrink-0 !py-1 !pl-3 !pr-8 text-sm sm:text-base" aria-label="Language" data-testid="lesson-language" value={asLanguage(profile.language)} disabled={mic.listening}
          onChange={(e) => { room.retrySound(); void save({ ...profile, language: asLanguage(e.target.value) }).catch(() => setLoadProblem('The language could not be saved.')); }}
        >
          {LANGUAGE_IDS.map((id) => <option key={id} value={id}>{LANGUAGES[id].own}</option>)}
        </select>
        <button type="button" className="btn btn-tool rotate-btn !px-3" aria-pressed={turned} aria-label={turned ? 'Leave the wide view' : 'Wide view'} title="Wide view" onClick={() => void turn()}>{icon('M3 8h18v9H3zM8 4.5a9 9 0 0 1 8 0M16 4.5V2m0 2.5h-2.5')}</button>
        {state.tracks.length > 0 && <button type="button" className="btn btn-tool" onClick={() => { mic.cancel(); room.clear(); setTimeout(() => input.current?.focus(), 0); }}>{icon(ICON.new)}<span className="hidden sm:inline">{t.newLesson}</span></button>}
        <button type="button" className="btn btn-tool" aria-expanded={voiceOpen} aria-controls="teacher-voice-panel" data-testid="voice-button"
          onClick={() => {
            // The lesson waits while a voice is chosen, so the preview is not talked over.
            if (!voiceOpen && director.getState().phase === 'teaching') { mic.cancel(); director.interrupt(); }
            setVoiceOpen((v) => !v);
          }}>{icon(ICON.sound)}<span className="hidden sm:inline">{t.teacherVoice}</span></button>
        <button type="button" className="btn btn-tool" aria-expanded={notes} aria-controls="lesson-notes" onClick={() => setNotes((v) => !v)}>{icon(ICON.notes)}<span className="hidden sm:inline">{t.lessonNotes}</span></button>
        <HandToggle className="btn btn-tool !px-3" />
        </div>
      </header>

      <StyleBar value={prefs.style} language={asLanguage(profile.language)} onChange={(style) => updatePrefs({ style })} />

      <div className="relative flex min-h-0 flex-1 gap-3">
        <main id="main" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="thinking-center" data-testid={phase === 'preparing' && !mic.listening ? 'thinking' : undefined}>
            <Thinking active={phase === 'preparing' && !mic.listening} language={asLanguage(profile.language)}
              kind={active?.steps.length ? 'next' : active?.kind === 'doubt' ? 'doubt' : 'lesson'} />
          </div>
          {hands > 0 && phase === 'paused' && <DoubtMoment key={`hand-${hands}`} say={moments.yes} />}
          {active?.kind === 'doubt' && <DoubtMoment key={active.id} say={moments.okay} question={active.request} />}
          {active?.check?.chosen !== undefined && <Verdict key={`${active.id}:${active.check.stepIndex}:${active.check.attempts}`} right={Boolean(active.check.correct)} label={active.check.correct ? moments.right : moments.wrong} />}
          {latest && latest.steps.length > 0 && (
            <button type="button" className="btn btn-sun view-3d" data-testid="view-3d" onClick={viewIn3D}>{icon('M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9')} View in 3D</button>
          )}
          {prefs.style === 'audio' && latest && (
            <div className="podcast-card" data-testid="podcast" aria-live="polite">
              <p className="podcast-kicker">Audio lesson</p>
              <p className="podcast-line">{state.caption || latest.title}</p>
            </div>
          )}
          <Board
            asking={phase === 'paused'}
            tracks={state.tracks}
            activeId={active?.id}
            animator={room.animator}
            grade={profile.grade}
            doubtHeading={t.yourQuestion}
            onViewport={(element) => { boardRef.current = element; }}
            stage={(
              <TeacherStage id={asCharacter(profile.teacher)} mood={mood} words={t.moods} board={boardRef}
                celebrate={Boolean(active?.check?.resolved && active.check.correct && active.cursor === active.check.stepIndex)}
                step={`${active?.id ?? ''}:${active?.cursor ?? -1}:${phase}`} stepKey={`${active?.id ?? ''}:${active?.cursor ?? -1}:${replays}`} say={active?.steps[active.cursor]?.say ?? ''} />
            )}
            empty={(
              <div className="max-w-md">
                <p className="font-display text-xl font-bold sm:text-4xl">{loadProblem ?? t.greeting(profile.nickname)}</p>
                <div className="mt-3 flex flex-col items-stretch gap-2 sm:mt-5 sm:gap-3">
                  {suggestions(profile.grade).map((s) => <button key={s} type="button" className="btn btn-sun btn-big max-sm:!min-h-11 max-sm:!py-2 max-sm:!text-base" onClick={() => startLesson(s)}>{s}</button>)}
                  <Link href="/books" className="btn btn-quiet">Teach me from my book or a page</Link>
                </div>
              </div>
            )}
          />
        </main>
        {voiceOpen && (
          <aside id="teacher-voice-panel" aria-label="Teacher voice" className="panel absolute inset-y-0 right-0 z-30 w-[min(24rem,100%)] overflow-y-auto !p-4 shadow-xl lg:static lg:shadow-none">
            <div className="mb-2 flex justify-end"><button type="button" className="btn btn-quiet !min-h-9" onClick={() => setVoiceOpen(false)}>{t.close}</button></div>
            <TeacherVoice profile={profile} allowRemote={status.voice.browserCloud} onChoose={(id) => void save({ ...profile, voice: id }).catch(() => setLoadProblem('The voice could not be saved.'))} />
          </aside>
        )}
        {notes && (
          <aside id="lesson-notes" aria-label="Lesson notes" className="panel absolute inset-y-0 right-0 z-20 w-[min(22rem,100%)] overflow-y-auto !p-4 shadow-xl lg:static lg:shadow-none">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{t.lessonNotes}</h2>
              <button type="button" className="btn btn-quiet !min-h-9 !px-3" onClick={() => setNotes(false)}>{t.close}</button>
            </div>
            {state.tracks.length === 0 && <p className="mt-3 text-soft">{t.notesEmpty}</p>}
            <ol className="mt-3 space-y-4" data-testid="history">
              {state.tracks.map((t) => (
                <li key={t.id}>
                  <p className="rounded-xl bg-marigold-soft px-3 py-2 font-bold">{t.request}</p>
                  <div className="mt-2 space-y-1 pl-3">
                    {t.steps.slice(0, t.cursor + 1).map((s, i) => <p key={i}>{s.say}</p>)}
                    {t.clarify && <p>{t.clarify.question}</p>}
                    {t.error && <p className="text-danger">{t.error.message}</p>}
                  </div>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>

      {solid && <Hologram model={solid.model} onClose={close3D} />}

      <section aria-label="Teacher and your questions" className="panel flex flex-col gap-1.5 !p-2 sm:!px-3">
        {(room.soundProblem || mic.message || room.saveProblem || (active?.notices.length ?? 0) > 0) && (
          <div className="flex flex-col gap-2" aria-live="polite">
            {room.soundProblem && <p className="notice" data-testid="sound-problem">{NO_VOICE[room.soundProblem.language ?? ''] ?? 'Sound is not playing, so the words are shown instead.'}<button type="button" className="btn btn-quiet !min-h-9" onClick={() => { room.retrySound(); director.replayStep(); }}>Try sound again</button></p>}
            {mic.message && <p className="notice" data-testid="mic-message">{mic.message}{mic.resend && <button type="button" className="btn btn-quiet !min-h-9" onClick={mic.resend}>Send it again</button>}<button type="button" className="link" onClick={mic.clearMessage}>OK</button></p>}
            {room.saveProblem && <p className="notice" data-tone="bad">Progress could not be saved on this device.</p>}
            {active?.notices.map((n) => <p key={n} className="notice !py-2 text-sm" data-tone="info">{n}</p>)}
          </div>
        )}

        {state.tracks[0]?.material && <p className="notice !py-2 text-sm" data-tone="info" data-testid="from-book">Teaching from your uploaded book, page {state.tracks[0].material.page}. <Link href={`/books?open=${state.tracks[0].material.id}&page=${state.tracks[0].material.page}`} className="link">See the page</Link></p>}
        <TestOffer profile={profile} store={store} topicId={state.tracks[0]?.topicId} finished={finished && state.tracks[0]?.stream === 'complete'} />
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className={`min-h-6 text-base leading-snug sm:text-lg ${isEarlyYears(profile.grade) ? '!text-lg sm:!text-xl' : ''}`} aria-live="polite" data-testid="caption">
              <span key={caption}>{mic.listening ? (mic.transcript || 'Getting the microphone ready…') : caption}</span>
            </p>
            {phase === 'error' && active?.error && (active.error.retryable || inDoubt || needsSetup) && (
              <div role="alert" className="mt-2 flex flex-wrap items-center gap-2" data-testid="error">
                {(active.error.retryable || allowable) && <button type="button" className="btn btn-primary" onClick={() => director.retry()}>{t.tryAgain}</button>}
                {inDoubt && <button type="button" className="btn btn-sun" onClick={() => director.leaveDoubt()}>{t.backToLesson}</button>}
                {needsSetup && (active.error.code === 'consent_required'
                  ? <PermissionLink student={profile.id} />
                  : <Link href="/admin?tab=setup" className="btn btn-quiet">Open setup</Link>)}
              </div>
            )}

            {phase === 'clarifying' && active?.clarify && (
              <div className="mt-2 flex flex-wrap gap-2" data-testid="clarify">
                {active.clarify.options.map((o) => <button key={o} type="button" className="btn btn-quiet" onClick={() => director.answerClarification(o)}>{o}</button>)}
              </div>
            )}

            {check && (phase === 'checking' || phase === 'teaching') && active?.check && (
              <div className="mt-2 flex flex-wrap items-center gap-2" data-testid="check" role="group" aria-label={check.question}>
                {phase === 'checking' && active.check.attempts > 0 && <p className="w-full font-bold">{check.question}</p>}
                {check.choices.map((choice, i) => <button key={choice} type="button" className="btn btn-quiet min-w-16 !text-lg" onClick={() => director.answerCheck(i)} disabled={phase !== 'checking'}>{choice}</button>)}
                <button type="button" className="link text-sm" data-testid="skip-check" onClick={() => director.skipCheck()}>{t.skip}</button>
              </div>
            )}
          </div>
        </div>

        {/* Two big buttons a child can find without reading: hold the lesson, or raise a doubt.
            Everything else is a small quiet tool beside them. */}
        {/* On a wide screen the buttons and the question box share one line, so the board gets the height. */}
        <div className="flex flex-col gap-1.5 xl:flex-row xl:items-center xl:gap-3">
        <div className="flex flex-wrap items-center gap-2 xl:shrink-0 xl:flex-nowrap">
          <div className="flex shrink-0 items-center gap-2">
          {phase === 'paused'
            ? <button type="button" className="btn btn-primary max-sm:!min-h-11" onClick={() => director.resume()} data-testid="continue">{icon(ICON.play)} {t.continue}</button>
            : <button type="button" className="btn btn-primary max-sm:!min-h-11" disabled={!busy} onClick={(e) => director.interrupt(e.timeStamp)} data-testid="pause">{icon(ICON.pause)} {t.pause}</button>}
          {/* Always there once a lesson exists: after a pause, an answer or a failure, the next doubt can be asked at once. */}
          <button type="button" className="btn btn-sun max-sm:!min-h-11" disabled={state.tracks.length === 0} data-testid="raise-hand"
            onClick={(e) => { mic.cancel(); director.interrupt(e.timeStamp); setHands((n) => n + 1); input.current?.focus(); }}>{icon(ICON.hand)} {t.doubt}</button>
          </div>
          <div className="flex basis-full items-center justify-between gap-1 sm:basis-0 sm:flex-1 sm:flex-wrap sm:justify-end xl:basis-auto xl:flex-none xl:flex-nowrap">
          <button type="button" className="btn btn-tool !min-h-11 !px-3" onClick={() => { setReplays((n) => n + 1); director.replayStep(); }} disabled={!latest || latest.cursor < 0} aria-label={t.replayStep} title={t.replayStep}>{icon(ICON.replay)}</button>
          <button type="button" className="btn btn-tool !min-h-11 !px-3" onClick={() => { setReplays((n) => n + 1); director.replayLesson(); }} disabled={!state.tracks[0]?.steps.length} aria-label={t.replayLesson} title={t.replayLesson}>{icon(ICON.restart)}</button>
          <button type="button" className="btn btn-tool !min-h-11 !px-3" data-testid="next-step" onClick={() => director.skipStep()} disabled={!['teaching', 'paused'].includes(phase)} aria-label={t.nextStep} title={t.nextStep}>{icon(ICON.skip)}</button>
          <button type="button" className="btn btn-tool !min-h-11 !px-3" disabled={room.silent} data-testid="mute" onClick={() => room.setMuted(!room.muted)} aria-pressed={room.muted} aria-label={room.muted ? t.soundOn : t.soundOff} title={room.muted ? 'Sound is off' : 'Sound is on'}>{icon(room.muted ? ICON.mute : ICON.sound)}</button>
          <button type="button" className="btn btn-tool !min-h-11 !px-3 text-sm" onClick={room.changePace} data-testid="pace" aria-label={`${PACE_LABELS[room.pace]} speaking speed. Change`} title="Speaking speed, from the next step">{PACE_LABELS[room.pace]}</button>
          {inDoubt && phase !== 'error' && <button type="button" className="btn btn-quiet !min-h-11" onClick={() => director.leaveDoubt()}>{t.backToLesson}</button>}
          {inDoubt && phase !== 'error' && <button type="button" className="btn btn-quiet !min-h-11" data-testid="step-before" onClick={() => director.leaveDoubt({ stepBack: true })}>{t.stepBefore}</button>}
          {profile.voiceInput && (
            <label className="flex min-h-11 items-center gap-2 text-sm max-sm:text-[11px] max-sm:leading-tight sm:ml-auto sm:basis-auto sm:whitespace-nowrap" title="Works best with headphones">
              <input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={mic.handsFree} onChange={(e) => mic.setHandsFree(e.target.checked)} />
              {t.stopWhenISpeak}
            </label>
          )}
          {finished && <span className="sr-only" role="status">Lesson finished</span>}
          </div>
        </div>

        <form className="flex min-w-0 gap-2 xl:flex-1" data-testid="question-form" onSubmit={(e) => { e.preventDefault(); mic.cancel(); submit(text, e.timeStamp); }}>
          <label htmlFor="question" className="sr-only">{t.typeQuestion}</label>
          <input id="question" ref={input} className="field" value={text} maxLength={500} autoComplete="off"
            placeholder={state.tracks.length ? t.typeDoubt : t.typeLearn}
            // Typing is an interruption too: the board waits while the child writes.
            onChange={(e) => { if (!text && e.target.value) director.interrupt(e.timeStamp); setText(e.target.value); }} />
          <button type="button" className={`btn !px-4 ${mic.listening ? 'btn-danger' : 'btn-quiet'}`} data-testid="mic"
            onClick={(e) => (mic.listening ? mic.stop() : mic.start(e.timeStamp))} aria-pressed={mic.listening}
            aria-label={mic.listening ? t.stopListening : t.askByVoice}>
            {icon(ICON.mic)}{mic.listening && <span>{t.done}</span>}
          </button>
          <button type="submit" className="btn btn-primary" disabled={!text.trim()}>{t.ask}</button>
        </form>
        </div>
        <p className="flex flex-wrap items-center gap-x-3 text-[11px] leading-tight text-soft sm:text-xs" data-testid="ai-notice">
          <span>{t.aiNotice}</span>
          {latest && latest.steps.length > 0 && (reported?.id === latest.id
            ? <span role="status">{reported.sent ? t.reportSent : t.reported}</span>
            : <button type="button" className="link" onClick={async () => {
              const report = { title: latest.title, question: latest.request, answer: latest.steps.map((s) => s.say).join(' ') };
              const saved = addReport({ profileId: profile.id, ...report });
              const sent = await sendReport(report);
              if (saved || sent) setReported({ id: latest.id, sent });
            }}>{t.report}</button>)}
        </p>
      </section>
    </div>
  );
}

export function Classroom({ start }: { start: Start }) {
  const { ready, store, profile, signedIn } = useLearner();
  const { status, failed, refresh } = useServerStatus();
  if (!ready || !store || (!status && !failed)) return <main id="main" className="grid h-dvh place-items-center"><p role="status">Opening the classroom…</p></main>;
  if (!profile || signedIn !== profile.id) return <StudentLogin />;
  if (!status) {
    return (
      <main id="main" className="page grid min-h-dvh place-items-center">
        <div role="alert" className="panel max-w-md text-center"><h1 className="text-2xl font-bold">The teacher cannot be reached</h1><p className="mt-2 text-soft">Check the internet connection and try again.</p><button type="button" className="btn btn-primary mt-5" onClick={() => void refresh()}>Try again</button></div>
      </main>
    );
  }
  // A different child gets a completely fresh classroom. A student who has not chosen a teacher yet chooses first.
  if (!profile.teacher) return <TeacherGate><span /></TeacherGate>;
  return <Session key={profile.id} profile={profile} store={store} start={start} status={status} />;
}
