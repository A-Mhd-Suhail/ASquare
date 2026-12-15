'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Account } from '@/components/parent/Account';
import { Children } from '@/components/parent/Children';
import { Consent } from '@/components/parent/Consent';
import { FindStudent } from '@/components/parent/FindStudent';
import { Recruiters } from '@/components/parent/Recruiters';
import { StudentDashboard } from '@/components/parent/StudentDashboard';
import { Voice } from '@/components/parent/Voice';
import { ParentGate } from '@/components/ui/ParentGate';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { lock } from '@/lib/client/pin';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';
import type { Profile } from '@/lib/storage/types';

const TABS = [['report', 'Progress'], ['children', 'My child'], ['privacy', 'Permission'], ['recruiters', 'Recruiters']] as const;
type Tab = (typeof TABS)[number][0];
/** The student whose parent is here, when that student is not logged in. */
const CHOSEN = 'avt:v1:parent-student';

/** Sound and account settings are folded away under "My child"; these links still reach them. */
const FOLDED = ['voice', 'account'];
/** These moved to the Admin page. */
const ADMIN_TABS = ['usage', 'setup'];

function Fold({ title, open, children }: { title: string; open: boolean; children: React.ReactNode }) {
  const [shown, setShown] = useState(open);
  return (
    <div className="space-y-4">
      <button type="button" className="btn btn-quiet w-full !justify-between" aria-expanded={shown} onClick={() => setShown(!shown)}><span>{title}</span><span aria-hidden="true">{shown ? '▴' : '▾'}</span></button>
      {shown && children}
    </div>
  );
}

function Area({ child, asked }: { child: Profile; asked: string | null }) {
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(() => (asked && FOLDED.includes(asked) ? 'children' : TABS.find(([id]) => id === asked)?.[0] ?? 'report'));
  const { status, failed, refresh } = useServerStatus();
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl">Parent area</h1><p className="text-soft">{child.nickname}’s parent only. It opens with your PIN.</p></div>
        <button type="button" className="btn btn-quiet" onClick={() => { lock(); try { sessionStorage.removeItem(CHOSEN); } catch { /* private mode */ } router.push('/dashboard'); }}>Lock and leave</button>
      </div>
      <div role="tablist" aria-label="Parent area sections" className="seg parent-tabs w-full border-b border-line pb-4 max-sm:!grid max-sm:grid-cols-2 max-sm:[&>*]:!px-2 max-sm:[&>*]:text-center">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tab-panel" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'report' && <StudentDashboard key={child.id} profile={child} />}
        {tab === 'children' && (
          <div className="space-y-6">
            <Children child={child} onView={() => setTab('report')} onPermissions={() => setTab('privacy')} />
            <Fold title="Sound and voice" open={asked === 'voice'}>
              {status ? <Voice status={status} /> : failed
                ? <div role="alert" className="panel">The server cannot be reached. <button type="button" className="link" onClick={() => void refresh()}>Try again</button></div>
                : <p role="status">Checking the server…</p>}
            </Fold>
            <Fold title="Account and data" open={asked === 'account'}><Account child={child} /></Fold>
          </div>
        )}
        {tab === 'privacy' && (
          <div className="space-y-6">
            {status && status.ai.requested === 'groq' && !status.ai.configured && <p className="notice" data-testid="ai-off">The AI teacher is not set up on this site yet. The person who runs the site can finish it on the <a className="link" href="/admin?tab=setup">Admin page</a>.</p>}
            <Consent child={child} back={params.has('back')} />
          </div>
        )}
        {tab === 'recruiters' && <Recruiters child={child} />}
      </div>
    </div>
  );
}

function Door() {
  const params = useSearchParams();
  const router = useRouter();
  const { ready, profiles, signedIn } = useLearner();
  const asked = params.get('tab');
  const moved = Boolean(asked && ADMIN_TABS.includes(asked));
  useEffect(() => { if (moved) router.replace(`/admin?tab=${asked}`); }, [moved, asked, router]);
  const [found, setFound] = useState<string | null>(null);
  if (!ready || moved) return <p role="status">Loading…</p>;
  let kept: string | null = null;
  try { kept = sessionStorage.getItem(CHOSEN); } catch { /* private mode */ }
  // The logged-in student's parent, and nobody else's.
  const id = signedIn ?? found ?? kept;
  const child = profiles.find((p) => p.id === id);
  if (!child) return <FindStudent onFound={(chosen) => { try { sessionStorage.setItem(CHOSEN, chosen); } catch { /* private mode */ } setFound(chosen); }} />;
  return <ParentGate key={child.id} student={child}><Area child={child} asked={asked} /></ParentGate>;
}

export default function ParentPage() {
  return (
    <>
      <SiteHeader plain title="Parent area" />
      <main id="main" className="page">
        <p className="notice mb-5">Is your child in a school or college that uses Nebula? <a className="link" href="/institution?as=parent">Open the school parent login</a> to see their classes, notes, attendance, marks and the classroom camera permission, or <a className="link" href="/institution?demo=parent">try the demo</a>.</p>
        <Suspense fallback={null}><Door /></Suspense>
      </main>
    </>
  );
}
