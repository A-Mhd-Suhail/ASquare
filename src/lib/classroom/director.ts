import { courseOfQuestion, type CourseId } from '../courses';
import type { BoardId, GradeId } from '../grades';
import { asLanguage, type LanguageId } from '../languages';
import type { SubjectId } from '../curriculum/types';
import type { TeachEvent, TeachRequestInput } from '../teaching/protocol';
import { shapeStep, type LearningStyle } from '../teaching/style';
import { classifyIntent, isFollowUp, type TeachingIntent } from '../teaching/pedagogy';
import { clip, describeScene, spokenSentence } from './context';
import { systemClock, timerHandle, type Animator, type Clock, type Narrator, type PlaybackHandle, type TeachStream } from './ports';
import type { ClassroomState, Metric, Phase, Snapshot, Track } from './types';

export interface DirectorOptions {
  /** On by default: a wrong answer to an AI check question is taught again another way. Off keeps the plain hint. */
  reteachWrongAnswers?: boolean;
  grade: GradeId;
  /** A programming or exam course this lesson belongs to. */
  course?: CourseId;
  /** The school board whose books this child follows. */
  board?: BoardId;
  language?: LanguageId;
  /** Subjects a grown-up approved for this child. */
  subjects?: SubjectId[];
  /** How this student likes to be taught. Animation when absent. */
  style?: LearningStyle;
  studentRef: string;
  sessionRef: string;
  animator: Animator;
  narrator: Narrator;
  stream: TeachStream;
  clock?: Clock;
  stepGapMs?: number;
  /** Give up on a response that stays silent this long. */
  silenceTimeoutMs?: number;
  onMetric?: (metric: Metric) => void;
  onCheck?: (result: { track: Track; correct: boolean; attempts: number }) => void;
  onTrackFinished?: (track: Track) => void;
}

interface Run {
  trackId: string;
  handles: PlaybackHandle[];
  completed: boolean;
  cancelled: boolean;
  next: () => void;
}

/** What the teacher says between the AI's own sentences. Tamil and Telugu await a native speaker's check. */
const ENGLISH_WORDS = {
  back: 'Now, let us go back to our lesson.',
  backToQuestion: 'Now, back to your earlier question.',
  praise: ['Yes, that is right. Well done!', 'Correct! Good thinking.', 'Yes! You got it.'],
  answerIs: (answer: string) => `Good trying. The answer is ${answer}. We will keep practising.`,
  tryAgain: (hint?: string) => `Good try. ${hint ?? 'Look at the board and try once more.'}`,
};
const WORDS: Partial<Record<LanguageId, typeof ENGLISH_WORDS>> = {
  ta: {
    back: 'இப்போது, நம் பாடத்துக்குத் திரும்புவோம்.',
    backToQuestion: 'இப்போது, உன் முந்தைய கேள்விக்குத் திரும்புவோம்.',
    praise: ['ஆமாம், சரியான பதில். நன்று!', 'சரி! நன்றாக யோசித்தாய்.', 'ஆமாம்! சரியாகச் சொன்னாய்.'],
    answerIs: (answer) => `நல்ல முயற்சி. சரியான பதில் ${answer}. நாம் தொடர்ந்து பயிற்சி செய்வோம்.`,
    tryAgain: (hint) => `நல்ல முயற்சி. ${hint ?? 'பலகையைப் பார்த்து மீண்டும் முயற்சி செய்.'}`,
  },
  te: {
    back: 'ఇప్పుడు, మన పాఠానికి తిరిగి వెళ్దాం.',
    backToQuestion: 'ఇప్పుడు, నీ ముందటి ప్రశ్నకు తిరిగి వెళ్దాం.',
    praise: ['అవును, సరైన సమాధానం. శభాష్!', 'సరిగ్గా చెప్పావు! బాగా ఆలోచించావు.', 'అవును! నీకు అర్థమైంది.'],
    answerIs: (answer) => `మంచి ప్రయత్నం. సరైన సమాధానం ${answer}. మనం సాధన చేద్దాం.`,
    tryAgain: (hint) => `మంచి ప్రయత్నం. ${hint ?? 'బోర్డు చూసి మళ్ళీ ప్రయత్నించు.'}`,
  },
};

/**
 * Owns the lesson. It decides what plays, keeps every suspended section exactly
 * where it stopped, and returns to it afterwards. It has no knowledge of the
 * DOM, audio or network: those are injected, which is what makes interruption
 * testable.
 */
export class Director {
  private state: ClassroomState = { tracks: [], stack: [], phase: 'idle', caption: '', sounding: false, interruptions: 0 };
  private readonly listeners = new Set<() => void>();
  /** The live animation and speech of each section, kept while suspended. */
  private readonly runs = new Map<string, Run>();
  private readonly streams = new Map<string, AbortController>();
  private readonly timing = new Map<string, { askedAt: number; seen: Set<string> }>();
  private transition: Run | null = null;
  private pausedFrom: Phase = 'teaching';
  private sequence = 0;
  /** The section whose words the child heard last. Once everything has finished, "why?" means that one. */
  private lastPlayed = '';
  private disposed = false;
  private readonly clock: Clock;

  constructor(private options: DirectorOptions) {
    this.clock = options.clock ?? systemClock;
  }

  getState = (): ClassroomState => this.state;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };

  /** What the narrator reports: whether sound is really being made. Ignored once the state is already that. */
  private readonly sound = (on: boolean) => { if (this.state.sounding !== on) this.update({ sounding: on }); };

  private update(patch: Partial<ClassroomState>) {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private track(id: string): Track | undefined { return this.state.tracks.find((t) => t.id === id); }

  private patchTrack(id: string, patch: Partial<Track>): Track | undefined {
    this.update({ tracks: this.state.tracks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    return this.track(id);
  }

  active(): Track | undefined {
    const id = this.state.stack[this.state.stack.length - 1];
    return id ? this.track(id) : undefined;
  }

  private isLive(trackId: string): boolean {
    return !this.disposed && this.state.phase !== 'paused' && this.active()?.id === trackId;
  }

  // ───────────────────────── asking ─────────────────────────

  /** Whether this exact request is already on its way, so asking again would only repeat it. */
  isPending(message: string, topicId?: string): boolean {
    const tidy = (value: string) => value.toLowerCase().replace(/\s+/g, ' ').replace(/[?!.\s]+$/, '').trim();
    const track = this.active();
    return Boolean(track) && track!.stream === 'loading' && track!.topicId === topicId && tidy(track!.request) === tidy(message);
  }

  /** Starts a new lesson on a clean board. */
  startLesson(message: string, topicId?: string, material?: Track['material'], before?: Track['before']) {
    if (this.isPending(message, topicId) && this.state.tracks.length === 1) return;
    this.reset();
    this.open({ kind: 'lesson', request: message, topicId, material, before });
  }

  /** A question. While a lesson exists it interrupts it and adds a new section. */
  ask(message: string, interruptedAt?: number, extra?: { intent?: TeachingIntent; answer?: Track['answer']; before?: Track['before'] }) {
    if (this.state.tracks.length === 0) return this.startLesson(message, undefined, undefined, extra?.before);
    // Asked twice while the first answer is still coming: keep waiting for that one.
    if (this.isPending(message)) return this.resume();
    /** The child has seen all that arrived of this section, and that it failed. */
    const errorShown = this.state.phase === 'error';
    // Hearing the last sentence again needs no new answer: it is said again where it was.
    const intent = extra?.intent ?? classifyIntent(message, this.state.tracks.some((t) => t.cursor >= 0));
    if (intent === 'repeat' && this.state.tracks.some((t) => t.cursor >= 0)) { this.interrupt(interruptedAt); this.replayStep(); return; }
    this.interrupt(interruptedAt);
    this.cancelTransition();
    // A question that never produced anything is replaced, not stacked. A lesson still on its
    // way is kept: it is taught after the doubt. A doubt whose failure was shown is not returned to.
    const current = this.active();
    let before = extra?.before;
    if (current && current.steps.length === 0 && (current.kind === 'doubt' || current.stream === 'failed' || current.clarify)) {
      // Children often add the rest of a question while the first half is still being answered.
      if (current.kind === 'doubt') before ??= { question: current.request.slice(0, 500), clarify: current.clarify?.question.slice(0, 200) };
      this.discard(current.id);
    } else if (errorShown && current?.kind === 'doubt') this.setAside(current.id);
    if (this.state.tracks.length === 0) return this.startLesson(message, undefined, undefined, before);
    // A follow-up joins the idea it follows, so what has been tried is known; a new question starts its own.
    const latest = [...this.state.tracks].reverse().find((t) => t.steps.length > 0);
    const thread = isFollowUp(intent) && latest ? latest.thread ?? latest.id : undefined;
    const asked = this.lookingAt(errorShown);
    this.open({ kind: 'doubt', request: message, parentId: asked?.trackId, asked, before, intent, thread, answer: extra?.answer });
  }

  /** Which step is in front of the child, and what the teacher was doing with it. */
  private lookingAt(errorShown: boolean): Track['asked'] {
    const top = this.active();
    const track = top ?? this.track(this.lastPlayed) ?? [...this.state.tracks].reverse().find((t) => t.steps.length > 0);
    if (!track) return undefined;
    const when = !top ? 'finished'
      : errorShown ? 'error'
        : this.pausedFrom === 'returning' ? 'returning'
          : track.check && !track.check.resolved ? 'check'
            : track.waiting ? 'waiting' : 'speaking';
    return { trackId: track.id, step: Math.min(track.cursor, track.steps.length - 1), progress: when === 'speaking' ? track.savedAt?.narration ?? 1 : 1, when };
  }

  answerClarification(option: string) {
    const current = this.active();
    if (!current?.clarify) return;
    const { kind, request } = current;
    const { options, question } = current.clarify;
    this.discard(current.id);
    const picked = options.includes(option);
    const message = /^(teach|why|what|how|show)/i.test(option) || !picked ? option : `${request} (I mean: ${option})`.slice(0, 500);
    // The reply alone ("the second one", "4") means nothing without the question it replies to.
    const before = message.includes(request) || (picked && kind === 'lesson') ? undefined : { question: request.slice(0, 500), clarify: question.slice(0, 200) };
    if (kind === 'lesson' || this.state.tracks.length === 0) this.startLesson(message, undefined, undefined, before);
    else this.ask(message, undefined, { before });
  }

  private open(input: { kind: Track['kind']; request: string; topicId?: string; parentId?: string; material?: Track['material']; intent?: TeachingIntent; thread?: string; answer?: Track['answer']; asked?: Track['asked']; before?: Track['before'] }) {
    const id = `s${++this.sequence}`;
    const track: Track = {
      id, kind: input.kind, request: input.request, topicId: input.topicId, parentId: input.parentId, material: input.material,
      intent: input.intent, thread: input.thread ?? id, answer: input.answer, asked: input.asked, before: input.before,
      title: input.request, steps: [], cursor: -1, stream: 'loading', finished: false, notices: [],
    };
    this.update({ tracks: [...this.state.tracks, track], stack: [...this.state.stack, id], phase: 'preparing', caption: '' });
    void this.consume(id);
  }

  /** What the child asked of the teacher, and which ways of teaching this idea have already been used. */
  private teachingFor(track: Track): TeachRequestInput['teaching'] {
    const thread = track.thread ?? track.id;
    const tried = this.state.tracks
      .filter((t) => (t.thread ?? t.id) === thread && t.id !== track.id && t.steps.length > 0)
      .map((t) => ({
        name: (t.strategy?.name ?? t.title).slice(0, 60), method: t.strategy?.method,
        visuals: [...new Set(t.steps.flatMap((s) => s.actions).flatMap((a) => (a.do === 'show' ? [a.visual.kind] : [])))].slice(0, 8),
      }));
    const intent = track.intent ?? 'question';
    return intent === 'question' && !tried.length ? undefined : { intent, attempt: tried.length, tried: tried.slice(-4), ...(track.answer ? { answer: track.answer } : {}) };
  }

  /** The step the child was looking at, the one or two before it, and everything drawn by then. */
  private contextFor(track: Track, under: Track): TeachRequestInput['lesson'] {
    const at = track.asked?.trackId === under.id ? track.asked : undefined;
    const cursor = Math.min(at?.step ?? under.cursor, under.steps.length - 1);
    const shown = under.steps.slice(0, cursor + 1);
    const step = under.steps[cursor];
    const check = step?.check && under.check?.stepIndex === cursor ? under.check : undefined;
    const main = this.state.tracks[0];
    const mainStep = main?.steps[Math.max(0, main.cursor)];
    return {
      title: under.title.slice(0, 120),
      request: under.request.slice(0, 500),
      recentNarration: shown.slice(-3, -1).map((s) => s.say),
      currentNarration: step?.say,
      sentence: step && at ? spokenSentence(step.say, at.progress)?.slice(0, 300) : undefined,
      step: step ? { number: cursor + 1, of: under.stream === 'complete' ? under.steps.length : undefined } : undefined,
      when: at?.when,
      check: check && {
        question: step.check!.question, choices: step.check!.choices,
        chosen: check.chosen === undefined ? undefined : step.check!.choices[check.chosen],
        // Not given away while the child may still answer.
        answer: check.resolved ? step.check!.choices[step.check!.answerIndex] : undefined,
      },
      board: describeScene(under.steps, cursor),
      focus: [...shown].reverse().find((s) => s.focus)?.focus,
      main: main && main.id !== under.id && main.id !== track.id ? {
        title: main.title.slice(0, 120),
        request: clip(main.request, 200),
        saying: mainStep && clip(mainStep.say, 300),
        board: describeScene(main.steps, Math.min(Math.max(0, main.cursor), main.steps.length - 1), 500),
      } : undefined,
    };
  }

  private buildRequest(track: Track): TeachRequestInput {
    const under = (track.parentId && this.track(track.parentId))
      || [...this.state.tracks].reverse().find((t) => t.id !== track.id && t.steps.length > 0);
    // Only the first section carries the topic and the book page, so a doubt about a doubt takes them from there.
    const main = track.kind === 'doubt' ? this.state.tracks[0] : undefined;
    const earlier = this.state.tracks.filter((t) => t.kind === 'doubt' && t.id !== track.id && t.steps.length > 0).slice(-3);
    return {
      grade: this.options.grade,
      // A saved course lesson opened again is known by the words it was asked with.
      course: this.options.course ?? courseOfQuestion(this.state.tracks[0]?.request ?? '')?.id,
      board: this.options.board,
      language: asLanguage(this.options.language),
      subjects: this.options.subjects,
      style: this.options.style,
      mode: track.kind,
      message: track.request.slice(0, 500),
      topicId: track.topicId ?? main?.topicId,
      teaching: this.teachingFor(track),
      // A doubt during a book lesson is asked with the same page in view.
      material: track.material ?? under?.material ?? main?.material,
      lesson: track.kind === 'doubt' && under ? this.contextFor(track, under) : undefined,
      before: track.before,
      // The last answer is what a new doubt is most likely about, so more of it is kept.
      history: earlier.map((t, i) => ({ question: clip(t.request, 200), answer: clip(t.steps.map((s) => s.say).join(' '), i === earlier.length - 1 ? 400 : 160) })),
      studentRef: this.options.studentRef,
      sessionRef: this.options.sessionRef,
    };
  }

  private async consume(id: string) {
    const controller = new AbortController();
    this.streams.get(id)?.abort();
    this.streams.set(id, controller);
    const askedAt = this.clock.now();
    this.timing.set(id, { askedAt, seen: new Set() });
    let silence: unknown;
    let timedOut = false;
    const arm = () => {
      this.clock.clearTimeout(silence);
      silence = this.clock.setTimeout(() => { timedOut = true; controller.abort(); fail(); }, this.options.silenceTimeoutMs ?? 50_000);
    };
    const current = () => !this.disposed && this.streams.get(id) === controller;
    const fail = () => {
      if (!current() || this.track(id)?.stream !== 'loading') return;
      this.patchTrack(id, {
        stream: 'failed',
        error: timedOut
          ? { code: 'ai_timeout', message: 'The teacher took too long to answer. Please try again.', retryable: true }
          : { code: 'network', message: 'The connection was lost. Check the internet and try again.', retryable: true },
      });
      this.arrived(id);
    };
    try {
      arm();
      const track = this.track(id)!;
      for await (const event of this.options.stream(this.buildRequest(track), controller.signal)) {
        if (!current() || controller.signal.aborted) return;
        arm();
        this.receive(id, event);
      }
      // A stream that ends without "done" or an error was cut off.
      fail();
    } catch {
      fail();
    } finally {
      this.clock.clearTimeout(silence);
    }
  }

  private measure(id: string, name: Metric['name']) {
    const timing = this.timing.get(id);
    if (!timing || timing.seen.has(name)) return;
    timing.seen.add(name);
    this.options.onMetric?.({ name, ms: this.clock.now() - timing.askedAt, source: this.track(id)?.source });
  }

  private receive(id: string, event: TeachEvent) {
    const track = this.track(id);
    if (!track || track.stream !== 'loading') return;
    switch (event.type) {
      case 'meta':
        this.patchTrack(id, { title: event.title, source: event.source, ...(event.strategy ? { strategy: event.strategy } : {}) });
        this.measure(id, 'first_response');
        return;
      case 'step':
        this.patchTrack(id, { steps: [...track.steps, event.step] });
        this.measure(id, 'first_step');
        break;
      case 'clarify':
        this.patchTrack(id, { clarify: { question: event.question, options: event.options } });
        break;
      case 'notice':
        this.patchTrack(id, { notices: [...track.notices, event.message] });
        return;
      case 'error':
        this.patchTrack(id, { stream: 'failed', error: { code: event.code, message: event.message, retryable: event.retryable } });
        break;
      case 'done':
        this.patchTrack(id, { stream: 'complete' });
        this.measure(id, 'complete');
        break;
    }
    this.arrived(id);
  }

  /** Something new arrived; continue if the board was waiting for it. */
  private arrived(id: string) {
    if (this.active()?.id !== id || this.state.phase !== 'preparing') return;
    this.advance(id);
  }

  // ───────────────────────── playing ─────────────────────────

  private startRun(trackId: string, handles: PlaybackHandle[], next: () => void): Run {
    const run: Run = { trackId, handles, completed: false, cancelled: false, next };
    void Promise.all(handles.map((h) => h.done)).then(() => {
      if (run.cancelled || this.disposed) return;
      run.completed = true;
      // If paused at the very moment it finished, resume() carries on from here.
      if (this.transition === run) {
        if (this.state.phase === 'returning') { this.transition = null; run.next(); }
      } else if (this.runs.get(trackId) === run && this.isLive(trackId)) {
        this.runs.delete(trackId);
        run.next();
      }
    });
    return run;
  }

  private cancelRun(trackId: string) {
    const run = this.runs.get(trackId);
    if (!run) return;
    run.cancelled = true;
    run.handles.forEach((h) => h.cancel());
    this.runs.delete(trackId);
  }

  private cancelTransition() {
    if (!this.transition) return;
    this.transition.cancelled = true;
    this.transition.handles.forEach((h) => h.cancel());
    this.transition = null;
  }

  private playStep(trackId: string, index: number) {
    const track = this.track(trackId);
    const step = track?.steps[index];
    if (!track || !step) return;
    this.cancelRun(trackId);
    this.lastPlayed = trackId;
    this.patchTrack(trackId, { cursor: index, waiting: false, check: track.check?.stepIndex === index ? undefined : track.check, savedAt: undefined });
    this.update({ phase: 'teaching', caption: step.say });
    const animation = this.options.animator.play(trackId, index);
    const speech = this.options.narrator.speak(step.say, { onStart: () => this.measure(trackId, 'first_audio'), onSound: this.sound });
    this.runs.set(trackId, this.startRun(trackId, [animation, speech], () => this.afterStep(trackId, index)));
  }

  private afterStep(trackId: string, index: number) {
    const track = this.track(trackId);
    if (!track) return;
    const step = track.steps[index];
    if (step?.check && !(track.check?.stepIndex === index && track.check.resolved)) {
      this.patchTrack(trackId, { check: { stepIndex: index, attempts: 0, resolved: false } });
      this.enterCheck(trackId);
      return;
    }
    this.runs.set(trackId, this.startRun(trackId, [timerHandle(this.clock, this.options.stepGapMs ?? 450)], () => this.advance(trackId)));
  }

  private enterCheck(trackId: string) {
    const track = this.track(trackId)!;
    const question = track.steps[track.check!.stepIndex].check!.question;
    this.update({ phase: 'checking', caption: question });
    this.runs.set(trackId, this.startRun(trackId, [this.options.narrator.speak(question, { onSound: this.sound })], () => undefined));
  }

  private advance(trackId: string) {
    const track = this.track(trackId);
    if (!track || this.active()?.id !== trackId) return;
    if (track.cursor + 1 < track.steps.length) return this.playStep(trackId, track.cursor + 1);
    if (track.clarify && track.steps.length === 0) {
      this.update({ phase: 'clarifying', caption: track.clarify.question });
      this.runs.set(trackId, this.startRun(trackId, [this.options.narrator.speak(track.clarify.question, { onSound: this.sound })], () => undefined));
      return;
    }
    if (track.stream === 'loading') {
      this.patchTrack(trackId, { waiting: true });
      return this.update({ phase: 'preparing' });
    }
    if (track.stream === 'failed') return this.update({ phase: 'error', caption: track.error?.message ?? '' });
    this.finish(trackId);
  }

  private finish(trackId: string) {
    this.cancelRun(trackId);
    const track = this.patchTrack(trackId, { finished: true, savedAt: undefined })!;
    if (track.steps.length) this.options.onTrackFinished?.(track);
    this.returnFrom(trackId);
  }

  /** Pops a section and goes back to the one underneath, if any. */
  private returnFrom(trackId: string) {
    const stack = this.state.stack.filter((id) => id !== trackId);
    this.update({ stack });
    const parent = this.active();
    if (!parent) return this.update({ phase: 'finished' });
    const line = parent.kind === 'lesson' ? this.words.back : this.words.backToQuestion;
    this.update({ phase: 'returning', caption: line });
    this.transition = this.startRun(parent.id, [this.options.narrator.speak(line, { onSound: this.sound })], () => this.continueTrack(parent.id));
  }

  /** Picks a suspended section up exactly where it stopped. */
  private continueTrack(trackId: string) {
    const track = this.track(trackId);
    if (!track) return;
    const startedAt = this.clock.now();
    const run = this.runs.get(trackId);
    if (track.check && !track.check.resolved) {
      this.cancelRun(trackId);
      return this.enterCheck(trackId);
    }
    this.update({ phase: 'teaching', caption: track.steps[track.cursor]?.say ?? '' });
    if (track.cursor >= 0) this.lastPlayed = trackId;
    this.patchTrack(trackId, { savedAt: undefined });
    if (run && !run.completed) {
      if (run.handles.length && track.check?.feedback) this.update({ caption: track.check.feedback });
      run.handles.forEach((h) => h.resume());
    } else if (run) {
      this.runs.delete(trackId);
      run.next();
    } else if (track.cursor >= 0 && !track.waiting) {
      // Restored from history: the live animation is gone, so replay this step.
      this.playStep(trackId, track.cursor);
    } else {
      this.advance(trackId);
    }
    this.options.onMetric?.({ name: 'resume', ms: this.clock.now() - startedAt });
  }

  // ───────────────────────── controls ─────────────────────────

  /**
   * Freezes everything at once. Safe to call at any time; `eventAt` is when the
   * child acted, so the delay until the board stopped can be measured.
   */
  interrupt(eventAt?: number) {
    const { phase } = this.state;
    if (!['teaching', 'returning', 'preparing', 'checking', 'clarifying'].includes(phase)) return;
    const startedAt = eventAt ?? this.clock.now();
    const track = this.active();
    const run = track ? this.runs.get(track.id) : undefined;
    run?.handles.forEach((h) => h.pause());
    this.transition?.handles.forEach((h) => h.pause());
    this.pausedFrom = phase;
    if (track) {
      this.patchTrack(track.id, {
        savedAt: { stepIndex: track.cursor, animation: run?.handles[0]?.progress() ?? 1, narration: run?.handles[1]?.progress() ?? 1 },
      });
    }
    this.update({ phase: 'paused', interruptions: this.state.interruptions + (phase === 'teaching' ? 1 : 0) });
    this.options.onMetric?.({ name: 'interrupt_pause', ms: this.clock.now() - startedAt });
  }

  resume() {
    if (this.state.phase !== 'paused') return;
    const track = this.active();
    if (!track) return this.update({ phase: this.state.tracks.length ? 'finished' : 'idle' });
    if (this.pausedFrom === 'returning' && this.transition) {
      const run = this.transition;
      this.update({ phase: 'returning' });
      if (run.completed) { this.transition = null; run.next(); }
      else run.handles.forEach((h) => h.resume());
      return;
    }
    if (this.pausedFrom === 'clarifying' && track.clarify) {
      this.update({ phase: 'clarifying' });
      this.runs.get(track.id)?.handles.forEach((h) => h.resume());
      return;
    }
    if (this.pausedFrom === 'checking' && track.check && !track.check.resolved) {
      this.update({ phase: 'checking' });
      this.runs.get(track.id)?.handles.forEach((h) => h.resume());
      return;
    }
    this.continueTrack(track.id);
  }

  answerCheck(choice: number) {
    const track = this.active();
    if (!track?.check || track.check.resolved || this.state.phase !== 'checking') return;
    const check = track.steps[track.check.stepIndex].check!;
    const correct = choice === check.answerIndex;
    const attempts = track.check.attempts + 1;
    const resolved = correct || attempts >= 2;
    const feedback = correct
      ? this.words.praise[(attempts + track.check.stepIndex) % this.words.praise.length]
      : resolved
        ? this.words.answerIs(check.choices[check.answerIndex])
        : this.words.tryAgain(check.hint);
    const updated = this.patchTrack(track.id, { check: { ...track.check, attempts, resolved, chosen: choice, correct, feedback } })!;
    // Progress records how the child did on the first try.
    if (attempts === 1) this.options.onCheck?.({ track: updated, correct, attempts });
    // A wrong answer to a question the AI asked is not answered with a hint: the teacher is asked
    // what the child probably misunderstood, and teaches that part another way.
    if (!correct && !resolved && track.source === 'ai' && this.options.reteachWrongAnswers !== false) {
      const said = track.steps[track.check.stepIndex].say;
      this.cancelRun(track.id);
      this.ask(`I chose "${check.choices[choice]}".`.slice(0, 200), undefined, {
        intent: 'wrong_answer',
        answer: { question: check.question.slice(0, 160), chosen: check.choices[choice].slice(0, 80), correct: check.choices[check.answerIndex].slice(0, 80), said: said.slice(0, 300) },
      });
      return;
    }
    this.cancelRun(track.id);
    this.update({ caption: feedback, phase: resolved ? 'teaching' : 'checking' });
    this.runs.set(track.id, this.startRun(track.id, [this.options.narrator.speak(feedback, { onSound: this.sound })], resolved ? () => this.advance(track.id) : () => undefined));
  }

  skipCheck() {
    const track = this.active();
    if (!track?.check || this.state.phase !== 'checking') return;
    this.patchTrack(track.id, { check: { ...track.check, resolved: true } });
    this.cancelRun(track.id);
    this.advance(track.id);
  }

  /** Moves on from the current step without waiting for it to finish. */
  skipStep() {
    const track = this.active();
    if (!track || !['teaching', 'paused'].includes(this.state.phase)) return;
    this.cancelTransition();
    this.cancelRun(track.id);
    this.update({ phase: 'teaching' });
    // Skipping the explanation still leaves its practice question to be answered.
    const asked = track.check?.stepIndex === track.cursor;
    if (track.steps[track.cursor]?.check && !asked) return this.afterStep(track.id, track.cursor);
    if (track.check && !track.check.resolved) return this.enterCheck(track.id);
    this.advance(track.id);
  }

  replayStep() {
    const track = this.active() ?? this.state.tracks[this.state.tracks.length - 1];
    if (!track || track.cursor < 0) return;
    this.cancelTransition();
    if (!this.state.stack.includes(track.id)) {
      this.patchTrack(track.id, { finished: false });
      this.update({ stack: [track.id] });
    }
    this.playStep(track.id, track.cursor);
  }

  /** Teaches the main lesson again from the start. Doubt sections stay on the board. */
  replayLesson() {
    const lesson = this.state.tracks[0];
    if (!lesson || lesson.steps.length === 0) return;
    this.cancelTransition();
    for (const id of [...this.runs.keys()]) this.cancelRun(id);
    for (const id of this.state.stack) {
      if (id !== lesson.id && this.track(id)?.stream === 'loading') this.streams.get(id)?.abort();
    }
    this.patchTrack(lesson.id, { finished: false, check: undefined, cursor: -1 });
    this.update({ stack: [lesson.id] });
    this.playStep(lesson.id, 0);
  }

  /** Gives up on the current doubt and returns to what was interrupted. */
  /** `stepBack` also takes the lesson underneath back one step, to hear again what led to the doubt. */
  leaveDoubt({ stepBack = false }: { stepBack?: boolean } = {}) {
    const track = this.active();
    if (!track || this.state.stack.length < 2) return;
    this.cancelTransition();
    this.cancelRun(track.id);
    if (track.steps.length === 0) {
      this.discardData(track.id);
    } else {
      this.streams.get(track.id)?.abort();
      this.streams.delete(track.id);
      this.patchTrack(track.id, { finished: true, stream: track.stream === 'loading' ? 'complete' : track.stream });
    }
    if (stepBack) this.rewind(this.state.stack.filter((id) => id !== track.id).at(-1));
    this.returnFrom(track.id);
  }

  /** Moves a suspended section back one step, so that it plays again from there. */
  private rewind(trackId: string | undefined) {
    const track = trackId ? this.track(trackId) : undefined;
    if (!track || track.cursor < 0) return;
    this.cancelRun(track.id);
    // A question not yet answered is asked again when its step is reached.
    this.patchTrack(track.id, { cursor: Math.max(0, track.cursor - 1), waiting: false, check: track.check?.resolved ? track.check : undefined });
  }

  retry() {
    const track = this.active();
    if (!track || this.state.phase !== 'error') return;
    this.cancelRun(track.id);
    this.patchTrack(track.id, { steps: [], cursor: -1, stream: 'loading', error: undefined, clarify: undefined, check: undefined, notices: [] });
    this.update({ phase: 'preparing', caption: '' });
    void this.consume(track.id);
  }

  /** Questions asked from now on are answered in this language. */
  setLanguage(language: LanguageId) { this.options.language = language; }

  private get words() { return WORDS[this.options.language ?? 'en'] ?? ENGLISH_WORDS; }

  setNarrator(narrator: Narrator) {
    // Mutated in place so getters on the options object keep working.
    this.options.narrator = narrator;
  }

  /** Leaves what arrived on the board, but takes the section out of the way for good. */
  private setAside(id: string) {
    this.cancelRun(id);
    this.patchTrack(id, { finished: true });
    this.update({ stack: this.state.stack.filter((other) => other !== id) });
  }

  private discardData(id: string) {
    this.cancelRun(id);
    this.streams.get(id)?.abort();
    this.streams.delete(id);
    this.update({ tracks: this.state.tracks.filter((t) => t.id !== id) });
  }

  private discard(id: string) {
    this.discardData(id);
    this.update({ stack: this.state.stack.filter((other) => other !== id) });
  }

  // ───────────────────────── persistence ─────────────────────────

  snapshot(): Snapshot {
    const { tracks, stack, interruptions } = this.state;
    return structuredClone({ tracks, stack, interruptions });
  }

  /** Restores saved progress, paused, ready for the child to press continue. */
  /** Used for the next question and the next steps. Steps already on the board stay as they were. */
  setStyle(style: LearningStyle | undefined) { this.options.style = style; }

  restore(snapshot: Snapshot) {
    this.reset();
    const tracks = structuredClone(snapshot.tracks).map((t): Track => (t.stream === 'loading'
      ? { ...t, stream: 'failed', error: { code: 'network', message: 'This part was not finished last time. Try again to get the rest.', retryable: true } }
      : t));
    // A lesson saved in one style and opened in another is shown in the style chosen now.
    const style = this.options.style;
    if (style && style !== 'animation') {
      tracks.forEach((t, n) => { t.steps = t.steps.map((s, i) => shapeStep(s, style, `r${n}x${i}`, t.title, i === 0)); });
    }
    const stack = snapshot.stack.filter((id) => tracks.some((t) => t.id === id));
    this.sequence = Math.max(0, ...tracks.map((t) => Number(t.id.slice(1)) || 0));
    const top = tracks.find((t) => t.id === stack[stack.length - 1]);
    this.pausedFrom = 'teaching';
    const phase: Phase = !top ? (tracks.length ? 'finished' : 'idle') : top.cursor < 0 && top.stream === 'failed' ? 'error' : 'paused';
    this.update({ tracks, stack, interruptions: snapshot.interruptions, phase, caption: top?.steps[top.cursor]?.say ?? top?.error?.message ?? '' });
  }

  private reset() {
    this.cancelTransition();
    for (const id of [...this.runs.keys()]) this.cancelRun(id);
    for (const controller of this.streams.values()) controller.abort();
    this.streams.clear();
    this.timing.clear();
    this.lastPlayed = '';
    this.pausedFrom = 'teaching';
    this.update({ tracks: [], stack: [], phase: 'idle', caption: '', sounding: false, interruptions: 0 });
  }

  dispose() {
    this.reset();
    this.disposed = true;
    this.listeners.clear();
  }

  /** Empties the board. */
  clear() { this.reset(); }

  /** Called by the board when a section's first picture is on screen. */
  markVisual(trackId: string) { this.measure(trackId, 'first_visual'); }

  /** Allows reuse after React re-runs effects in development. */
  revive() { this.disposed = false; }
}
