'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LearnerPage } from '@/components/ui/SiteHeader';
import { Camera } from '@/components/work/Camera';
import { PhoneCameraConnect } from '@/components/work/PhoneCameraConnect';
import { usePhoneCamera } from '@/lib/phone-camera/useHostCamera';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';
import { authHeaders } from '@/lib/client/supabase';
import { asClass } from '@/lib/grades';
import { asLanguage } from '@/lib/languages';
import { builtinMathsPaper } from '@/lib/tests/builtin';
import { checkWork, type SeenLine, type WorkRecord, type WorkResult } from '@/lib/work/check';
import type { Profile } from '@/lib/storage/types';
import { Icon } from '@/components/ui/Icon';

interface Picture { url: string; blob: Blob }
interface Round {
  /** One saved record per picture or typed attempt: correcting the words updates it. */
  id: string;
  lines: SeenLine[];
  paper: [number, number][] | null;
  reader: WorkRecord['reader'];
  result: WorkResult | null;
  note?: string;
}

const SUM = /^[\d\s+\-×÷/().]+= \?$/;
const STYLE = { correct: 'border-leaf bg-green-50', wrong: 'border-danger bg-red-50', unclear: 'border-marigold bg-marigold-soft', noted: 'border-line' } as const;
const LABEL = { correct: 'Right', wrong: 'Check this', unclear: 'Not clear', noted: 'Step' } as const;
const MARK = { correct: 'check', wrong: 'cross', unclear: 'help' } as const;
const STROKE = { correct: '#17703f', wrong: '#a8231c', unclear: '#ffb000', noted: '#4a78c9' } as const;

function Marked({ picture, round }: { picture: Picture; round: Round }) {
  const lines = round.result?.lines ?? [];
  return (
    <figure className="relative">
      {/* eslint-disable-next-line @next/next/no-img-element -- a picture held only in this page. */}
      <img src={picture.url} alt="The paper you captured" className="block w-full rounded-xl" />
      <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        {round.paper && <polygon points={round.paper.map((p) => p.join(',')).join(' ')} fill="none" stroke="#4a78c9" strokeWidth="2" vectorEffect="non-scaling-stroke" />}
        {lines.map((line, i) => line.box && line.verdict !== 'noted' && (
          <rect key={i} data-testid="mark-box" data-verdict={line.verdict} x={line.box[0] - 0.008} y={line.box[1] - 0.008} width={line.box[2] + 0.016} height={line.box[3] + 0.016}
            fill={line.verdict === 'wrong' ? 'rgba(168,35,28,0.14)' : 'none'} stroke={STROKE[line.verdict]} strokeWidth={line.verdict === 'wrong' ? 5 : 2} strokeDasharray={line.verdict === 'unclear' ? '8 5' : undefined} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </figure>
  );
}

function WrittenWork({ profile }: { profile: Profile }) {
  const { store } = useLearner();
  const { status } = useServerStatus();
  const language = asLanguage(profile.language);
  const [question, setQuestion] = useState('');
  const [picture, setPicture] = useState<Picture | null>(null);
  const [round, setRound] = useState<Round | null>(null);
  const [reading, setReading] = useState(false);
  const [useAI, setUseAI] = useState(false);
  const [problem, setProblem] = useState('');
  const phone = usePhoneCamera();

  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const show = (blob: Blob) => { setPicture({ blob, url: URL.createObjectURL(blob) }); setRound(null); setProblem(''); };
  const again = () => { setPicture(null); setRound(null); setProblem(''); };

  function newSum() {
    for (let i = 0; i < 20; i++) {
      const found = builtinMathsPaper(asClass(profile.grade), language).questions.find((q) => SUM.test(q.prompt));
      if (found) return setQuestion(found.prompt.replace(/ = \?$/, ''));
    }
  }

  async function check(next: Round) {
    const result = checkWork(next.lines, { question: question || undefined, language });
    setRound({ ...next, result });
    const record: WorkRecord = {
      id: next.id, at: new Date().toISOString(), question: question || undefined, reader: next.reader, result: result.result,
      lines: result.lines.map((l) => ({ text: l.text.slice(0, 100), verdict: l.verdict, why: l.why })),
    };
    try { await store!.saveRecord(profile.id, 'work', record); setProblem(''); }
    catch (error) { console.error(error); setProblem('This check could not be saved.'); }
  }

  async function read() {
    if (!picture || reading) return;
    setReading(true);
    setProblem('');
    try {
      const form = new FormData();
      form.append('image', picture.blob, 'work.jpg');
      form.append('studentRef', profile.id);
      if (useAI) form.append('ai', '1');
      const response = await fetch('/api/work', { method: 'POST', body: form, headers: await authHeaders() });
      const body = (await response.json().catch(() => null)) as { lines?: SeenLine[]; paper?: Round['paper']; reader?: 'device' | 'ai'; note?: string; error?: string } | null;
      if (!response.ok || !body?.lines) setProblem(body?.error ?? 'The picture could not be read. Please try again.');
      else if (!body.lines.length) setProblem('No writing was found in the picture. Move closer, add light, write in dark ink, and take it again.');
      else await check({ id: crypto.randomUUID(), lines: body.lines, paper: body.paper ?? null, reader: body.reader ?? 'device', result: null, note: body.note });
    } catch (error) {
      console.error(error);
      setProblem('The server cannot be reached. Please try again.');
    } finally {
      setReading(false);
    }
  }

  const edit = (index: number, change: Partial<SeenLine>) => setRound((r) => r && { ...r, result: null, lines: r.lines.map((l, i) => (i === index ? { ...l, ...change } : l)) });
  const result = round?.result;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl sm:text-4xl">Check My Written Work</h1>
        <Link href="/test" className="btn btn-quiet">Back to tests</Link>
      </div>

      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">1. The sum</h2>
        <div className="flex flex-wrap items-end gap-3">
          <label className="font-bold">The sum you are solving (optional)
            <input className="field mt-1 block !text-xl font-normal" value={question} maxLength={80} placeholder="47 + 38" autoComplete="off" onChange={(e) => { setQuestion(e.target.value); setRound((r) => r && { ...r, result: null }); }} />
          </label>
          <button type="button" className="btn btn-quiet" onClick={newSum}>Give me a sum</button>
        </div>
        <p className="text-soft">Write each step on its own line with dark ink, using digits and + − × ÷ =. Only arithmetic is checked.</p>
      </section>

      <section className="panel space-y-3">
        <h2 className="text-xl font-bold">2. Show your paper</h2>
        {!profile.camera ? (
          <p className="notice" data-testid="camera-not-allowed">The camera is not allowed for {profile.nickname} yet. A grown-up can open <Link href="/parent" className="link">Parent area</Link>, then Children, and tick <strong>Camera</strong>. You can still type your steps below.</p>
        ) : picture ? (
          <>
            {round ? <Marked picture={picture} round={round} /> : (
              // eslint-disable-next-line @next/next/no-img-element -- a picture held only in this page.
              <img src={picture.url} alt="The paper you captured" className="block w-full rounded-xl" />
            )}
            {status?.vision && <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--pen)]" checked={useAI} onChange={(e) => setUseAI(e.target.checked)} /> Use the AI reader (this picture is sent to Groq; a parent must allow it)</label>}
            <div className="flex flex-wrap gap-3">
              <button type="button" className="btn btn-sun" disabled={reading} onClick={() => void read()}>{reading ? 'Reading your writing…' : 'Check My Work'}</button>
              <button type="button" className="btn btn-quiet" disabled={reading} onClick={again}>Take another picture</button>
            </div>
          </>
        ) : (
          <>
            <Camera onCapture={show} phoneStream={phone.stream} phoneConnect={<PhoneCameraConnect phone={phone} />} />
            <details>
              <summary className="link cursor-pointer">Which camera works for paper?</summary>
              <ul className="mt-2 list-disc pl-5">
                <li>An overhead camera, or an iPhone near this Mac (Continuity Camera), pointed down at the paper.</li>
                <li>If a camera named “Desk View” appears in the Camera list, choose it and put the paper in front of the Mac.</li>
                <li>Otherwise hold the paper up to the built-in camera and press Capture.</li>
              </ul>
            </details>
            <label className="btn btn-quiet cursor-pointer">Or upload a photo of the paper
              <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) show(file); }} />
            </label>
          </>
        )}
        {!round && <button type="button" className="link block" onClick={() => setRound({ id: crypto.randomUUID(), lines: [{ text: '', confidence: 1, confirmed: true }], paper: null, reader: 'typed', result: null })}>Type my steps instead</button>}
        {problem && <p role="alert" className="notice" data-tone="bad" data-testid="work-problem">{problem}</p>}
      </section>

      {round && (
        <section className="panel space-y-3" aria-live="polite">
          <h2 className="text-xl font-bold">3. {round.reader === 'typed' ? 'Your steps' : 'This is what I read'}</h2>
          {round.reader !== 'typed' && <p className="text-soft">Reading handwriting can go wrong. If a line is not what you wrote, correct it and press Check again.</p>}
          {round.note && <p className="notice" data-tone="info">{round.note}</p>}
          {result && (
            <div className={`rounded-xl border-2 p-3 ${STYLE[result.result === 'mistake' ? 'wrong' : result.result]}`} data-testid="work-result" data-result={result.result}>
              <p className="text-lg font-bold">{result.result === 'correct' ? 'Your steps are right. Well done!' : result.result === 'mistake' ? (result.firstWrong !== null ? `Look at line ${result.firstWrong + 1} first.` : 'Check your answer.') : 'I could not check all of it yet.'}</p>
              {result.final && <p className="mt-1">{result.final}</p>}
            </div>
          )}
          <ol className="space-y-2">
            {round.lines.map((line, i) => {
              const checked = result?.lines[i];
              return (
                <li key={i} className={`rounded-xl border-2 p-3 ${STYLE[checked?.verdict ?? 'noted']}`} data-testid="work-line" data-verdict={checked?.verdict ?? 'unchecked'}>
                  <label className="flex flex-wrap items-center gap-3">
                    <span className="font-bold">Line {i + 1}</span>
                    <input className="field min-w-0 flex-1 font-mono !text-xl" value={line.text} maxLength={100} autoComplete="off" onChange={(e) => edit(i, { text: e.target.value, confirmed: true })} />
                    {checked && <span className="font-bold">{checked.verdict !== 'noted' && <Icon name={MARK[checked.verdict]} size={16} className="mr-1" />}{LABEL[checked.verdict]}</span>}
                  </label>
                  {checked?.why && <p className="mt-1">{checked.why}</p>}
                  {checked?.verdict === 'unclear' && !line.confirmed && <button type="button" className="link mt-1" onClick={() => void check({ ...round, lines: round.lines.map((l, j) => (j === i ? { ...l, confirmed: true } : l)) })}>Yes, this is what I wrote</button>}
                </li>
              );
            })}
          </ol>
          <div className="flex flex-wrap gap-3">
            <button type="button" className="btn btn-primary" disabled={!round.lines.some((l) => l.text.trim())} onClick={() => void check(round)}>{result || round.reader !== 'typed' ? 'Check again' : 'Check my steps'}</button>
            <button type="button" className="btn btn-quiet" onClick={() => setRound({ ...round, result: null, lines: [...round.lines, { text: '', confidence: 1, confirmed: true }] })}>Add a line</button>
            <button type="button" className="btn btn-quiet" onClick={again}>Correct it on paper and take a new picture</button>
          </div>
        </section>
      )}
    </div>
  );
}

function Keyed() {
  const { profile } = useLearner();
  return profile ? <WrittenWork key={profile.id} profile={profile} /> : null;
}

export default function WrittenWorkPage() {
  return <LearnerPage><Keyed /></LearnerPage>;
}
