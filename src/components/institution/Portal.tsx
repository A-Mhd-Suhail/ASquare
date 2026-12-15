'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Logo } from '@/components/ui/SiteHeader';
import { DEMO_ROLES, KINDS, ROLES, type DemoRole, type InstitutionView } from '@/lib/institution';
import { School, demoCall, resetDemo, send, setDemo } from './api';
import { Calendar } from './Calendar';
import { AttendanceTab, Doubts, GBook, Media, MyProfile, Notes, Progress, Today } from './Classwork';
import { Door } from './Door';
import { Documents, Overview, People, Timetable } from './Leader';
import { Assistant, ClassroomCamera, MonitorSettings, ParentConsent, Reports } from './Monitor';

type State = { kind: 'loading' } | { kind: 'out' } | { kind: 'off'; message: string } | { kind: 'in'; view: InstitutionView };

const TABS = {
  overview: ['Counts and classes', Overview], people: ['Teacher and student IDs', People], documents: ['Documents', Documents], timetable: ['Build timetable', Timetable], calendar: ['Calendar and topics', Calendar],
  reports: ['Classroom reports', Reports], monitor: ['Camera settings', MonitorSettings], today: ['Today’s classes', Today], notes: ['Notes', Notes], attendance: ['Attendance', AttendanceTab],
  doubts: ['Doubt Media', Doubts], media: ['School Media', Media], profile: ['My profile', MyProfile], gbook: ['G-Book (marks)', GBook], camera: ['Classroom camera', ClassroomCamera], assistant: ['My assistant', Assistant], progress: ['Child’s progress', Progress], consent: ['Camera permission', ParentConsent],
} as const;
type Tab = keyof typeof TABS;

function tabsFor(view: InstitutionView): Tab[] {
  if (view.me.parent) return ['progress', 'today', 'calendar', 'notes', 'attendance', 'gbook', 'doubts', 'media', 'consent'];
  switch (view.me.role) {
    case 'admin': return ['overview', 'people', 'media', 'documents', 'timetable', 'calendar', 'reports', 'monitor', 'attendance', 'notes', 'gbook'];
    case 'hm': return ['overview', 'people', 'media', 'doubts', 'timetable', 'calendar', 'reports', 'monitor', 'attendance', 'notes', 'gbook', 'camera'];
    case 'teacher': return ['today', 'calendar', 'notes', 'doubts', 'media', 'profile', 'attendance', 'gbook', 'camera', 'reports'];
    default: return ['today', 'calendar', 'notes', 'doubts', 'media', 'profile', 'attendance', 'gbook', 'assistant'];
  }
}

function Inside({ view, reload, out }: { view: InstitutionView; reload(): Promise<void>; out?(): void }) {
  const tabs = tabsFor(view);
  const [tab, setTab] = useState<Tab>(tabs[0]);
  const Panel = TABS[tab][1];
  return (
    <School.Provider value={{ view, reload }}>
      <div className="inst-me">
        <div>
          <p className="text-sm text-soft">{view.institution.name}, {view.institution.city}. ID {view.institution.code}</p>
          <h1 className="text-3xl font-bold">{view.me.parent ? `${view.me.name}’s parent` : view.me.name}</h1>
          <p className="inst-role">{view.me.parent ? `Parent of ${view.me.name}, ${view.me.className}` : `${ROLES[view.me.role]}${view.me.className ? `, ${view.me.className}` : ''}`} <span className="tnum text-soft">({view.me.id})</span></p>
        </div>
        {out && <button type="button" className="btn btn-quiet" onClick={async () => { await send({ action: 'logout' }); out(); }}>Log out</button>}
      </div>
      <div role="tablist" aria-label="Sections" className="inst-tabs">
        {tabs.map((id) => <button key={id} type="button" role="tab" id={`itab-${id}`} aria-selected={tab === id} aria-controls="inst-panel" onClick={() => { setTab(id); void reload(); }}>{TABS[id][0]}</button>)}
      </div>
      <div role="tabpanel" id="inst-panel" aria-labelledby={`itab-${tab}`} className="pt-5"><h2 className="sr-only">{TABS[tab][0]}</h2><Panel /></div>
    </School.Provider>
  );
}

/** Looking around the made-up school as one of its people. */
function Demo({ role }: { role: DemoRole }) {
  const [view, setView] = useState<InstitutionView | null>(null);
  const [failed, setFailed] = useState(false);
  // Point every button at the demo school, and back again on the way out.
  useEffect(() => { setDemo(role); return () => setDemo(null); }, [role]);
  const load = useCallback(async () => {
    const done = await demoCall(role);
    if (done) setView(done.view);
    setFailed(!done);
  }, [role]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the demo school after mounting.
  useEffect(() => { void load(); }, [load]);
  return (
    <>
      <div className="inst-demo" data-testid="demo-bar">
        <p><strong>Demo.</strong> A made-up school. Nothing here is real, and what you change stays in this tab only.</p>
        <nav aria-label="Demo roles">
          {Object.entries(DEMO_ROLES).map(([id, label]) => <Link key={id} href={`/institution?demo=${id}`} aria-current={id === role ? 'page' : undefined}>{label}</Link>)}
          <Link href="/institution" onClick={resetDemo}>Leave demo</Link>
        </nav>
      </div>
      {failed && <p role="alert" className="notice">The demo could not be reached. Refresh the page.</p>}
      {view && view.me.role === (role === 'parent' ? 'student' : role) && view.me.parent === (role === 'parent') ? <Inside key={role} view={view} reload={load} /> : !failed && <p role="status">Loading…</p>}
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
  const as = params.get('as');
  const start = params.has('register') ? 'register' as const : as && as in DEMO_ROLES ? as as DemoRole : null;
  return (
    <div className="inst">
      <header className="inst-head">
        <div className="inst-wrap flex items-center justify-between gap-3">
          <Logo light />
          <Link href="/" className="inst-home">All portals</Link>
        </div>
        {!demo && state.kind !== 'in' && (
          <div className="inst-wrap">
            <h1 className="inst-title">Nebula for Institutions</h1>
            <p className="inst-lead">One place for your {Object.values(KINDS).join(', ').toLowerCase()}: IDs for every teacher and student, a timetable calendar with each day’s topics, class notes, attendance, doubts, the G-Book and classroom reports.</p>
          </div>
        )}
      </header>
      <main id="main" className="inst-wrap py-8">
        {demo ? <Demo role={demo} /> : (
          <>
            {state.kind === 'loading' && <p role="status">Loading…</p>}
            {state.kind === 'off' && <p role="alert" className="notice">{state.message}</p>}
            {(state.kind === 'out' || state.kind === 'off') && <Door start={start} done={() => void load()} />}
            {state.kind === 'in' && <Inside view={state.view} reload={load} out={() => setState({ kind: 'out' })} />}
          </>
        )}
        <p className="mt-10 text-sm text-soft">Institution accounts are separate from Nebula Campus: nothing here is shared with the student network. <Link href="/privacy" className="link">How information is handled</Link></p>
      </main>
    </div>
  );
}
