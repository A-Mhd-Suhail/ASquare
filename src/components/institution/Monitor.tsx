'use client';

import { useEffect, useRef, useState } from 'react';
import { MONITOR_NOTICE_VERSION, dateKey, type ClassReport } from '@/lib/institution';
import { send, studentsOf, useSchool } from './api';
import { longDate, useDay } from './Calendar';
import { Bird } from './Bird';

/** What everyone is told before the classroom camera is used. Kept in one place so it is the same everywhere. */
export function MonitorNotice() {
  return (
    <div className="inst-notice" data-testid="monitor-notice">
      <h4 className="font-bold">How the classroom camera (SI-Monitor) works</h4>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
        <li>It is pointed at the teacher and the board only, not at students.</li>
        <li>The video is looked at only inside this browser on the classroom device. No video is saved or sent anywhere.</li>
        <li>Only when the teacher presses “Read the board” and confirms no student is in it, one still picture of the board goes to an AI reading service (Groq) to turn the writing into words. The site does not keep the picture.</li>
        <li>For the report, only numbers are sent: how long the class ran, how long a person was moving in view and the longest time nobody was. The teacher checks and sends the board words.</li>
        <li>From those, the site makes notes for students and a report for the Head Master. The report gives measurements, not judgments about a person.</li>
        <li>It does not recognise faces and does not take attendance. Teachers mark attendance.</li>
        <li>A student whose parent has not agreed must not be in view. Parents decide in the parent login.</li>
        <li>This is a prototype. Its measurements are rough and must not be used alone to decide anything about a teacher.</li>
      </ul>
    </div>
  );
}

/** The institution's switch for the classroom camera, for the admin and Head Master. */
export function MonitorSettings() {
  const { view, reload } = useSchool();
  const [agree, setAgree] = useState(false);
  const [problem, setProblem] = useState('');
  const on = view.monitor.enabled && view.monitor.noticeVersion === MONITOR_NOTICE_VERSION;
  const students = view.people.filter((p) => p.role === 'student').length;
  return (
    <section className="panel space-y-3" aria-labelledby="mon-set">
      <h3 id="mon-set" className="text-lg font-bold">Classroom camera for this institution</h3>
      <MonitorNotice />
      <p data-testid="monitor-state">{on ? `On since ${longDate(view.monitor.at!.slice(0, 10))}, switched on by ${view.monitor.by}.` : 'Off. Teachers cannot start the classroom camera.'}</p>
      <p className="text-sm text-soft">Parents who agreed: {view.cameraConsent.length} of {students} students.</p>
      {on ? <button type="button" className="btn btn-quiet" onClick={async () => { const sent = await send({ action: 'monitor', enabled: false }); setProblem(sent.ok ? '' : sent.error); await reload(); }}>Switch off</button> : (
        <>
          <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>We have read this, told our teachers in writing, and will ask parents before any child is in view.</span></label>
          <button type="button" className="btn btn-primary" disabled={!agree} onClick={async () => { const sent = await send({ action: 'monitor', enabled: true, agree }); setProblem(sent.ok ? '' : sent.error); await reload(); }}>Switch on the classroom camera</button>
        </>
      )}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </section>
  );
}

/**
 * Watches one class through the device camera. Each second it compares a tiny 48x36 grey copy of the picture
 * with the one before, to tell whether someone is moving in view. The picture itself is never kept.
 */
function useMotion(active: boolean) {
  const video = useRef<HTMLVideoElement>(null);
  const [seconds, setSeconds] = useState({ total: 0, seen: 0, still: 0, longest: 0 });
  const [error, setError] = useState('');
  useEffect(() => {
    if (!active) return;
    let stream: MediaStream | null = null;
    let timer = 0;
    let last: Uint8ClampedArray | null = null;
    const canvas = document.createElement('canvas');
    canvas.width = 48; canvas.height = 36;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    navigator.mediaDevices?.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' }, audio: false }).then((s) => {
      stream = s;
      if (video.current) { video.current.srcObject = s; void video.current.play().catch(() => undefined); }
      timer = window.setInterval(() => {
        if (!context || !video.current || video.current.readyState < 2) return;
        context.drawImage(video.current, 0, 0, 48, 36);
        const now = context.getImageData(0, 0, 48, 36).data;
        let changed = 0;
        if (last) for (let i = 0; i < now.length; i += 4) if (Math.abs(now[i] + now[i + 1] + now[i + 2] - last[i] - last[i + 1] - last[i + 2]) > 60) changed++;
        last = now.slice();
        const moved = changed > 20;
        setSeconds((s) => ({ total: s.total + 1, seen: s.seen + (moved ? 1 : 0), still: moved ? 0 : s.still + 1, longest: Math.max(s.longest, moved ? 0 : s.still + 1) }));
      }, 1000);
    }).catch(() => setError('The camera could not start. Allow the camera, or end the class without it.'));
    return () => { window.clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, [active]);
  return { video, seconds, error };
}

export function ClassroomCamera() {
  const { view, reload } = useSchool();
  const date = dateKey(new Date());
  const classes = useDay(date).filter((c) => view.me.role !== 'teacher' || c.teacherId === view.me.id);
  const [periodId, setPeriodId] = useState('');
  const [read, setRead] = useState(false);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(0);
  const [board, setBoard] = useState('');
  const [problem, setProblem] = useState('');
  const [report, setReport] = useState<ClassReport | null>(null);
  const { video: cameraVideo, seconds: watched, error: cameraError } = useMotion(running);
  const [noStudents, setNoStudents] = useState(false);
  const [reading, setReading] = useState(false);
  const on = view.monitor.enabled && view.monitor.noticeVersion === MONITOR_NOTICE_VERSION;
  const chosen = classes.find((c) => c.periodId === periodId);
  if (!on) return <p className="notice" data-testid="monitor-off">The classroom camera is switched off for this institution. The admin or Head Master can switch it on after reading the notice.</p>;
  /** One still of what the camera sees, read into words for the teacher to check. */
  const readBoard = async () => {
    const video = cameraVideo.current;
    if (!video || video.readyState < 2) { setProblem('The camera is not ready yet.'); return; }
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(1280, video.videoWidth); canvas.height = Math.round(canvas.width * (video.videoHeight / video.videoWidth));
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    setReading(true); setProblem('');
    const answer = await fetch('/api/institution/board', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ periodId, noStudents: true, image: canvas.toDataURL('image/jpeg', 0.8) }) })
      .then(async (r) => ({ ok: r.ok, ...(await r.json() as { text?: string; error?: string }) })).catch(() => ({ ok: false, text: '', error: 'The site could not be reached.' }));
    setReading(false); setNoStudents(false);
    if (answer.ok) setBoard((old) => [old.trim(), answer.text].filter(Boolean).join('\n').slice(0, 4000));
    else setProblem(answer.error ?? 'The board could not be read.');
  };
  const students = chosen ? studentsOf(view, chosen.className) : [];
  const agreed = students.filter((s) => view.cameraConsent.includes(s.id)).length;
  return (
    <div className="space-y-4">
      <MonitorNotice />
      <label className="block max-w-md font-bold">Today’s class<select className="field mt-1 block w-full" value={periodId} disabled={running} onChange={(e) => { setPeriodId(e.target.value); setReport(null); }}><option value="">Choose</option>{classes.map((c) => <option key={c.periodId} value={c.periodId}>{c.start} {c.subject}, {c.className}: {c.topic}</option>)}</select></label>
      {!classes.length && <p className="text-soft">You have no classes in the timetable today.</p>}
      {chosen && (
        <>
          <p className="text-sm" data-testid="consent-count">Parents who agreed in {chosen.className}: {agreed} of {students.length}. {agreed < students.length ? 'Keep the camera on the board and teacher so other students are not in view.' : ''}</p>
          <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={read} onChange={(e) => setRead(e.target.checked)} /><span>I have read the notice. The camera points at the board and me only.</span></label>
          <div className="flex flex-wrap gap-2">
            {!running ? <button type="button" className="btn btn-primary" disabled={!read} onClick={() => { setRunning(true); setStarted(Date.now()); setReport(null); }}>Start class with camera</button>
              : <button type="button" className="btn btn-quiet" onClick={() => setRunning(false)}>Stop camera</button>}
          </div>
          {running && (
            <div className="inst-camera">
              <video ref={cameraVideo} muted playsInline aria-label="Classroom camera, shown only on this device" />
              <p role="status" className="tnum">Running {Math.floor(watched.total / 60)} min, person in view {Math.floor(watched.seen / 60)} min. Nothing is recorded.</p>
              {view.boardReader ? (
                <>
                  <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={noStudents} onChange={(e) => setNoStudents(e.target.checked)} /><span>Only the board is in the picture now. No student can be seen.</span></label>
                  <button type="button" className="btn btn-quiet" disabled={!noStudents || reading} onClick={() => void readBoard()}>{reading ? 'Reading…' : 'Read the board'}</button>
                </>
              ) : <p className="text-sm text-soft">Reading the board is not available here. Type the board words below.</p>}
            </div>
          )}
          {cameraError && <p role="alert" className="notice" data-tone="bad">{cameraError}</p>}
          <form className="panel space-y-3" onSubmit={async (e) => {
            e.preventDefault();
            setRunning(false);
            const minutes = started ? Math.round((Date.now() - started) / 60_000) : 0;
            const sent = await send<ClassReport>({ action: 'class-report', date, periodId, minutes: Math.max(minutes, Math.round(watched.total / 60)), presentMinutes: Math.round(watched.seen / 60), awayMinutes: Math.round(watched.longest / 60), boardText: board, notice: true });
            setProblem(sent.ok ? '' : sent.error);
            if (sent.ok) { setReport(sent.data); setBoard(''); await reload(); }
          }}>
            <label className="block font-bold">What was written on the board<textarea className="field mt-1 block w-full" rows={6} maxLength={4000} value={board} onChange={(e) => setBoard(e.target.value)} placeholder="Type or paste the board work. It becomes the students’ notes for today." /></label>
            <p className="text-sm text-soft">{view.boardReader ? 'Check the words the reader found, or type them yourself. ' : 'Type or paste the board work. '}{view.localAI ? 'The local AI on this computer turns it into notes.' : 'No AI is running here, so the board lines are kept as they are.'}</p>
            {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
            <button type="submit" className="btn btn-primary">End class and send report</button>
          </form>
          {report && <ReportCard report={report} />}
        </>
      )}
    </div>
  );
}

export function ReportCard({ report }: { report: ClassReport }) {
  return (
    <article className="inst-note space-y-1" data-testid="class-report">
      <p className="font-bold">{report.subject} for {report.className}, {longDate(report.date)}</p>
      <p className="text-sm text-soft">Planned: {report.plannedTopic}</p>
      <dl className="inst-meters">
        <div><dt>Class time</dt><dd className="tnum">{report.minutes} of {report.scheduledMinutes} min</dd></div>
        <div><dt>Teacher in view</dt><dd className="tnum">{report.presentMinutes} min</dd></div>
        <div><dt>Matches syllabus</dt><dd className="tnum" data-testid="topic-match">{report.topicMatch}%</dd></div>
        <div><dt>Doubts answered that day</dt><dd className="tnum">{report.doubtsAnswered}</dd></div>
      </dl>
      {report.signals.length > 0 ? <ul className="list-disc pl-5 text-sm">{report.signals.map((s) => <li key={s}>{s}</li>)}</ul> : <p className="text-sm">Nothing to look at.</p>}
      <p className="text-xs text-soft">Notes made by {report.made === 'local-ai' ? 'the local AI' : 'the board lines (no AI)'}. Prototype measurements: check before acting on them.</p>
    </article>
  );
}

/** For the Head Master: every classroom report, under each teacher's name, newest first. */
export function Reports() {
  const { view } = useSchool();
  const teachers = [...new Set(view.reports.map((r) => r.teacherName))].sort();
  return (
    <div className="space-y-5">
      <Bird />
      {!view.reports.length && <p className="text-soft">No classroom reports yet. They appear here after a teacher ends a class with the classroom camera.</p>}
      {teachers.map((t) => {
        const list = view.reports.filter((r) => r.teacherName === t).sort((a, b) => b.date.localeCompare(a.date));
        const hours = list.reduce((s, r) => s + r.minutes, 0) / 60;
        const match = Math.round(list.reduce((s, r) => s + r.topicMatch, 0) / list.length);
        return (
          <section key={t} className="space-y-2" aria-label={`Reports for ${t}`}>
            <h3 className="text-lg font-bold">{t} <span className="text-sm font-normal text-soft tnum">{list.length} class{list.length === 1 ? '' : 'es'}, {hours.toFixed(1)} hours, average match {match}%</span></h3>
            {list.map((r) => <ReportCard key={r.id} report={r} />)}
          </section>
        );
      })}
    </div>
  );
}

/** A parent's own decision about the classroom camera. */
export function ParentConsent() {
  const { view, reload } = useSchool();
  const [agree, setAgree] = useState(false);
  const [problem, setProblem] = useState('');
  const granted = view.cameraConsent.includes(view.me.id);
  return (
    <section className="panel space-y-3" aria-labelledby="pc">
      <h3 id="pc" className="text-lg font-bold">Classroom camera and {view.me.name}</h3>
      <MonitorNotice />
      <p data-testid="parent-consent-state">{granted ? `You agreed that ${view.me.name} may be in view of the classroom camera.` : `${view.me.name} must not be in view of the classroom camera.`}</p>
      {granted ? <button type="button" className="btn btn-quiet" onClick={async () => { const sent = await send({ action: 'parent-consent', granted: false }); setProblem(sent.ok ? '' : sent.error); await reload(); }}>Take back my agreement</button> : (
        <>
          <label className="flex gap-3"><input type="checkbox" className="mt-1 h-5 w-5" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I am {view.me.name}’s parent or guardian and I agree. I can take this back at any time.</span></label>
          <button type="button" className="btn btn-primary" disabled={!agree} onClick={async () => { const sent = await send({ action: 'parent-consent', granted: true, agree }); setProblem(sent.ok ? '' : sent.error); await reload(); }}>I agree</button>
        </>
      )}
      <p className="text-xs text-soft">This records what you said here. It does not check identity, so it is not yet the verified parental consent that India’s DPDP Act 2023 (section 9) asks for. The institution must also collect consent in its own way.</p>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
    </section>
  );
}

/** The student's own assistant, which knows their timetable, notes, attendance and marks. */
export function Assistant() {
  const { view } = useSchool();
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [answers, setAnswers] = useState<{ q: string; a: string; made: string }[]>([]);
  const [problem, setProblem] = useState('');
  return (
    <div className="space-y-4">
      <p className="text-soft">{view.localAI ? 'Your assistant runs on the school’s own computer. Your records do not leave it.' : 'The AI is not running on this site, so the assistant answers from your records only: today’s classes, notes, attendance and marks.'}</p>
      <form className="panel flex flex-wrap gap-2" onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const sent = await send<{ answer: string; made: string }>({ action: 'assistant', question, today: dateKey(new Date()) });
        setBusy(false);
        setProblem(sent.ok ? '' : sent.error);
        if (sent.ok) { setAnswers([{ q: question, a: sent.data.answer, made: sent.data.made }, ...answers]); setQuestion(''); }
      }}>
        <input className="field min-w-0 flex-1" aria-label="Ask your assistant" placeholder="What are my classes today?" maxLength={400} value={question} onChange={(e) => setQuestion(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={busy || !question.trim()}>{busy ? 'Thinking…' : 'Ask'}</button>
      </form>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      {answers.map((x, i) => (
        <div key={i} className="inst-note" data-testid="assistant-answer"><p className="font-bold">{x.q}</p><p className="mt-1 whitespace-pre-wrap">{x.a}</p><p className="mt-1 text-xs text-soft">{x.made === 'local-ai' ? 'From the local AI. It can be wrong: check with your teacher.' : 'From your records.'}</p></div>
      ))}
    </div>
  );
}
