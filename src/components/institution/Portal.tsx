'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Logo } from '@/components/ui/SiteHeader';
import { DEMO_PEOPLE, demoPersonOf } from '@/lib/demo-school';
import { DEMO_ROLES, KINDS, type DemoRole, type InstitutionView } from '@/lib/institution';
import { School, demoCall, resetDemo, send, setDemo } from './api';
import { Calendar } from './Calendar';
import { Chooser, StudyRoomSwitch } from './Chooser';
import { QuizPopup } from './Quiz';
import { AttendanceTab, Doubts, SBook, Media, MyProfile, Notes, Progress } from './Classwork';
import { Home } from './Home';
import { Homework } from './Homework';
import { Door } from './Door';
import { Documents, People, Timetable } from './Leader';
import { Assistant, ClassroomCamera, MonitorSettings, ParentConsent, Reports } from './Monitor';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; view: InstitutionView };

const ICONS = {
  home: 'M3 11.5 12 4l9 7.5M5.5 10v10h13V10M9.5 20v-5h5v5', people: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M16 4.5a3.3 3.3 0 0 1 0 6.3M17.5 14.8c2.1.6 3.5 2.4 3.5 5.2',
  page: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6', calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', chart: 'M4 20h16M7 16v-5M12 16V7M17 16v-8',
  camera: 'M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 16.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z', note: 'M5 4h14v16H5zM9 9h6M9 13h6M9 17h3', tick: 'M5 4h14v16H5zM8.5 12.5 11 15l4.5-5',
  doubt: 'M4 5h16v11H10l-5 4v-4H4zM10 9.3a2 2 0 1 1 2.6 2M12.4 13.4h.1', media: 'M4 5h16v14H4zM4 15l4.5-4 4 3.5L15 12l5 4.5M9 9h.1', star: 'm12 4 2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.6-4.8 2.6 1-5.4-4-3.8 5.4-.7z',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M12 8.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z',
} as const;

const TABS = {
  home: ['Home', Home, 'home'], homework: ['Homework', Homework, 'page'], people: ['Teacher and student IDs', People, 'people'], documents: ['Documents', Documents, 'page'], timetable: ['Build timetable', Timetable, 'calendar'], calendar: ['Calendar and topics', Calendar, 'calendar'],
  reports: ['Classroom reports', Reports, 'chart'], monitor: ['Camera settings', MonitorSettings, 'camera'], notes: ['Notes', Notes, 'note'], attendance: ['Attendance', AttendanceTab, 'tick'],
  doubts: ['Doubt Media', Doubts, 'doubt'], media: ['School Media', Media, 'media'], profile: ['My profile', MyProfile, 'star'], sbook: ['S-Book (marks)', SBook, 'chart'], camera: ['Classroom camera', ClassroomCamera, 'camera'], assistant: ['My assistant', Assistant, 'spark'], progress: ['Child’s progress', Progress, 'chart'], consent: ['Camera permission', ParentConsent, 'camera'],
} as const;
type Tab = keyof typeof TABS;

function tabsFor(view: InstitutionView): Tab[] {
  if (view.me.parent) return ['home', 'progress', 'homework', 'calendar', 'notes', 'attendance', 'sbook', 'doubts', 'media', 'consent'];
  switch (view.me.role) {
    case 'admin': return ['home', 'people', 'media', 'homework', 'documents', 'timetable', 'calendar', 'reports', 'monitor', 'attendance', 'notes', 'sbook'];
    case 'hm': return ['home', 'people', 'media', 'doubts', 'homework', 'profile', 'timetable', 'calendar', 'reports', 'monitor', 'attendance', 'notes', 'camera'];
    case 'teacher': return ['home', 'homework', 'calendar', 'doubts', 'media', 'profile', 'sbook', 'camera', 'reports'];
    default: return ['home', 'homework', 'calendar', 'notes', 'doubts', 'media', 'profile', 'sbook', 'assistant'];
  }
}

function Inside({ view, reload, out }: { view: InstitutionView; reload(): Promise<void>; out?(): void }) {
  const tabs = tabsFor(view);
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const Panel = TABS[tab][1];
  return (
    <School.Provider value={{ view, reload }}>
      {view.me.role === 'student' && !view.me.parent && <QuizPopup />}
      <div className="inst-shell">
        <aside className="inst-side">
          <div role="tablist" aria-label="Sections" className="inst-tabs">
            {tabs.map((id) => (
              <button key={id} type="button" role="tab" id={`itab-${id}`} aria-selected={tab === id} aria-controls="inst-panel" onClick={() => { setTab(id); void reload(); }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[TABS[id][2]]} /></svg>
                {TABS[id][0]}
              </button>
            ))}
          </div>
          {out && <button type="button" className="inst-logout" onClick={async () => { await send({ action: 'logout' }); out(); }}>Log out</button>}
        </aside>
        <div role="tabpanel" id="inst-panel" aria-labelledby={`itab-${tab}`} className="inst-panel">
          {tab !== 'home' && <><h1 className="sr-only">{view.me.name}</h1><h2 className="inst-h2">{TABS[tab][0]}</h2></>}
          <Panel />
        </div>
      </div>
    </School.Provider>
  );
}

/** Looking around the made-up school as one of its people. */
function Demo({ role, who }: { role: DemoRole; who?: string }) {
  const [view, setView] = useState<InstitutionView | null>(null);
  const [failed, setFailed] = useState(false);
  const router = useRouter();
  // Point every button at the demo school, and back again on the way out.
  useEffect(() => { setDemo(role, who); return () => setDemo(null); }, [role, who]);
  const load = useCallback(async () => {
    const done = await demoCall(role, undefined, who);
    if (done) setView(done.view);
    setFailed(!done);
  }, [role, who]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the demo school after mounting.
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <div className="inst-demo" data-testid="demo-bar">
        <p><strong>Demo.</strong> A made-up school. Nothing here is real, and what you change stays in this tab only.</p>
        <nav aria-label="Demo roles">
          {Object.entries(DEMO_ROLES).map(([id, label]) => <Link key={id} href={`/institution?demo=${id}`} aria-current={id === role ? 'page' : undefined}>{label}</Link>)}
          <label className="inst-demo-who">Person<select value={demoPersonOf(role, who).id} onChange={(e) => router.push(`/institution?demo=${role}&who=${e.target.value}`)}>
            {DEMO_PEOPLE.filter((p) => p.role === role).map((p) => <option key={p.id} value={p.id}>{p.name} ({p.user})</option>)}
          </select></label>
          <Link href="/institution" onClick={resetDemo}>Leave demo</Link>
        </nav>
      </div>
      {failed && <p role="alert" className="notice">The demo could not be reached. Refresh the page.</p>}
      {view && view.me.role === (role === 'parent' ? 'student' : role) && view.me.parent === (role === 'parent') ? <Inside key={`${role}-${who ?? ''}`} view={view} reload={load} /> : !failed && <p role="status">Loading…</p>}
    </>
  );
}

export function InstitutionPortal() {
  const params = useSearchParams();
  const asDemo = params.get('demo');
  const demo = asDemo && asDemo in DEMO_ROLES ? asDemo as DemoRole : null;
  const [state, setState] = useState<State>({ kind: 'loading' });
  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/institution');
      if (response.ok) return setState({ kind: 'in', view: await response.json() as InstitutionView });
      if (response.status === 401) return setState({ kind: 'out' });
      setState({ kind: 'off', message: (await response.json().catch(() => null))?.error ?? 'The server cannot be reached.' });
    } catch {
      setState({ kind: 'off', message: 'No internet connection.' });
    }
  }, []);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the portal from the server after mounting.
  useEffect(() => { if (!demo) void load(); }, [load, demo]);
  // A student (not a parent) can move between School and My Study Room with the one login.
  const student = demo ? demo === 'student' : state.kind === 'in' && state.view.me.role === 'student' && !state.view.me.parent;
  const pickedKey = state.kind === 'in' ? `nebula:chose:${state.view.institution.code}:${state.view.me.id}` : 'nebula:chose:demo';
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads this tab's choice after mounting.
  useEffect(() => { try { setPicked(params.get('open') === 'school' ? 'school' : demo ? null : sessionStorage.getItem(pickedKey)); } catch { setPicked(null); } }, [pickedKey, params, demo]);
  const choose = () => { try { if (!demo) sessionStorage.setItem(pickedKey, 'school'); } catch { /* private mode */ } setPicked('school'); };
  const asking = student && picked === null && (demo ? params.get('chooser') === '1' : state.kind === 'in');
  const as = params.get('as');
  const start = params.has('register') ? 'register' as const : as && as in DEMO_ROLES ? as as DemoRole : null;
  return (
    <div className="inst">
      <header className="inst-head">
        <div className="inst-wrap flex items-center justify-between gap-3">
          <Logo light />
          <div className="flex items-center gap-2">
            {student && <StudyRoomSwitch view={state.kind === 'in' ? state.view : null} demo={Boolean(demo)} />}
            <Link href="/" className="inst-home">All portals</Link>
          </div>
        </div>
        {!demo && state.kind !== 'in' && (
          <div className="inst-wrap">
            <h1 className="inst-title">Nebula for Institutions</h1>
            <p className="inst-lead">One place for your {Object.values(KINDS).join(', ').toLowerCase()}: IDs for every teacher and student, a timetable calendar with each day’s topics, class notes, attendance, doubts, the S-Book (Smart Book) and classroom reports.</p>
          </div>
        )}
      </header>
      <main id="main" className="inst-wrap inst-main" data-inside={Boolean(demo) || state.kind === 'in' || undefined}>
        {asking ? <Chooser view={state.kind === 'in' ? state.view : null} demo={Boolean(demo)} onSchool={choose} /> : demo ? <Demo role={demo} who={params.get('who') ?? undefined} /> : (
          <>
            {state.kind === 'loading' && <p role="status">Loading…</p>}
            {state.kind === 'off' && <p role="alert" className="notice">{state.message}</p>}
            {(state.kind === 'out' || state.kind === 'off') && <Door start={start} done={() => void load()} />}
            {state.kind === 'in' && <Inside view={state.view} reload={load} out={() => { try { sessionStorage.removeItem(pickedKey); } catch { /* private mode */ } setPicked(null); setState({ kind: 'out' }); }} />}
          </>
        )}
        <p className="mt-10 text-sm text-soft">A school’s records stay inside the school. A student can choose, with a parent, to show their own School Media posts on the Nebula Network. <Link href="/privacy" className="link">How information is handled</Link></p>
      </main>
    </div>
  );
}
