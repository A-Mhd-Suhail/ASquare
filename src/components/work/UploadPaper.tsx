'use client';

import { Thinking } from '@/components/ui/Thinking';
import { PermissionLink } from '@/components/ui/PermissionLink';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '@/components/ui/Icon';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';
import { authHeaders } from '@/lib/client/supabase';
import { DoubtBody, offlineAnswer } from '@/lib/handwriting/doubt';
import { evaluateWithKey, evaluateWork, mergeEvaluations } from '@/lib/handwriting/evaluate';
import { decode, judgePicture, prepare, type Options } from '@/lib/handwriting/preprocess';
import { ReadLines, type Evaluation } from '@/lib/handwriting/schema';
import type { RawLine } from '@/lib/handwriting/steps';
import { asLanguage } from '@/lib/languages';
import type { Profile } from '@/lib/storage/types';
import type { WorkRecord } from '@/lib/work/check';
import { HINTS, type PictureHint } from './frame';
import { MarkLayer, type Mark } from './MarkLayer';
import { TeacherPanel } from './TeacherPanel';
import { useWorkTeacher } from './useWorkTeacher';
import { ScanOverlay, Verdict } from '@/components/ui/Moments';

const MAX_PAGES = 6;
const MAX_BYTES = 12 * 1024 * 1024;

interface Page {
  id: string;
  name: string;
  original: Blob;
  originalUrl: string;
  bitmap: ImageBitmap;
  options: Options;
  processed: Blob | null;
  url: string;
  aspect: number;
  hint: PictureHint;
  straightened: boolean;
  /** The student chose to use a picture that looks blurry. */
  allowBlurry: boolean;
  useOriginal: boolean;
  typed?: string;
}
type Phase = 'adding' | 'reading' | 'done';
type View = 'original' | 'markup';

const WORDS = { correct: 'Right', wrong: 'Check this', unreadable: 'Not clear', incomplete: 'Not finished', alternate: 'Right, another way', partial: 'So far', noted: 'Step' } as const;
const OVERALL: Record<Evaluation['status'], string> = {
  correct: 'No mistakes found. Well done!', has_mistakes: 'I found some steps to look at together.', partial: 'Right so far, but some of it could not be checked.',
  incomplete: 'Some lines are not finished yet.', unreadable: 'I could not read this paper clearly. Please add a clearer photo.', needs_review: 'This needs your teacher to check it. I have no answer key for it.',
};

/**
 * Upload Paper: photos of finished written work, on their own. There is no camera and no live
 * connection here. Pages are prepared in the browser (original kept), read one at a time, and
 * the teacher goes through the mistakes with the student, one at a time.
 */
export function UploadPaper({ profile }: { profile: Profile }) {
  const { store } = useLearner();
  const { status } = useServerStatus();
  const teacher = useWorkTeacher(profile, Boolean(status?.voice.serverStt), Boolean(status?.voice.browserCloud));
  const language = asLanguage(profile.language);
  const [pages, setPages] = useState<Page[]>([]);
  const [phase, setPhase] = useState<Phase>('adding');
  const [subject, setSubject] = useState<'maths' | 'other'>('maths');
  const [key, setKey] = useState('');
  const [useAI, setUseAI] = useState(false);
  const [problem, setProblem] = useState('');
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<Evaluation | null>(null);
  const [reader, setReader] = useState<WorkRecord['reader']>('device');
  const [view, setView] = useState<View>('markup');
  const [current, setCurrent] = useState(0);
  const [shown, setShown] = useState(0);
  const [doubt, setDoubt] = useState('');
  const [thread, setThread] = useState<{ from: 'me' | 'teacher'; text: string }[]>([]);
  const [asking, setAsking] = useState(false);
  /** Counts the checks, so each result gets its own tick or cross. */
  const [checks, setChecks] = useState(0);
  const recordId = useRef(crypto.randomUUID());
  const pagesRef = useRef<Page[]>([]);
  useEffect(() => { pagesRef.current = pages; });
  useEffect(() => () => { for (const p of pagesRef.current) { URL.revokeObjectURL(p.url); URL.revokeObjectURL(p.originalUrl); p.bitmap.close(); } }, []);

  const rebuild = useCallback(async (page: Page, options: Options): Promise<Page> => {
    const done = await prepare(page.bitmap, options);
    URL.revokeObjectURL(page.url);
    return { ...page, options, processed: done.blob, url: URL.createObjectURL(done.blob), aspect: done.width / done.height, straightened: done.straightened };
  }, []);

  async function add(files: FileList | null, replaceId?: string, checkNow = false) {
    if (!files?.length) return;
    setProblem('');
    const room = replaceId ? 1 : MAX_PAGES - pages.length;
    const take = Array.from(files).slice(0, room);
    if (!take.length) return setProblem(`You can add up to ${MAX_PAGES} pages.`);
    const made: Page[] = [];
    for (const file of take) {
      if (!/^image\/(jpeg|png)$/.test(file.type)) { setProblem('Only JPG and PNG pictures can be read. Take a photo of the page, or save it as a JPG.'); continue; }
      if (file.size > MAX_BYTES) { setProblem('That picture is too large. Take it again a little further away.'); continue; }
      const bitmap = await decode(file);
      if (!bitmap) { setProblem('That file could not be opened as a picture.'); continue; }
      const options: Options = { rotate: 0, straighten: true, enhance: false };
      const base: Page = { id: crypto.randomUUID(), name: file.name.slice(0, 40) || 'Page', original: file, originalUrl: URL.createObjectURL(file), bitmap, options, processed: null, url: '', aspect: bitmap.width / bitmap.height, hint: judgePicture(bitmap), straightened: false, allowBlurry: false, useOriginal: false };
      made.push(await rebuild(base, options));
    }
    setResult(null); setPhase('adding');
    setPages((all) => {
      if (replaceId) { const old = all.find((p) => p.id === replaceId); if (old) { URL.revokeObjectURL(old.url); URL.revokeObjectURL(old.originalUrl); old.bitmap.close(); } return all.map((p) => (p.id === replaceId ? made[0] ?? p : p)); }
      return [...all, ...made];
    });
    // A clear photo just taken is checked at once: the child has nothing more to press.
    if (checkNow && subject === 'maths' && !pages.length && made.length === 1 && made[0].hint === 'good') void check(made);
  }
  const remove = (id: string) => { setResult(null); setPhase('adding'); setPages((all) => { const old = all.find((p) => p.id === id); if (old) { URL.revokeObjectURL(old.url); URL.revokeObjectURL(old.originalUrl); old.bitmap.close(); } return all.filter((p) => p.id !== id); }); };
  const change = async (id: string, patch: Partial<Options>) => {
    const page = pages.find((p) => p.id === id);
    if (!page) return;
    const next = await rebuild(page, { ...page.options, ...patch });
    setResult(null);
    setPages((all) => all.map((p) => (p.id === id ? { ...next, hint: p.hint, allowBlurry: p.allowBlurry, useOriginal: p.useOriginal } : p)));
  };

  const blocked = pages.some((p) => (p.hint === 'blurry' || p.hint === 'dark') && !p.allowBlurry && !p.typed);
  const canCheck = pages.length > 0 && !blocked && phase !== 'reading';

  async function readPage(page: Page): Promise<{ lines: RawLine[]; reader: 'device' | 'ai' }> {
    if (page.typed !== undefined) return { lines: page.typed.split('\n').filter((l) => l.trim()).map((text) => ({ text, confidence: 1, confirmed: true })), reader: 'device' };
    const form = new FormData();
    // The page as the student sees it: the original if they asked for that, else the prepared one.
    form.append('image', page.useOriginal ? page.original : page.processed ?? page.original, 'page.jpg');
    form.append('studentRef', profile.id);
    if (useAI) form.append('ai', '1');
    let response = await fetch('/api/work', { method: 'POST', body: form, headers: await authHeaders() });
    let body = (await response.json().catch(() => null)) as unknown;
    // This server has no reader of its own (not a Mac): use the AI reader, if it is switched on. The parent's permission is still checked there.
    if (!response.ok && !useAI && status?.vision && (body as { code?: string } | null)?.code === 'reader_unavailable') {
      setUseAI(true);
      form.append('ai', '1');
      response = await fetch('/api/work', { method: 'POST', body: form, headers: await authHeaders() });
      body = (await response.json().catch(() => null)) as unknown;
    }
    if (!response.ok) throw new Error((body as { error?: string } | null)?.error ?? 'The page could not be read.');
    const parsed = ReadLines.parse(body);
    return { lines: parsed.lines.map((l) => ({ text: l.text, confidence: l.confidence, box: l.box })), reader: parsed.reader ?? 'device' };
  }

  async function check(list: Page[] = pages) {
    setPhase('reading'); setProblem(''); setProgress(0); setResult(null); teacher.clear(); setThread([]);
    const parts: Evaluation[] = [];
    let used: WorkRecord['reader'] = 'device';
    try {
      for (const [i, page] of list.entries()) {
        const read = await readPage(page);
        used = read.reader;
        const lines = read.lines.map((l) => ({ ...l, page: i }));
        parts.push(subject === 'other' ? evaluateWithKey({ lines, key: key.split('\n'), language }) : evaluateWork({ lines, language }));
        setProgress(i + 1);
      }
      const merged = mergeEvaluations(parts);
      setReader(used); setResult(merged); setChecks((n) => n + 1); setPhase('done'); setView('markup'); setShown(0);
      present(merged.mistakes, 0);
      const record: WorkRecord = { id: recordId.current, at: new Date().toISOString(), reader: used, result: merged.status === 'correct' ? 'correct' : merged.status === 'has_mistakes' ? 'mistake' : 'unclear',
        lines: merged.steps.map((s) => ({ text: s.text.slice(0, 100), verdict: s.status === 'wrong' ? 'wrong' : s.status === 'correct' || s.status === 'alternate' ? 'correct' : s.status === 'noted' ? 'noted' : 'unclear' })) };
      void store?.saveRecord(profile.id, 'work', record).catch((e) => console.error(e));
    } catch (error) {
      console.error(error);
      setPhase('adding');
      const said = error instanceof Error ? error.message : 'The page could not be read.';
      setProblem(/type your steps/i.test(said) ? said : `${said} You can type the steps instead.`);
    }
  }

  const mistakes = result?.mistakes ?? [];
  const mistake = mistakes[current];
  // The teacher takes one mistake at a time: moving to another starts her explanation again with that one.
  const present = (list: Evaluation['mistakes'], at: number) => {
    const m = list[at];
    setCurrent(at);
    teacher.clear();
    setThread([]);
    if (m) { setShown(m.page); teacher.apply({ type: 'confirmed', mistake: m }); }
  };

  const marks = useMemo<Mark[]>(() => {
    if (!result || view === 'original') return [];
    const out: Mark[] = [];
    for (const s of result.steps) {
      if (s.page !== shown || !s.bbox) continue;
      const m = result.mistakes.find((x) => x.stepId === s.id);
      if (m) { const here = m.id === mistake?.id; out.push({ id: m.id, box: s.bbox, tone: here ? 'wrong' : 'focus', shapes: here ? ['circle', 'rectangle', 'underline', 'arrow', 'label'] : ['rectangle'], label: `Mistake ${result.mistakes.indexOf(m) + 1}`, target: here }); }
      else if (s.status === 'correct' || s.status === 'alternate') out.push({ id: s.id, box: s.bbox, tone: 'ok', shapes: ['underline'] });
      else if (s.status === 'unreadable') out.push({ id: s.id, box: s.bbox, tone: 'unclear', shapes: ['rectangle'] });
    }
    return out;
  }, [result, view, shown, mistake]);

  async function askDoubt() {
    const q = doubt.trim();
    if (!q || !mistake || asking) return;
    setDoubt(''); setAsking(true);
    setThread((t) => [...t, { from: 'me', text: q }]);
    let reply = '';
    try {
      const body = DoubtBody.parse({ grade: profile.grade, board: profile.curriculum, language: profile.language, studentRef: profile.id, sessionRef: `work-${profile.id}`.slice(0, 64), question: q,
        // What was already asked and answered, so that "why" or "that one" has something to point at.
        history: thread.flatMap((m, i) => (m.from === 'me' && thread[i + 1]?.from === 'teacher' ? [{ question: m.text.slice(0, 300), answer: thread[i + 1].text.slice(0, 1500) }] : [])).slice(-8),
        mistake: { recognizedText: mistake.recognizedText, category: mistake.category, explanation: mistake.explanation, correctMethod: mistake.correctMethod, concept: mistake.concept } });
      const response = await fetch('/api/work/doubt', { method: 'POST', headers: { 'content-type': 'application/json', ...(await authHeaders()) }, body: JSON.stringify(body) });
      const data = (await response.json().catch(() => null)) as { reply?: string; error?: string } | null;
      reply = response.ok && data?.reply ? data.reply : '';
      if (!reply) reply = `${data?.error ? `${data.error} ` : ''}Here is the method again: ${offlineAnswer(mistake)}`;
    } catch (error) {
      console.error(error);
      reply = `I could not reach the AI teacher. Here is the method again: ${offlineAnswer(mistake)}`;
    }
    setThread((t) => [...t, { from: 'teacher', text: reply }]);
    teacher.say(reply, 'explaining');
    setAsking(false);
  }

  const page = pages[shown] ?? pages[0];
  const unreadableOnly = result?.status === 'unreadable';

  return (
    <div className="space-y-5" data-testid="upload-paper">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">Upload Paper</h1>
        <Link href="/test/written" className="btn btn-quiet">Back</Link>
      </div>

      {phase !== 'done' && (
        <section className="panel space-y-4" aria-labelledby="up-pages">
          <h2 id="up-pages" className="text-xl font-bold">1. Add your pages</h2>
          <p className="text-soft">Take a clear photo of each page in good light, with the whole paper in the picture. Up to {MAX_PAGES} pages. Pictures are not kept.</p>
          <div className="flex flex-wrap gap-3">
            <label className="btn btn-sun cursor-pointer"><Icon name="upload" size={18} className="mr-2" />Upload pages
              <input data-testid="upload-input" type="file" accept="image/jpeg,image/png" multiple className="sr-only" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
            </label>
            <label className="btn btn-quiet cursor-pointer"><Icon name="camera" size={18} className="mr-2" />Take a photo
              <input data-testid="photo-input" type="file" accept="image/*" capture="environment" className="sr-only" onChange={(e) => { void add(e.target.files, undefined, true); e.target.value = ''; }} />
            </label>
          </div>
          {pages.length > 0 && (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="page-list">
              {pages.map((p, i) => (
                <li key={p.id} className="panel space-y-2" data-testid="page-card" data-hint={p.hint}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture held only in this page. */}
                  <img src={p.useOriginal ? p.originalUrl : p.url} alt={`Page ${i + 1} of your paper`} className="block max-h-64 w-full rounded-lg bg-white object-contain" />
                  <p className="font-bold">Page {i + 1}</p>
                  {(p.hint === 'blurry' || p.hint === 'dark') && !p.typed && (
                    <div className="notice" data-tone="bad" data-testid="clear-image-request">
                      <p>{p.hint === 'blurry' ? 'This picture looks blurry. Please take it again, holding the camera still.' : 'This picture is too dark. Please add light and take it again.'}</p>
                      {!p.allowBlurry && <button type="button" className="link" onClick={() => setPages((all) => all.map((x) => (x.id === p.id ? { ...x, allowBlurry: true } : x)))}>Use this picture anyway</button>}
                    </div>
                  )}
                  {p.hint === 'bright' && <p className="notice" data-tone="info">{HINTS.bright}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn btn-tool" onClick={() => void change(p.id, { rotate: ((p.options.rotate + 90) % 360) as Options['rotate'] })}>Turn</button>
                    <button type="button" className="btn btn-tool" aria-pressed={p.options.straighten} onClick={() => void change(p.id, { straighten: !p.options.straighten })}>{p.options.straighten ? (p.straightened ? 'Straightened' : 'No edge found') : 'Straighten'}</button>
                    <button type="button" className="btn btn-tool" aria-pressed={p.options.enhance} onClick={() => void change(p.id, { enhance: !p.options.enhance })}>Brighten</button>
                    <button type="button" className="btn btn-tool" aria-pressed={p.useOriginal} onClick={() => setPages((all) => all.map((x) => (x.id === p.id ? { ...x, useOriginal: !x.useOriginal } : x)))}>{p.useOriginal ? 'Using original' : 'Use original'}</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <label className="btn btn-quiet cursor-pointer">Replace<input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => { void add(e.target.files, p.id); e.target.value = ''; }} /></label>
                    <button type="button" className="btn btn-quiet" onClick={() => remove(p.id)}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {pages.length === 0 && <button type="button" className="link" onClick={() => setPages([{ id: crypto.randomUUID(), name: 'typed', original: new Blob(), originalUrl: '', bitmap: undefined as unknown as ImageBitmap, options: { rotate: 0, straighten: false, enhance: false }, processed: null, url: '', aspect: 1, hint: 'good', straightened: false, allowBlurry: true, useOriginal: false, typed: '' }])}>Type the steps instead</button>}
          {pages.some((p) => p.typed !== undefined) && (
            <label className="block font-bold">Type each step on its own line
              <textarea className="field mt-1 block w-full font-mono" rows={5} data-testid="typed-steps" value={pages[0].typed ?? ''} onChange={(e) => setPages([{ ...pages[0], typed: e.target.value }])} />
            </label>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 font-semibold">Subject
              <select className="field" value={subject} onChange={(e) => setSubject(e.target.value as 'maths' | 'other')} data-testid="subject">
                <option value="maths">Maths (checked by calculation)</option>
                <option value="other">Another subject (checked against an answer key)</option>
              </select>
            </label>
            {status?.vision && <label className="flex items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-[var(--pen)]" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} /> Use the AI reader (pages go to Groq; a parent must allow it)</label>}
          </div>
          {subject === 'other' && <label className="block font-bold">Answer key, one answer on each line
            <textarea className="field mt-1 block w-full" rows={3} maxLength={800} value={key} onChange={(e) => setKey(e.target.value)} />
          </label>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-primary btn-big" data-testid="check-paper" disabled={!canCheck} onClick={() => void check()}>{phase === 'reading' ? `Reading page ${Math.min(progress + 1, pages.length)} of ${pages.length}…` : 'Check my paper'}</button>
            {blocked && <p className="text-soft">Take the blurry or dark pictures again, or choose to use them anyway.</p>}
          </div>
          {phase === 'reading' && pages[progress] && pages[progress].typed === undefined && (
            <div className="relative mx-auto w-full max-w-sm overflow-hidden rounded-xl">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture held only in this page. */}
              <img src={pages[progress].url} alt="" className="block max-h-[50svh] w-full bg-white object-contain" />
              <ScanOverlay />
            </div>
          )}
          <Thinking active={phase === 'reading'} kind="paper" language={language} className="mx-auto" />
          {problem && <p role="alert" className="notice" data-tone="bad" data-testid="work-problem">{problem}{problem.includes('permission') && <> <PermissionLink student={profile.id} /></>}</p>}
        </section>
      )}

      {phase === 'done' && result && (
        <>
          {(result.status === 'correct' || result.status === 'has_mistakes') && (
            <Verdict key={checks} right={result.status === 'correct'} label={result.status === 'correct' ? 'All correct!' : `Line ${result.steps.findIndex((s) => s.status === 'wrong') + 1} is wrong`} />
          )}
          <section className="panel space-y-2" data-testid="upload-result" data-status={result.status} data-result={result.status === 'has_mistakes' ? 'mistake' : result.status === 'correct' ? 'correct' : 'unclear'} aria-live="polite">
            <h2 className="text-2xl font-bold">{OVERALL[result.status]}</h2>
            <p className="text-soft" data-testid="overall-counts">{result.counts.correct + result.counts.alternate} steps right · {result.counts.wrong} to fix · {result.counts.unreadable} not clear · {result.counts.incomplete} not finished{reader === 'typed' ? '' : ''}</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-quiet" onClick={() => { setPhase('adding'); setResult(null); teacher.clear(); }}>{unreadableOnly ? 'Add a clearer photo' : 'Change my pages'}</button>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-3" aria-label="Your paper">
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="View" className="flex gap-2">
                  <button type="button" className="btn btn-tool" data-testid="view-original" aria-pressed={view === 'original'} onClick={() => setView('original')}>Original</button>
                  <button type="button" className="btn btn-tool" data-testid="view-markup" aria-pressed={view === 'markup'} onClick={() => setView('markup')}>Teacher Markup</button>
                </div>
                {pages.length > 1 && <div className="flex gap-2" role="group" aria-label="Page">{pages.map((_, i) => <button key={i} type="button" className="btn btn-tool" aria-pressed={shown === i} onClick={() => setShown(i)}>Page {i + 1}</button>)}</div>}
              </div>
              {page && page.typed === undefined ? (
                <div className="paper-view overflow-hidden rounded-xl bg-white" data-testid="paper-view" data-view={view} style={{ aspectRatio: String(page.aspect) }}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- a picture held only in this page. */}
                  <img src={view === 'original' ? page.originalUrl : page.useOriginal ? page.originalUrl : page.url} alt={`Page ${shown + 1}`} className="absolute inset-0 h-full w-full object-fill" />
                  {view === 'markup' && <MarkLayer marks={marks} map={(p) => ({ x: p.x * 1000, y: (p.y * 1000) / page.aspect })} width={1000} height={Math.round(1000 / page.aspect)} testId="upload-marks" />}
                </div>
              ) : <p className="notice" data-tone="info">These steps were typed, so there is no picture to mark.</p>}
              {unreadableOnly && <p className="notice" data-tone="bad" data-testid="unreadable-note">I could not read any line clearly. Please add a clearer photo, with dark ink and good light.</p>}
              <ol className="space-y-2" data-testid="steps-list">
                {result.steps.map((s, i) => (
                  <li key={s.id} className={`rounded-xl border-2 p-3 ${s.status === 'wrong' ? 'border-danger bg-red-50' : s.status === 'correct' || s.status === 'alternate' ? 'border-leaf bg-green-50' : s.status === 'unreadable' || s.status === 'incomplete' ? 'border-marigold bg-marigold-soft' : 'border-line'}`} data-testid="work-line" data-status={s.status} data-verdict={s.status === 'wrong' ? 'wrong' : s.status === 'correct' || s.status === 'alternate' ? 'correct' : s.status === 'noted' ? 'noted' : 'unclear'}>
                    <span className="font-bold">Line {i + 1}</span> <span className="font-mono text-lg">{s.text}</span> {s.status !== 'noted' && <span className="font-bold">· {WORDS[s.status]}</span>}
                  </li>
                ))}
              </ol>
            </section>

            <aside className="min-w-0 space-y-3">
              {mistakes.length > 0 ? (
                <>
                  <div className="panel flex flex-wrap items-center justify-between gap-2" data-testid="mistake-nav">
                    <p className="font-bold" data-testid="mistake-counter">Mistake {current + 1} of {mistakes.length}</p>
                    <div className="flex gap-2">
                      <button type="button" className="btn btn-quiet" data-testid="prev-mistake" disabled={current === 0} onClick={() => present(mistakes, current - 1)}>Previous</button>
                      <button type="button" className="btn btn-quiet" data-testid="next-mistake" disabled={current >= mistakes.length - 1} onClick={() => present(mistakes, current + 1)}>Next</button>
                    </div>
                  </div>
                  <TeacherPanel teacher={teacher} asking={teacher.flow.phase === 'asking'} onAnswer={(text) => teacher.apply({ type: 'answer', said: text })} onSkip={() => teacher.apply({ type: 'skip' })}>
                    {mistake && (
                      <div className="panel space-y-1" data-testid="mistake-card" data-category={mistake.category} data-page={mistake.page}>
                        <p className="font-bold">{mistake.concept}</p>
                        <p>{mistake.explanation}</p>
                        <p className="text-soft">{mistake.correctMethod}</p>
                      </div>
                    )}
                    <form className="panel space-y-2" onSubmit={(e) => { e.preventDefault(); void askDoubt(); }} data-testid="doubt-box">
                      <label className="block font-bold">Do you have a doubt about this step?
                        <input className="field mt-1 block w-full" value={doubt} maxLength={300} autoComplete="off" placeholder="Why do I carry 1?" onChange={(e) => setDoubt(e.target.value)} />
                      </label>
                      <button type="submit" className="btn btn-primary" disabled={!doubt.trim() || asking}>{asking ? 'Thinking…' : 'Ask my teacher'}</button>
                      <Thinking active={asking} kind="doubt" language={language} className="thinking-screen" />
                      <ul className="space-y-2" aria-live="polite" data-testid="doubt-thread">
                        {thread.map((m, i) => <li key={i} className={m.from === 'me' ? 'text-right font-semibold' : ''} data-from={m.from}>{m.text}</li>)}
                      </ul>
                    </form>
                  </TeacherPanel>
                </>
              ) : (
                <div className="panel" data-testid="no-mistakes">
                  <p className="text-lg font-bold">{result.status === 'correct' ? 'I did not find a mistake on this paper.' : 'There is no mistake to explain yet.'}</p>
                  <p className="text-soft">I only mark a step when I am sure it is wrong.</p>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
