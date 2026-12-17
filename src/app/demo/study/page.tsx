'use client';

import Link from 'next/link';
import { useState } from 'react';
import Memory from '@/components/games/memory';
import QuickMaths from '@/components/games/quick-maths';
import { LiveDemo } from '@/components/landing/LiveDemo';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { StyleBar } from '@/components/classroom/StyleBar';
import { shapeStep, STYLE_NAMES, type LearningStyle } from '@/lib/teaching/style';
import { StepSchema } from '@/lib/scene/schema';
import { DEMO_ME } from '@/lib/demo-people';
import { levelOf, nebulaScore } from '@/lib/club';
import '../../institution/institution.css';

/**
 * A made-up student's study room. Every screen here is fixed text and numbers or runs in this tab: no account,
 * no saved lessons, no server and no AI, so a child's real learning is never touched.
 */

const SUBJECTS = [['Mathematics', 11, 16, 'Linear equations in one variable'], ['Science', 9, 16, 'Cell structure and functions'], ['English', 14, 16, 'Tenses'], ['Social science', 6, 14, 'The Indian constitution'], ['Tamil', 8, 12, 'Poem: Aathichoodi']] as const;
const LESSONS = [['Mathematics', 'Linear equations in one variable', 'Next'], ['Science', 'Cell structure and functions', 'Half done'], ['English', 'Tenses', 'Done'], ['Social science', 'Our Parliament', 'Done']] as const;

interface Mistake { question: string; yours: string; right: string; why: string }
const TESTS: { title: string; date: string; score: string; weak: string; practise: string; mistakes: Mistake[] }[] = [
  { title: 'Mathematics test', date: '12 Dec', score: '5 of 6', weak: 'Moving a number across the equals sign', practise: 'Practise: solve 3x + 5 = 20 and check by putting x back.', mistakes: [{ question: 'Solve x + 7 = 12', yours: 'x = 19', right: 'x = 5', why: 'You added 7. Move the 7 to the other side and it becomes minus 7, so x = 12 − 7 = 5.' }] },
  { title: 'Science test', date: '8 Dec', score: '8 of 10', weak: 'Parts of a plant cell', practise: 'Practise: label the cell wall, membrane and nucleus on a drawing.', mistakes: [{ question: 'Which part controls the cell?', yours: 'Cell wall', right: 'Nucleus', why: 'The cell wall gives shape and strength. The nucleus controls what the cell does.' }, { question: 'Which part is only in plant cells?', yours: 'Nucleus', right: 'Cell wall', why: 'Animal cells have a nucleus too. Only plant cells have a cell wall.' }] },
  { title: 'English test', date: '1 Dec', score: '9 of 10', weak: 'Past tense of irregular verbs', practise: 'Practise: write the past tense of go, eat and swim.', mistakes: [{ question: 'Yesterday I ___ to school.', yours: 'goed', right: 'went', why: '“Go” is an irregular verb. Its past tense is “went”, not “goed”.' }] },
];

const CERTIFICATES = [['Python basics', '9 of 10', '2 Dec'], ['Web pages', '8 of 10', '20 Nov']] as const;

/** Canned answers: the real room asks the teacher, this demo never does. */
const ANSWERS: [RegExp, string, string][] = [
  [/equation|x\s*=|sign|across/i, 'Why do we change the sign when a number moves across?', 'An equation is a balance. If you take 7 away from one side, you must take 7 away from the other side too. Moving a number across the equals sign is just a short way to write that. So x + 7 = 12 becomes x = 12 − 7 = 5.'],
  [/cell|nucleus|plant/i, 'What does the nucleus do?', 'The nucleus is the control room of a cell. It holds the instructions that tell the cell how to grow, what to make and when to divide.'],
  [/tense|verb|went|goed/i, 'Why is it “went” and not “goed”?', 'Some common verbs are irregular. Their past tense does not end in “ed”. We say go, went; eat, ate; swim, swam.'],
];
const SUGGESTED = ANSWERS.map((a) => a[1]);
const OTHER = 'This is a demo, so Nebula uses a ready-made answer here. In your own study room the teacher answers your exact question, draws it on the board and checks that you understood.';

const TABS = ['Home', 'Lesson', 'Ask a doubt', 'Tests', 'Certificates', 'Games'] as const;
type Tab = (typeof TABS)[number];

const SAMPLE = 'An equation is a balance. If you take 7 away from one side, you must take 7 away from the other side too. That is why the sign changes.';

/** How the same answer reaches the student in each learning style. Made up, no AI, no sound. */
function StylePreview({ style }: { style: LearningStyle }) {
  const step = shapeStep(StepSchema.parse({ say: SAMPLE, actions: [{ do: 'show', id: 'a', visual: { kind: 'equation', expression: 'x + 7 = 12' } }] }), style, 'demo', 'Linear equations', true);
  const lines = step.actions.flatMap((a) => (a.do === 'show' && a.visual.kind === 'note' ? [a.visual.text] : []));
  return (
    <div className="panel-quiet space-y-2" data-testid="style-preview" data-style={style}>
      <p className="text-sm font-bold">{STYLE_NAMES[style].en}: {STYLE_NAMES[style].hint}</p>
      {style === 'animation' && <p>The teacher draws on the board and speaks. Press the lesson below to see it.</p>}
      {style === 'writing' && <ul className="space-y-1" data-testid="preview-written">{lines.map((l) => <li key={l}>{l}</li>)}<li className="text-soft">No pictures and no sound.</li></ul>}
      {style === 'audio' && <p data-testid="preview-audio">🎧 “So here is the thing about equations. Think of a balance: whatever you take from one side, you take from the other. That is the whole reason the sign changes.” <span className="text-soft">(In the real room this is spoken. The demo shows the words only.)</span></p>}
    </div>
  );
}

function Doubt() {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState<{ q: string; a: string }[]>([]);
  const ask = (q: string) => {
    if (!q.trim()) return;
    const found = ANSWERS.find(([pattern, title]) => pattern.test(q) || title === q);
    setAsked((list) => [{ q: q.trim(), a: found ? found[2] : OTHER }, ...list]);
    setQuestion('');
  };
  return (
    <section aria-labelledby="doubt" className="panel space-y-3">
      <h2 id="doubt" className="text-xl font-bold">Ask your teacher</h2>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
        <label htmlFor="demo-doubt" className="sr-only">Your question</label>
        <input id="demo-doubt" className="field flex-1" value={question} maxLength={200} onChange={(e) => setQuestion(e.target.value)} placeholder="Type a question, like “Why does the sign change?”" />
        <button type="submit" className="btn btn-primary" disabled={!question.trim()}>Ask</button>
      </form>
      <p className="flex flex-wrap gap-2">{SUGGESTED.map((q) => <button key={q} type="button" className="chip" onClick={() => ask(q)}>{q}</button>)}</p>
      <ul className="space-y-3" aria-live="polite">
        {asked.map((x, i) => <li key={i} className="panel-quiet"><strong className="block">{x.q}</strong><span className="mt-1 block" data-testid="demo-answer">{x.a}</span></li>)}
      </ul>
    </section>
  );
}

function Tests() {
  const [open, setOpen] = useState(0);
  return (
    <section aria-labelledby="tests" className="panel space-y-2">
      <h2 id="tests" className="text-xl font-bold">Test reports</h2>
      <ul className="divide-y divide-line">
        {TESTS.map((t, i) => (
          <li key={t.title} className="py-3">
            <button type="button" className="flex w-full flex-wrap justify-between gap-2 text-left" aria-expanded={open === i} onClick={() => setOpen(open === i ? -1 : i)}>
              <strong>{t.title}: {t.score} right</strong><span className="text-soft">{t.date}</span>
            </button>
            <span className="block text-soft">Weak spot: {t.weak}. {t.practise}</span>
            {open === i && (
              <ul className="mt-3 space-y-2">
                {t.mistakes.map((m) => (
                  <li key={m.question} className="panel-quiet">
                    <strong className="block">{m.question}</strong>
                    <span className="block">You wrote: {m.yours}. Right answer: {m.right}.</span>
                    <span className="block text-soft">{m.why}</span>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Games() {
  const [game, setGame] = useState<'memory' | 'maths' | null>(null);
  const [result, setResult] = useState('');
  const finish = (r: { won: boolean; score: number }) => { setResult(`${r.won ? 'Well done!' : 'Good try.'} Score ${r.score}. In your own room this adds to your streak.`); setGame(null); };
  return (
    <section aria-labelledby="games" className="panel space-y-3">
      <h2 id="games" className="text-xl font-bold">Games</h2>
      <p className="flex flex-wrap gap-3">
        <button type="button" className="btn btn-quiet" onClick={() => { setResult(''); setGame('memory'); }}>Play Memory Pairs</button>
        <button type="button" className="btn btn-quiet" onClick={() => { setResult(''); setGame('maths'); }}>Play Quick Maths</button>
      </p>
      {result && <p role="status" className="notice !p-3">{result}</p>}
      {game === 'memory' && <Memory level="easy" onFinish={finish} />}
      {game === 'maths' && <QuickMaths level="easy" onFinish={finish} />}
    </section>
  );
}

export default function StudyDemo() {
  const [tab, setTab] = useState<Tab>('Home');
  const [style, setStyle] = useState<LearningStyle>('animation');
  const score = nebulaScore({ streak: DEMO_ME.streak, lessons: DEMO_ME.lessons, certificates: CERTIFICATES.length, projects: 1, cheers: 5 });
  const level = levelOf(score);
  return (
    <>
      <SiteHeader plain title="My Study Room" />
      <main id="main" className="page space-y-6">
        <p className="inst-demo" data-testid="demo-bar"><strong>Demo.</strong> A made-up student. Nothing here is saved or sent, and no AI is used. Your own lessons are not shown or changed. <Link href="/demo" className="link">Other demos</Link></p>
        <h1 className="text-3xl font-bold">Demo Asha’s study room, Class 7</h1>
        <nav aria-label="Study room" className="flex flex-wrap gap-2">
          {TABS.map((t) => <button key={t} type="button" className="chip" aria-current={tab === t ? 'page' : undefined} data-active={tab === t || undefined} onClick={() => setTab(t)}>{t}</button>)}
        </nav>

        {tab === 'Home' && (
          <>
            <div className="inst-stats">
              {[[String(DEMO_ME.streak), 'Day streak'], [String(DEMO_ME.lessons), 'Lessons done'], [String(score), `Nebula Score (${level.name})`], [String(CERTIFICATES.length), 'Certificates']].map(([n, label]) => <div key={label} className="inst-stat"><strong className="tnum">{n}</strong><span>{label}</span></div>)}
            </div>
            <section aria-labelledby="subjects" className="panel space-y-3">
              <h2 id="subjects" className="text-xl font-bold">My subjects</h2>
              <ul className="space-y-3">{SUBJECTS.map(([name, done, all, next]) => (
                <li key={name}><div className="flex flex-wrap justify-between gap-2"><strong>{name}</strong><span className="text-soft tnum">{done} of {all} topics done. Next: {next}</span></div><span className="meter mt-1 block"><span style={{ width: `${(done / all) * 100}%` }} /></span></li>
              ))}</ul>
            </section>
            <section aria-labelledby="lessons" className="panel space-y-2">
              <h2 id="lessons" className="text-xl font-bold">My lessons</h2>
              <ul className="divide-y divide-line">{LESSONS.map(([subject, title, state]) => <li key={title} className="flex flex-wrap justify-between gap-2 py-3"><span><strong>{subject}</strong>: {title}</span><span className="inst-badge">{state}</span></li>)}</ul>
            </section>
          </>
        )}
        {(tab === 'Lesson' || tab === 'Ask a doubt') && <><StyleBar value={style} language="en" onChange={setStyle} /><StylePreview style={style} /></>}
        {tab === 'Lesson' && (
          <section aria-labelledby="watch" className="panel space-y-3">
            <h2 id="watch" className="text-xl font-bold">Watch a lesson</h2>
            <p className="text-soft">A ready-made animated lesson. Press the button, then interrupt it with a doubt, like in a real class.</p>
            <LiveDemo />
          </section>
        )}
        {tab === 'Ask a doubt' && <Doubt />}
        {tab === 'Tests' && <Tests />}
        {tab === 'Certificates' && (
          <section aria-labelledby="certs" className="panel space-y-3">
            <h2 id="certs" className="text-xl font-bold">My certificates</h2>
            <ul className="grid gap-3 sm:grid-cols-2">{CERTIFICATES.map(([title, right, date]) => <li key={title} className="panel-quiet"><strong className="block">{title}</strong><span className="text-soft">Passed with {right} on {date}. Issued by Nebula (demo).</span></li>)}</ul>
          </section>
        )}
        {tab === 'Games' && <Games />}

        <div className="flex flex-wrap gap-3">
          <Link href="/dashboard" className="btn btn-primary">Open my real study room</Link>
          <Link href="/demo" className="btn btn-quiet">Other demos</Link>
        </div>
      </main>
    </>
  );
}
