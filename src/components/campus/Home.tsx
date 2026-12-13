'use client';

import { useState } from 'react';
import { PROJECT_LANGUAGES, PROJECT_LIMITS, TEXT_LIMITS, type ClubView } from '@/lib/club';
import { useLearningData } from '@/lib/client/useLearningData';
import { findTopic } from '@/lib/curriculum';
import { Post } from './Post';
import { Face, type Run } from './shared';

function ProjectForm({ run, close }: { run: Run; close(): void }) {
  const [title, setTitle] = useState('');
  const [about, setAbout] = useState('');
  const [language, setLanguage] = useState<string>(PROJECT_LANGUAGES[0]);
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState('');

  async function readFile(file: File | undefined) {
    if (!file) return;
    if (file.size > PROJECT_LIMITS.code * 2) return setProblem('That file is too big. Paste the most important part instead.');
    const text = await file.text();
    if (text.includes('\u0000')) return setProblem('Choose a code or text file, such as .py, .java, .html or .txt.');
    setProblem('');
    setCode(text.slice(0, PROJECT_LIMITS.code));
  }

  return (
    <form className="campus-card campus-enter space-y-3" onSubmit={(e) => { e.preventDefault(); void run({ action: 'project', title, about, language, code }).then((ok) => { if (ok) close(); }); }}>
      <h2 className="text-lg font-bold">Upload a project</h2>
      <label className="block font-bold">Project name<input className="field mt-1 block w-full" value={title} maxLength={PROJECT_LIMITS.title} onChange={(e) => setTitle(e.target.value)} /></label>
      <label className="block font-bold">Made with<select className="field mt-1 block w-full" value={language} onChange={(e) => setLanguage(e.target.value)}>{PROJECT_LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
      <label className="block font-bold">What does it do?<textarea className="field mt-1 block w-full" rows={3} value={about} maxLength={PROJECT_LIMITS.about} onChange={(e) => setAbout(e.target.value)} /></label>
      <label className="block font-bold">Your code (optional)<textarea className="field mt-1 block w-full font-mono !text-sm" rows={6} value={code} maxLength={PROJECT_LIMITS.code} spellCheck={false} autoCapitalize="none" onChange={(e) => setCode(e.target.value)} /></label>
      <label className="block"><span className="campus-small">Or choose a code file from this device</span>
        <input type="file" className="mt-1 block w-full text-sm" accept=".py,.java,.js,.ts,.c,.cpp,.h,.html,.css,.txt,.md" onChange={(e) => void readFile(e.target.files?.[0])} />
      </label>
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <div className="flex gap-3"><button type="submit" className="campus-btn">Share project</button><button type="button" className="campus-link" onClick={close}>Cancel</button></div>
    </form>
  );
}

/** The feed, with one box at the top for everything a student can share. */
export function Home({ view, run }: { view: ClubView; run: Run }) {
  const { progress } = useLearningData();
  const [text, setText] = useState('');
  const [panel, setPanel] = useState<'project' | 'lesson' | null>(null);
  const [lesson, setLesson] = useState('');
  const lessons = progress.filter((p) => p.completed > 0).flatMap((p) => findTopic(p.key) ?? []).slice(0, 30);
  const chosen = lessons.find((t) => t.id === lesson) ?? lessons[0];

  return (
    <div className="space-y-4">
      {panel === 'project' ? <ProjectForm run={run} close={() => setPanel(null)} /> : (
        <section className="campus-card space-y-3" aria-label="Share something">
          <form className="flex items-start gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void run({ action: 'post', kind: 'thought', text }).then((ok) => { if (ok) setText(''); }); }}>
            <Face avatar={view.me.avatar} />
            <div className="min-w-0 flex-1">
              <label className="sr-only" htmlFor="thought">Share a thought</label>
              <textarea id="thought" className="campus-thought" rows={text ? 4 : 2} placeholder="What did you learn or make today?" value={text} maxLength={TEXT_LIMITS.post} onChange={(e) => setText(e.target.value)} />
              {text.trim() && <div className="mt-2 flex items-center justify-between gap-3"><span className="campus-small tnum">{text.length}/{TEXT_LIMITS.post}</span><button type="submit" className="campus-btn !min-h-11">Post</button></div>}
            </div>
          </form>
          <div className="campus-attach">
            <button type="button" onClick={() => setPanel('project')}><span aria-hidden="true">🛠️</span> Project</button>
            <button type="button" aria-expanded={panel === 'lesson'} onClick={() => setPanel(panel === 'lesson' ? null : 'lesson')}><span aria-hidden="true">📘</span> Lesson done</button>
            <button type="button" disabled={!view.me.earned.streak} onClick={() => void run({ action: 'post', kind: 'streak', text: '' })}><span aria-hidden="true">🔥</span> My streak</button>
          </div>
          {panel === 'lesson' && (chosen ? (
            <div className="flex flex-wrap gap-2">
              <label className="min-w-0 flex-1"><span className="sr-only">Lesson you completed</span>
                <select className="field block w-full" value={chosen.id} onChange={(e) => setLesson(e.target.value)}>{lessons.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}</select>
              </label>
              <button type="button" className="campus-btn" onClick={() => void run({ action: 'post', kind: 'lesson', text: chosen.id }).then((ok) => { if (ok) setPanel(null); })}>Share</button>
            </div>
          ) : <p className="campus-small">Finish a lesson first, then share it here.</p>)}
        </section>
      )}
      <ul className="space-y-4" aria-label="Posts from you and your connections">
        {view.feed.map((item) => <Post key={item.id} item={item} run={run} />)}
      </ul>
      {!view.feed.length && (
        <div className="campus-empty"><p className="text-3xl" aria-hidden="true">👋</p><p className="font-bold">Your feed starts here</p><p className="campus-small">Post something, or open Network and connect with a friend.</p></div>
      )}
    </div>
  );
}
