'use client';

/** The page for verified recruiters (Talent Hub) and for verified sponsors. */

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Logo } from '@/components/ui/SiteHeader';
import { SKILLS } from '@/lib/club';
import { ORG, roleFit, type InterestKind, type OrgKind, type Role, type ScoutView, type Talent } from '@/lib/talent';
import { matchRequirement } from '@/lib/matching';
import { demoScout } from './demo';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; view: ScoutView };

/** Set while showing the demo: buttons then change only what is on screen. */
let demoChange: ((body: Record<string, unknown>) => void) | null = null;

async function send(body: object): Promise<string> {
  if (demoChange) { demoChange(body as Record<string, unknown>); return ''; }
  const response = await fetch('/api/scout', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null);
  if (response?.ok) return '';
  return (await response?.json().catch(() => null))?.error ?? 'That did not work. Check the internet connection.';
}

/** Describe who you need in your own words; students who agreed to be seen are ranked, each with reasons and evidence. */
function Needs({ students, visit }: { students: Talent[]; visit(username: string): void }) {
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const results = asked ? matchRequirement(asked, students) : [];
  return (
    <section className="panel mb-5 space-y-3" aria-labelledby="needs-title" data-testid="needs">
      <h2 id="needs-title" className="text-lg font-bold">Describe who you need</h2>
      <p className="text-sm text-soft">Write it in your own words, for any kind of work. Only students whose parents listed them are compared. The ranking is rule-based and shows its reasons and evidence; always read the student’s record yourself.</p>
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setAsked(text.trim()); }}>
        <label htmlFor="needs-input" className="sr-only">What you need</label>
        <textarea id="needs-input" rows={2} maxLength={400} className="field flex-1" placeholder="For example: someone who can build a simple website and explain it clearly" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Find students</button>
      </form>
      {asked && (results.length ? (
        <ol className="space-y-3" data-testid="needs-results">
          {results.slice(0, 10).map((m, i) => (
            <li key={m.username} className="panel-quiet space-y-1">
              <p className="font-bold">{i + 1}. {m.username} <span className="inst-badge">Match {m.score}</span> <button type="button" className="link ml-2 text-sm" onClick={() => visit(m.username)}>Open profile</button></p>
              <ul className="list-disc pl-5 text-sm">{m.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
              <p className="text-xs text-soft">Evidence: {m.evidence.join(' · ')}</p>
            </li>
          ))}
        </ol>
      ) : <p className="text-soft" role="status">No listed student’s record matches those words. Try other words.</p>)}
    </section>
  );
}

function Door({ kind, done }: { kind: OrgKind; done(): void }) {
  const [join, setJoin] = useState(false);
  const [form, setForm] = useState({ company: '', person: '', email: '', password: '', website: '', registration: '', city: '', about: '' });
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const field = (key: keyof typeof form, label: string, type = 'text', auto = 'off') => (
    <label className="block font-bold">{label}
      <input type={type} className="field mt-1 block w-full" value={form[key]} maxLength={type === 'password' ? 200 : 120} autoComplete={auto} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  return (
    <form className="panel mx-auto w-full max-w-md space-y-3" onSubmit={async (e) => {
      e.preventDefault();
      setBusy(true);
      const failed = await send(join ? { action: 'apply', kind, ...form } : { action: 'login', kind, email: form.email, password: form.password || ' ' });
      setBusy(false);
      setProblem(failed);
      if (!failed) done();
    }}>
      <h2 className="text-2xl font-bold">{join ? 'Apply for access' : kind === 'sponsor' ? 'Investor login' : 'Company login'}</h2>
      {join && field('company', 'Company or organisation', 'text', 'organization')}
      {join && field('person', 'Your name', 'text', 'name')}
      {join && field('website', 'Website', 'text', 'url')}
      {join && field('registration', 'Company registration number (CIN, LLPIN, GSTIN or trust number)')}
      {join && field('city', 'City of your office', 'text', 'address-level2')}
      {join && (
        <label className="block font-bold">{kind === 'sponsor' ? 'Why you want to invest in students' : 'What your organisation does and the roles you hire for'}
          <textarea className="field mt-1 block w-full" rows={3} maxLength={400} value={form.about} onChange={(e) => setForm({ ...form, about: e.target.value })} />
        </label>
      )}
      {field('email', 'Work email', 'email', 'email')}
      {field('password', 'Password', 'password', join ? 'new-password' : 'current-password')}
      {join && <p className="text-sm text-soft">Password: 8 letters or more. To keep out fake {kind === 'sponsor' ? 'offers' : 'jobs'}, the site owner checks your website and registration number before any student can be seen.</p>}
      {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={busy}>{join ? 'Send application' : 'Log in'}</button>
      <p className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm">
        <button type="button" className="link min-h-11" onClick={() => { setJoin(!join); setProblem(''); }}>{join ? 'I already have access' : 'Apply for access'}</button>
        <Link href={`${ORG[kind].path}?demo=1`} className="link">Try the demo</Link>
      </p>
    </form>
  );
}

/** A student’s profile as a visitor sees it: score, work and the posts they chose to show. */
function Visit({ student, back }: { student: Talent; back(): void }) {
  const day = (at: string) => new Date(at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const feed = (title: string, posts: { text: string; at: string }[] | undefined, none: string) => (
    <section className="panel space-y-3" aria-label={title}>
      <h3 className="text-lg font-bold">{title}</h3>
      {posts?.length ? <ul className="space-y-3">{posts.map((p, i) => <li key={i} className="talent-post"><p className="whitespace-pre-wrap break-words">{p.text}</p><p className="mt-1 text-xs text-soft">{day(p.at)}</p></li>)}</ul> : <p className="text-soft">{none}</p>}
    </section>
  );
  return (
    <div className="space-y-4" data-testid="visit">
      <button type="button" className="link min-h-11 font-bold" onClick={back}>Back to all students</button>
      <section className="talent-hero" aria-label={`Profile of ${student.username}`}>
        <span className="talent-face" data-size="big" aria-hidden="true">{student.avatar}</span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-2xl font-bold">{student.username}</h2>
          <p>Learner. {student.level}. {student.lessons} lessons, {student.streak} day streak</p>
          <p className="mt-2 flex flex-wrap gap-1.5">{student.skills.map((s) => <span key={s} className="talent-skill">{s}</span>)}</p>
        </div>
        <p className="text-center"><strong className="block font-display text-4xl tnum">{student.score}</strong><span className="text-sm">Nebula Score</span></p>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="panel space-y-2" aria-label="Certificates">
          <h3 className="text-lg font-bold">Certificates</h3>
          {student.certificates.length ? <ul className="space-y-2">{student.certificates.map((c) => <li key={c.id}><strong>{c.title}</strong>: {c.right} of {c.total}. <span className="text-sm text-soft">Number {c.id}</span></li>)}</ul> : <p className="text-soft">None yet.</p>}
        </section>
        <section className="panel space-y-2" aria-label="Projects">
          <h3 className="text-lg font-bold">Projects</h3>
          {student.projects.length ? <ul className="space-y-3">{student.projects.map((p, i) => <li key={i} className="talent-more !mt-0 !border-0 !p-0"><strong>{p.title}</strong> <span className="text-soft">({p.language})</span><p>{p.about}</p>{p.code && <pre tabIndex={0}>{p.code}</pre>}</li>)}</ul> : <p className="text-soft">None yet.</p>}
        </section>
      </div>
      {feed('Network posts', student.posts, 'This student has not chosen to show posts.')}
      {feed('Institution posts', student.schoolPosts, 'This student has not chosen to show institution posts.')}
    </div>
  );
}

function Card({ student, sent, org, fit, visit }: { visit(): void; student: Talent; sent(): void; org: OrgKind; fit?: { shared: number; ready: boolean } }) {
  const offers = ORG[org].offers as Record<string, string>;
  const [kind, setKind] = useState<InterestKind>(Object.keys(offers)[0] as InterestKind);
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');
  return (
    <li className="talent-card" data-testid="talent">
      <div className="flex items-center gap-3">
        <span className="talent-face" aria-hidden="true">{student.avatar}</span>
        <div className="min-w-0 flex-1"><h3 className="truncate text-lg font-bold">{student.username}</h3><p className="text-sm text-soft">{student.level}</p></div>
        <p className="text-right"><strong className="block font-display text-2xl tnum">{student.score}</strong><span className="text-xs text-soft">Nebula Score</span></p>
      </div>
      {fit && <p className="mt-2 text-sm font-bold" data-testid="fit">{fit.ready ? `Good fit: ${fit.shared} matching skill${fit.shared === 1 ? '' : 's'}` : 'Does not meet this role yet'}</p>}
      {student.skills.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Skills">{student.skills.map((s) => <li key={s} className="talent-skill">{s}</li>)}</ul>}
      <p className="mt-3 text-sm text-soft tnum">{student.certificates.length} certificates, {student.projects.length} projects, {student.lessons} lessons, {student.streak} day streak</p>
      <button type="button" className="btn btn-quiet mt-3 w-full" aria-label={`View profile of ${student.username}`} onClick={visit}>View profile</button>
      {student.certificates.length > 0 && (
        <details className="talent-more"><summary>Certificates</summary>
          <ul>{student.certificates.map((c) => <li key={c.id}><strong>{c.title}</strong>: {c.right} of {c.total}. Number {c.id}</li>)}</ul>
        </details>
      )}
      {student.projects.length > 0 && (
        <details className="talent-more"><summary>Projects</summary>
          <ul>{student.projects.map((p, i) => <li key={i}><strong>{p.title}</strong> ({p.language})<p>{p.about}</p>{p.code && <pre tabIndex={0}>{p.code}</pre>}</li>)}</ul>
        </details>
      )}
      <details className="talent-more"><summary>{student.interested ? 'Interest sent. Send again' : 'Show interest'}</summary>
        <form className="mt-2 space-y-2" onSubmit={async (e) => {
          e.preventDefault();
          const failed = await send({ action: 'interest', username: student.username, kind, message });
          setProblem(failed);
          if (!failed) { setMessage(''); sent(); }
        }}>
          <label className="block font-bold">Offer<select className="field mt-1 block w-full" value={kind} onChange={(e) => setKind(e.target.value as InterestKind)}>{Object.entries(offers).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
          <label className="block font-bold">Message to the parent<textarea className="field mt-1 block w-full" rows={3} maxLength={400} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
          <p className="text-sm text-soft">The student’s parent sees this with your company, name and email. No links or phone numbers.</p>
          {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
          <button type="submit" className="btn btn-primary">Send to the parent</button>
        </form>
      </details>
    </li>
  );
}

function Roles({ roles, changed, kind }: { roles: Role[]; changed(): void; kind: OrgKind }) {
  const support = kind === 'sponsor';
  const [title, setTitle] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [minScore, setMinScore] = useState('0');
  const [problem, setProblem] = useState('');
  return (
    <details className="talent-more panel !mt-0">
      <summary>{support ? 'Support you want to give' : 'Roles you are hiring for'} ({roles.length})</summary>
      <form className="mt-3 space-y-3" onSubmit={async (e) => {
        e.preventDefault();
        const failed = await send({ action: 'role', title, skills, minScore: Number(minScore) || 0 });
        setProblem(failed);
        if (!failed) { setTitle(''); setSkills([]); changed(); }
      }}>
        <label className="block font-bold">{support ? 'What you can support, in your own words' : 'Role'}<input className="field mt-1 block w-full" maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={support ? 'A laptop for a student who builds robots' : 'Python intern'} /></label>
        <fieldset><legend className="font-bold">{support ? 'Skills the student should have (optional)' : 'Skills needed'}</legend>
          <div className="mt-1 flex flex-wrap gap-2">{SKILLS.map((s) => <label key={s} className="talent-skill flex items-center gap-1"><input type="checkbox" checked={skills.includes(s)} onChange={(e) => setSkills(e.target.checked ? [...skills, s] : skills.filter((x) => x !== s))} />{s}</label>)}</div>
        </fieldset>
        <label className="block font-bold">Lowest Nebula Score<input type="number" min={0} className="field mt-1 block w-40" value={minScore} onChange={(e) => setMinScore(e.target.value)} /></label>
        {problem && <p role="alert" className="notice" data-tone="bad">{problem}</p>}
        <button type="submit" className="btn btn-primary">{support ? 'Add support' : 'Add role'}</button>
      </form>
    </details>
  );
}

export function OrgPortal({ kind }: { kind: OrgKind }) {
  const org = ORG[kind];
  const [roleId, setRoleId] = useState('');
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [find, setFind] = useState('');
  const [visiting, setVisiting] = useState('');
  const demo = useSearchParams().has('demo');
  const load = useCallback(async () => {
    if (demo) return;
    try {
      const response = await fetch('/api/scout');
      if (response.ok) return setState({ kind: 'in', view: await response.json() as ScoutView });
      if (response.status === 401) return setState({ kind: 'out' });
      setState({ kind: 'off', message: (await response.json().catch(() => null))?.error ?? 'The server cannot be reached.' });
    } catch {
      setState({ kind: 'off', message: 'No internet connection.' });
    }
  }, [demo]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the recruiter's page from the server after mounting.
  useEffect(() => { void load(); }, [load]);
  const [sample, setSample] = useState(() => demoScout(kind));
  useEffect(() => {
    if (!demo) return;
    demoChange = (body) => setSample((v) => (body.action === 'interest'
      ? { ...v, students: v.students.map((s) => (s.username === body.username ? { ...s, interested: true } : s)) }
      : body.action === 'role' ? { ...v, me: { ...v.me, roles: [...v.me.roles, { id: `demo-${v.me.roles.length}`, title: String(body.title), skills: body.skills as string[], minScore: Number(body.minScore) }] } } : v));
    return () => { demoChange = null; };
  }, [demo]);
  const view = demo ? sample : state.kind === 'in' ? state.view : null;
  const wanted = find.trim().toLowerCase();
  const role = view?.me.roles.find((r) => r.id === roleId);
  const found = view?.students.filter((s) => !wanted || [s.username, ...s.skills, ...s.certificates.map((c) => c.title), ...s.projects.map((p) => p.language)].some((t) => t.toLowerCase().includes(wanted))) ?? [];
  const students = role ? [...found].sort((a, b) => { const x = roleFit(role, a); const y = roleFit(role, b); return Number(y.ready) - Number(x.ready) || y.shared - x.shared || b.score - a.score; }) : found;
  return (
    <div className="talent">
      <header className="talent-head">
        <div className="talent-wrap flex items-center justify-between gap-3">
          <Logo light />
          {demo && <Link href={ORG[kind].path} className="talent-out inline-flex items-center">Leave demo</Link>}
          {view && !demo && <button type="button" className="talent-out" onClick={async () => { await send({ action: 'logout' }); await load(); }}>Log out</button>}
        </div>
        <div className="talent-wrap">
          <h1>{org.title}</h1>
          <p className="talent-network">On the Nebula Network</p>
          <p>{kind === 'sponsor' ? 'Support students through what they have built and passed: certificates, projects and skills. Only verified investors see anything. Parents decide who is listed and who replies.' : 'Meet students through what they have built and passed: certificates, projects and skills. Only verified companies see anything. Parents decide who is listed and who replies.'}</p>
        </div>
      </header>
      <main id="main" className="talent-wrap py-8">
        {!demo && state.kind === 'loading' && <p role="status">Loading…</p>}
        {!demo && state.kind === 'off' && <p role="alert" className="notice">{state.message}</p>}
        {demo && <p className="notice mb-5 !p-4" data-testid="demo-bar"><strong>Demo.</strong> These students and this {kind === 'sponsor' ? 'investor' : 'company'} are made up. Nothing you press is saved or sent. Students whose demo parent did not list them are not shown here, just like the real page.</p>}
        {!demo && (state.kind === 'out' || state.kind === 'off') && <Door kind={kind} done={() => void load()} />}
        {view && view.me.kind !== kind && <p className="notice !p-5">This is a {view.me.kind} account. <Link className="link" href={ORG[view.me.kind].path}>Open {ORG[view.me.kind].title}</Link>.</p>}
        {view && view.me.kind === kind && !view.me.approved && <p className="notice !p-5" data-testid="talent-waiting">Thank you, {view.me.person}. Your application for {view.me.company} is being checked: we look at your website and registration number. Students appear here once it is approved.</p>}
        {view?.me.approved && view.me.kind === kind && view.students.some((s) => s.username === visiting) && <Visit student={view.students.find((s) => s.username === visiting)!} back={() => setVisiting('')} />}
        {view?.me.approved && view.me.kind === kind && !view.students.some((s) => s.username === visiting) && (
          <>
            {(
              <div className="mb-5 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <Roles roles={view.me.roles} changed={() => void load()} kind={kind} />
                {view.me.roles.length > 0 && <label className="block font-bold">{kind === 'sponsor' ? 'Show students for' : 'Rank students for'}<select className="field mt-1 block w-full" value={roleId} onChange={(e) => setRoleId(e.target.value)}><option value="">Highest score first</option>{view.me.roles.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}</select></label>}
              </div>
            )}
            <Needs students={view.students} visit={setVisiting} />
            <label className="block max-w-md font-bold">Search by skill, course or username<input type="search" className="field mt-1 block w-full" value={find} onChange={(e) => setFind(e.target.value)} /></label>
            <h2 className="sr-only">Students</h2>
            {students.length ? <ul className="talent-grid">{students.map((s) => <Card key={s.username} visit={() => setVisiting(s.username)} student={s} org={kind} fit={role ? roleFit(role, s) : undefined} sent={() => void load()} />)}</ul>
              : <p className="mt-6 text-soft">{wanted ? 'Nobody matches that.' : 'No student is listed yet.'}</p>}
          </>
        )}
        <p className="mt-10 text-sm text-soft"><Link href="/privacy" className="link">How information is handled</Link></p>
      </main>
    </div>
  );
}
