'use client';

import { Thinking } from '@/components/ui/Thinking';
import { PermissionLink } from '@/components/ui/PermissionLink';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';
import { authHeaders } from '@/lib/client/supabase';
import { asClass, isUpperSchool } from '@/lib/grades';
import { answerOnly, evaluateWithKey, evaluateWork } from '@/lib/handwriting/evaluate';
import { AnalysisJobs } from '@/lib/handwriting/jobs';
import { PHASE_WORDS } from '@/lib/handwriting/paper';
import { pickRows } from '@/lib/handwriting/rows';
import { ReadLines, type Evaluation } from '@/lib/handwriting/schema';
import { type RawLine } from '@/lib/handwriting/steps';
import { useLiveTracking } from '@/lib/handwriting/useLiveTracking';
import { SAY, langOf } from '@/lib/handwriting/teaching';
import { usePhoneCamera } from '@/lib/phone-camera/useHostCamera';
import { builtinMathsPaper, practiceSum } from '@/lib/tests/builtin';
import type { Profile } from '@/lib/storage/types';
import type { WorkRecord } from '@/lib/work/check';
import { Camera } from './Camera';
import { LiveOverlay } from './LiveOverlay';
import type { Mark } from './MarkLayer';
import { PhoneCameraConnect } from './PhoneCameraConnect';
import { QuestionBoard } from './QuestionBoard';
import { TeacherPanel } from './TeacherPanel';
import { useWorkTeacher } from './useWorkTeacher';
import { ScanOverlay, Verdict } from '@/components/ui/Moments';
import { AirPad, type InkMark } from '@/components/hands/AirPad';
import { readOnDevice, readWithAI } from '@/lib/airwrite/read';
import type { Stroke } from '@/lib/airwrite/recognise';

/**
 * The free AI reader allows about four pictures a minute. They may be used close together while the
 * student is writing; only when the minute's share is spent does the next one wait.
 */
const AI_GAP_MS = 5_000;
const AI_PER_MINUTE = 4;
/** A page that keeps reading the same is looked at less and less often. */
const AI_SAME_MS = 20_000;
function aiWait(sent: number[], same: number, now = Date.now()): number {
  const last = sent.at(-1);
  if (last === undefined) return 0;
  const gap = same ? Math.min(AI_SAME_MS * 2 ** (same - 1), 60_000) : AI_GAP_MS;
  const full = sent.length >= AI_PER_MINUTE ? sent[sent.length - AI_PER_MINUTE] + 60_000 : 0;
  return Math.max(last + gap, full) - now;
}
const SUM = /^[\d\s+\-×÷/().]+= \?$/;
const WORDS = { correct: 'Right', wrong: 'Check this', unreadable: 'Not clear', incomplete: 'Still writing', alternate: 'Right, another way', partial: 'So far', noted: 'Step' } as const;
type Subject = 'maths' | 'other';
type Outcome = { kind: 'nopaper' } | { kind: 'read'; lines: RawLine[]; reader: 'device' | 'ai' } | { kind: 'problem'; message: string };

/**
 * A sum to work out, with the student's own teacher helping when a step is confirmed wrong. Two
 * separate screens share it: "paper", where the camera follows the sheet being written on, and
 * "hand", where the answer is written on a board on screen (in the air, with a finger or a mouse).
 * Nothing is recorded: only the straightened page is sent for reading, one at a time, and is not kept.
 */
export function LiveTest({ profile, mode }: { profile: Profile; mode: 'paper' | 'hand' }) {
  const air = mode === 'hand';
  const { store } = useLearner();
  const { status } = useServerStatus();
  const language = profile.language;
  const teacher = useWorkTeacher(profile, Boolean(status?.voice.serverStt), Boolean(status?.voice.browserCloud));
  const phone = usePhoneCamera();
  const [question, setQuestion] = useState('');
  const [subject, setSubject] = useState<Subject>('maths');
  const [key, setKey] = useState('');
  const [useAI, setUseAI] = useState(false);
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [lines, setLines] = useState<RawLine[]>([]);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [problem, setProblem] = useState('');
  const [typedMode, setTypedMode] = useState(false);
  /** Counts clean boards, so the old writing goes with the old question. */
  const [sheet, setSheet] = useState(0);
  const [reading, setReading] = useState(false);
  /** Whether the marks shown belong to what is on the board now. */
  const [inked, setInked] = useState(false);
  const recordId = useRef(crypto.randomUUID());
  const seen = useRef(new Map<string, number>());
  const settings = useRef({ question, subject, key, useAI, language, typedMode });
  useEffect(() => { settings.current = { question, subject, key, useAI, language, typedMode }; });
  const trackRef = useRef<ReturnType<typeof useLiveTracking> | null>(null);
  const ingestRef = useRef<(lines: RawLine[], force: boolean, reader: WorkRecord['reader']) => void>(() => undefined);
  const jobs = useRef<AnalysisJobs<Outcome> | null>(null);
  const forced = useRef(false);
  const aiReader = useRef(false);
  /** When the latest pictures went to the AI reader. */
  const sentAI = useRef<number[]>([]);
  /** How many AI readings in a row have found the same words. */
  const sameRead = useRef({ text: '', times: 0 });
  const analyseRef = useRef<(force: boolean) => void>(() => undefined);
  const again = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (again.current) clearTimeout(again.current); }, []);
  const teacherRef = useRef(teacher);
  useEffect(() => { teacherRef.current = teacher; });
  useEffect(() => { aiReader.current = Boolean(status?.vision); }, [status]);

  const evaluate = useCallback((raw: RawLine[], version: number, segment: boolean, finished: boolean): Evaluation => {
    const s = settings.current;
    return s.subject === 'other'
      ? evaluateWithKey({ lines: raw, key: s.key.split('\n'), language: s.language, version })
      : evaluateWork({ lines: finished ? answerOnly(raw, s.question) : raw, question: s.question || undefined, language: s.language, version, segment });
  }, []);

  /** A new reading arrives, or the student corrected the words. A mistake is announced only when it is confirmed. */
  const ingest = useCallback((raw: RawLine[], force: boolean, reader: WorkRecord['reader']) => {
    const next = evaluate(raw, jobs.current?.newest ?? 0, reader !== 'typed', air || reader === 'typed');
    setLines(raw);
    setEvaluation(next);
    const keys = new Set(next.mistakes.map((m) => `${m.stepId}|${m.category}|${m.recognizedText.replace(/\s+/g, '')}`));
    for (const k of [...seen.current.keys()]) if (!keys.has(k)) seen.current.delete(k);
    const ready: string[] = [];
    let unsure = false;
    next.mistakes.forEach((m, i) => {
      const k = [...keys][i];
      const count = (seen.current.get(k) ?? 0) + 1;
      seen.current.set(k, count);
      // Seen on two readings in a row, or the student asked for this check: then it is not a misread.
      if ((count >= 2 || force) && m.confidence >= 0.5) ready.push(m.id);
      else if (count === 1 && m.confidence >= 0.5) unsure = true;
    });
    // A student who stops writing after a slip causes no new reading, so look once more on our own.
    if (again.current) clearTimeout(again.current);
    if (unsure && reader !== 'typed') again.current = setTimeout(() => analyseRef.current(false), 600);
    setConfirmed(ready);
    const t = teacherRef.current;
    t.apply({ type: 'evaluation', evaluation: next });
    const first = next.mistakes.find((m) => ready.includes(m.id));
    if (first) t.apply({ type: 'confirmed', mistake: first });
    else if (next.status === 'correct' && t.flow.phase === 'watching') t.note(SAY[langOf(settings.current.language)].resolved, 'happy');
    if (reader !== 'typed') {
      const record: WorkRecord = { id: recordId.current, at: new Date().toISOString(), question: settings.current.question || undefined, reader, result: next.status === 'correct' ? 'correct' : next.status === 'has_mistakes' ? 'mistake' : 'unclear',
        lines: next.steps.map((s) => ({ text: s.text.slice(0, 100), verdict: s.status === 'wrong' ? 'wrong' : s.status === 'correct' || s.status === 'alternate' ? 'correct' : s.status === 'noted' ? 'noted' : 'unclear' })) };
      void store?.saveRecord(profile.id, 'work', record).catch((e) => console.error(e));
    }
  }, [evaluate, profile.id, store, air]);
  useEffect(() => { ingestRef.current = ingest; });

  // One analysis at a time. A result for anything older than the newest request is dropped.
  useEffect(() => {
    jobs.current = new AnalysisJobs<Outcome>({
      onBusy: setChecking,
      onResult: (_v, out) => {
        if (out.kind === 'read') {
          const text = out.lines.map((l) => l.text.replace(/\s+/g, '')).join('\n');
          sameRead.current = { text, times: text === sameRead.current.text ? sameRead.current.times + 1 : 0 };
          setProblem(''); ingestRef.current(out.lines, forced.current || out.reader === 'ai', out.reader); forced.current = false; trackRef.current?.markAnalysed();
        }
        else if (out.kind === 'problem') setProblem(out.message);
      },
      onError: () => setProblem('The page could not be read. Check This Step again in a moment, or type your steps.'),
    });
    return () => jobs.current?.cancel();
  }, []);
  const analyse = useCallback((force: boolean) => {
    const tracking = trackRef.current;
    if (!tracking || !jobs.current) return;
    if (!force && !tracking.snapshot.steady) return;
    if (!force && settings.current.useAI) {
      // A noisy picture can look new when nothing was written; do not spend the free allowance on it.
      const wait = aiWait(sentAI.current, sameRead.current.times);
      if (wait > 0) {
        if (again.current) clearTimeout(again.current);
        again.current = setTimeout(() => analyseRef.current(false), wait);
        return;
      }
    }
    if (force) forced.current = true;
    const send = async (): Promise<Outcome> => {
      const shot = await tracking.capture();
      if (!shot) return { kind: 'nopaper' };
      const form = new FormData();
      form.append('image', shot.blob, 'page.jpg');
      form.append('studentRef', profile.id);
      if (settings.current.useAI) { form.append('ai', '1'); sentAI.current = [...sentAI.current, Date.now()].slice(-AI_PER_MINUTE); }
      const response = await fetch('/api/work', { method: 'POST', body: form, headers: await authHeaders() });
      const body = (await response.json().catch(() => null)) as unknown;
      if (!response.ok) {
        const failed = body as { error?: string; code?: string } | null;
        // This server has no reader of its own (not a Mac): use the AI reader, if it is switched on. The parent's permission is still checked there.
        if (failed?.code === 'reader_unavailable' && aiReader.current && !settings.current.useAI) {
          settings.current.useAI = true;
          setUseAI(true);
          return send();
        }
        return { kind: 'problem', message: failed?.error ?? 'The page could not be read.' };
      }
      const parsed = ReadLines.safeParse(body);
      if (!parsed.success) return { kind: 'problem', message: 'The reader sent something unexpected, so nothing was marked.' };
      // A reader that gives only the words: the places are found on the page itself, when the lines match up one to one.
      const rows = parsed.data.lines.some((l) => l.box) ? [] : pickRows(shot.rows(), parsed.data.lines.length);
      return { kind: 'read', lines: parsed.data.lines.map((l, i) => ({ text: l.text, confidence: l.confidence, box: l.box ?? rows[i] })), reader: parsed.data.reader ?? 'device' };
    };
    jobs.current.request(send);
  }, [profile.id]);

  useEffect(() => { analyseRef.current = analyse; });

  const tracking = useLiveTracking(video, useCallback(() => analyse(false), [analyse]), flipped);
  useEffect(() => { trackRef.current = tracking; });
  const { snapshot: snap } = tracking;

  // What the teacher says about the paper itself, in plain words, without a voice each time.
  useEffect(() => {
    if (!video || teacher.flow.phase !== 'watching') return;
    if (snap.phase === 'lost') teacher.note(SAY[langOf(profile.language)].lost, 'idle');
    else if (snap.phase === 'found' || snap.phase === 'reacquired') teacher.note(PHASE_WORDS[snap.phase] + '. Start writing.', 'happy');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to the paper's phase only.
  }, [snap.phase, video]);

  const marks = useMemo<Mark[]>(() => {
    if (!evaluation) return [];
    const out: Mark[] = [];
    for (const s of evaluation.steps) {
      if (!s.bbox) continue;
      const m = evaluation.mistakes.find((x) => x.stepId === s.id && confirmed.includes(x.id));
      if (m) out.push({ id: m.id, box: s.bbox, tone: 'wrong', shapes: teacher.focus?.id === m.id ? ['circle', 'rectangle', 'underline', 'arrow', 'label'] : ['circle', 'underline', 'label'], label: SAY[langOf(teacher.language)].mistakeHere, fix: m.correction, target: teacher.focus?.id === m.id });
      else if (s.status === 'correct' || s.status === 'alternate') out.push({ id: s.id, box: s.bbox, tone: 'ok', shapes: ['underline'] });
      else if (s.status === 'unreadable') out.push({ id: s.id, box: s.bbox, tone: 'unclear', shapes: ['rectangle'] });
    }
    return out;
  }, [evaluation, confirmed, teacher.focus, teacher.language]);

  function newSum() {
    if (isUpperSchool(asClass(profile.grade))) return changeQuestion(practiceSum());
    for (let i = 0; i < 20; i++) {
      const found = builtinMathsPaper(asClass(profile.grade), teacher.language).questions.find((q) => SUM.test(q.prompt));
      if (found) { changeQuestion(found.prompt.replace(/ = \?$/, '')); return; }
    }
    // The youngest classes have no written sums in their papers: a small one to count on fingers.
    const one = () => 1 + Math.floor(Math.random() * 5);
    changeQuestion(`${one()} + ${one()}`);
  }
  /** A new question starts a clean page: the old marks and the teacher's old words go. */
  function changeQuestion(next: string) {
    setQuestion(next);
    setLines(typedMode ? [{ text: '', confidence: 1, confirmed: true }] : []);
    setEvaluation(null);
    setConfirmed([]);
    seen.current.clear();
    sameRead.current = { text: '', times: 0 };
    if (again.current) clearTimeout(again.current);
    recordId.current = crypto.randomUUID();
    setSheet((n) => n + 1);
    setInked(false);
    teacher.clear();
  }
  // The screen opens with a sum ready, so there is always one clear thing to do.
  const newSumRef = useRef(newSum);
  useEffect(() => { newSumRef.current = newSum; });
  useEffect(() => {
    const later = setTimeout(() => { if (settings.current.subject === 'maths' && !settings.current.question) newSumRef.current(); }, 0);
    return () => clearTimeout(later);
  }, []);
  const edit = (i: number, text: string) => setLines((all) => all.map((l, j) => (j === i ? { ...l, text, confirmed: true, confidence: 1 } : l)));
  const typedCheck = (raw: RawLine[]) => ingest(raw, true, 'typed');
  const startTyping = () => { setTypedMode(true); setLines([{ text: '', confidence: 1, confirmed: true }]); };
  /** Writing on the board is read and then marked exactly as paper is. */
  async function checkInk(strokes: Stroke[]) {
    setProblem('');
    const s = settings.current;
    let raw: RawLine[];
    if (s.useAI && status?.vision) {
      setReading(true);
      const found = await readWithAI(strokes, profile.id);
      setReading(false);
      if ('problem' in found) return setProblem(found.problem);
      raw = found.lines;
    } else if (s.subject === 'maths') raw = readOnDevice(strokes);
    else return setProblem(status?.vision ? 'Words written here are read by the AI reader. Tick “Use the AI reader”, or type your answer.' : 'This device reads numbers only. Type your answer instead.');
    if (!raw.length) return setProblem('I could not see any writing. Write bigger, then check again.');
    setTypedMode(false);
    setInked(true);
    ingest(raw.map((l) => ({ ...l, confirmed: true })), true, s.useAI ? 'ai' : 'device');
  }
  const inkMarks: InkMark[] = !inked || !evaluation ? [] : evaluation.steps.flatMap((s) => {
    if (!s.bbox || !['wrong', 'correct', 'alternate'].includes(s.status)) return [];
    const m = evaluation.mistakes.find((x) => x.stepId === s.id);
    return [{ box: [s.bbox.x, s.bbox.y, s.bbox.w, s.bbox.h] as InkMark['box'], right: s.status !== 'wrong', note: m?.correction || undefined }];
  });
  const phaseTone = snap.state === 'lost' ? 'lost' : snap.phase === 'moving' ? 'moving' : 'ok';
  const writing = tracking.writing;
  const statusText = !video ? 'Camera is off' : checking ? 'Looking at your writing…' : confirmed.length ? 'Look at the line I marked.' : writing === 'writing' ? 'I see you writing. I will wait.' : PHASE_WORDS[snap.phase];
  const room = Boolean(video);
  const asking = teacher.flow.phase === 'asking';
  const mistakeNow = evaluation?.mistakes.find((m) => confirmed.includes(m.id));

  const questionBoard = subject === 'maths' && (
    <div className="live-board">
      <QuestionBoard question={question} evaluation={evaluation} confirmed={confirmed} mistakeHere={teacher.t.mistakeHere} shouldBe={teacher.t.shouldBe} onNew={newSum} title={air ? 'Solve this on the writing board' : 'Solve this on your paper'} />
    </div>
  );
  const typeButton = !typedMode && <button type="button" className="btn btn-quiet" onClick={startTyping}>Type my steps instead</button>;

  return (
    <div className="space-y-4" data-testid="live-test" data-mode={mode}>
      <div className="flex flex-wrap items-center justify-between gap-3" inert={room}>
        <div>
          <h1 className="text-3xl sm:text-4xl">{air ? 'Write by Hand' : 'Live Test'}</h1>
          <p className="text-soft">{air ? 'Read the sum, write your answer big, then press Check my writing.' : 'Read the sum, start the camera, then solve it on your paper.'}</p>
        </div>
        <Link href="/test/written" className="btn btn-quiet">Back</Link>
      </div>

      <section className="panel written-question" aria-label="Your question" inert={room}>
        {subject === 'maths' ? (
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-48 font-bold">The sum you are solving
              <input className="field mt-1 block w-full !text-2xl font-normal" value={question} maxLength={80} placeholder="47 + 38" autoComplete="off" onChange={(e) => setQuestion(e.target.value)} />
            </label>
            <button type="button" className="btn btn-quiet" onClick={newSum}>Give me a sum</button>
          </div>
        ) : (
          <label className="block font-bold">Answer key, one answer on each line (typed by a grown-up or teacher)
            <textarea className="field mt-1 block w-full" rows={3} value={key} maxLength={600} onChange={(e) => setKey(e.target.value)} />
          </label>
        )}
        <details className="written-more">
          <summary>More choices</summary>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <label className="flex flex-wrap items-center gap-2 font-semibold">Subject
              <select className="field" value={subject} onChange={(e) => setSubject(e.target.value as Subject)} data-testid="subject">
                <option value="maths">Maths (checked by calculation)</option>
                <option value="other">Another subject (checked against an answer key)</option>
              </select>
            </label>
            {status?.vision && <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} /> Use the AI reader ({air ? 'a picture of the writing' : 'the straightened page'} goes to Groq; a parent must allow it)</label>}
          </div>
        </details>
      </section>

      {/* While the camera is on, this fills the screen: the camera, and beside it the question and the teacher. */}
      <div className={`${air ? 'written-hand' : 'live-stage'}${room ? ' live-room' : ''}`} data-testid="live-stage" data-room={room}>
        {questionBoard}
        <section className="live-camera relative min-w-0" aria-label={air ? 'Your writing' : 'Your paper'}>
          {checking && <ScanOverlay />}
          <Thinking active={checking || reading} kind="paper" language={profile.language} className="thinking-center" />
          {mistakeNow && <Verdict key={mistakeNow.id} right={false} label={teacher.t.mistakeHere} />}
          {!mistakeNow && evaluation?.status === 'correct' && <Verdict key="right" right label="Correct!" />}
          {air ? (
            <AirPad key={sheet} question={subject === 'maths' ? question : undefined} busy={reading} marks={inkMarks} onCheck={(strokes) => void checkInk(strokes)} onChange={() => setInked(false)} />
          ) : !profile.camera ? (
            <p className="notice" data-testid="camera-not-allowed"><span>The camera is not allowed for {profile.nickname} yet. A grown-up can open <Link href="/parent" className="link">Parent area</Link>, then My child, and tick <strong>Camera</strong>. You can still type your steps.</span></p>
          ) : (
            <Camera inline onVideo={setVideo} onFlip={setFlipped} phoneStream={phone.stream} phoneConnect={(show) => <PhoneCameraConnect phone={phone} onDone={show} />}
              stageOverlay={video ? <LiveOverlay video={video} matrix={tracking.matrix} quad={snap.quad} marks={marks} tone={phaseTone} upsideDown={flipped} dim={snap.state === 'lost'} /> : null}
              footer={<p className="status" data-testid="paper-status" data-phase={snap.phase} data-state={snap.state} data-writing={writing} data-tone={snap.state === 'lost' ? 'bad' : snap.state === 'tracking' ? 'ok' : 'wait'} role="status">{statusText}</p>} />
          )}
        </section>
        <aside className="live-side min-w-0 space-y-3">
          <div className="flex flex-wrap gap-3">
            {/* Only once there is a picture to check: a greyed button looks broken. */}
            {!air && video && <button type="button" className="btn btn-sun" data-testid="check-step" disabled={checking || snap.state === 'searching'} onClick={() => analyse(true)}>{checking ? 'Looking…' : 'Check This Step'}</button>}
            {typeButton}
          </div>
          {problem && <p role="alert" className="notice" data-tone="bad" data-testid="work-problem">{problem}{problem.includes('permission') && <> <PermissionLink student={profile.id} /></>}</p>}
          <TeacherPanel teacher={teacher} asking={asking} onAnswer={(text) => teacher.apply({ type: 'answer', said: text })} onSkip={() => teacher.apply({ type: 'skip' })}>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={teacher.sound} onChange={(e) => teacher.setSound(e.target.checked)} /> Teacher talks</label>
            </div>
            {mistakeNow && teacher.flow.phase !== 'watching' && (
              <div className="panel space-y-1" data-testid="mistake-card" data-category={mistakeNow.category}>
                <p className="font-bold">{mistakeNow.concept}</p>
                <p>{mistakeNow.explanation}</p>
                <p className="text-soft">{mistakeNow.correctMethod}</p>
              </div>
            )}
          </TeacherPanel>
      {(lines.length > 0 || typedMode) && (
        <section className="panel space-y-3" aria-live="polite" data-testid="steps-panel">
          <h2 className="text-xl font-bold">{typedMode ? 'Your steps' : 'This is what I read'}</h2>
          {!typedMode && <p className="text-soft" data-testid="read-note">Reading handwriting can go wrong. If a line is not what you wrote, correct it and press Check again.</p>}
          {evaluation && (
            <div className="rounded-xl border-2 p-3" data-testid="work-result" data-result={evaluation.status === 'has_mistakes' ? 'mistake' : evaluation.status === 'correct' ? 'correct' : 'unclear'} data-status={evaluation.status}>
              <p className="text-lg font-bold">{{ correct: 'Your steps are right. Well done!', has_mistakes: 'Look at the marked step.', partial: 'Right so far. Keep going.', incomplete: 'You are still writing. I will wait.', unreadable: 'I could not read this yet.', needs_review: 'This needs your teacher to check it.' }[evaluation.status]}</p>
              <p className="text-soft">{evaluation.counts.correct + evaluation.counts.alternate} right · {evaluation.counts.wrong} to fix · {evaluation.counts.unreadable} not clear</p>
            </div>
          )}
          <ol className="space-y-2">
            {lines.map((line, i) => {
              const st = evaluation?.steps[i];
              const tone = st?.status === 'wrong' ? 'border-danger bg-red-50' : st?.status === 'correct' || st?.status === 'alternate' ? 'border-leaf bg-green-50' : st?.status === 'unreadable' ? 'border-marigold bg-marigold-soft' : 'border-line';
              const verdict = st?.status === 'wrong' ? 'wrong' : st?.status === 'correct' || st?.status === 'alternate' ? 'correct' : st?.status === 'unreadable' ? 'unclear' : st ? 'noted' : 'unchecked';
              return (
                <li key={i} className={`rounded-xl border-2 p-3 ${tone}`} data-testid="work-line" data-verdict={verdict} data-status={st?.status ?? 'unchecked'}>
                  <label className="flex flex-wrap items-center gap-3">
                    <span className="font-bold">Line {i + 1}</span>
                    <input className="field min-w-0 flex-1 font-mono !text-xl" value={line.text} maxLength={100} autoComplete="off" onChange={(e) => edit(i, e.target.value)} />
                    {st && st.status !== 'noted' && <span className="font-bold">{st.status === 'correct' || st.status === 'alternate' ? <Icon name="check" size={16} className="mr-1" /> : st.status === 'wrong' ? <Icon name="cross" size={16} className="mr-1" /> : null}{WORDS[st.status]}</span>}
                  </label>
                  {st?.status === 'wrong' && evaluation?.mistakes.find((m) => m.stepId === st.id) && <p className="mt-1">{evaluation.mistakes.find((m) => m.stepId === st.id)!.explanation}</p>}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" disabled={!lines.some((l) => l.text.trim())} onClick={() => typedCheck(lines.map((l) => ({ ...l, confirmed: true })))}>{typedMode ? 'Check my steps' : 'Check again'}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setLines((all) => [...all, { text: '', confidence: 1, confirmed: true }])}>Add a line</button>
          </div>
        </section>
      )}
        </aside>
      </div>
    </div>
  );
}
