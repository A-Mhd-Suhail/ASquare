'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Account } from '@/components/parent/Account';
import { Children } from '@/components/parent/Children';
import { Consent } from '@/components/parent/Consent';
import { GroqSteps } from '@/components/parent/GroqSteps';
import { Recruiters } from '@/components/parent/Recruiters';
import { Setup } from '@/components/parent/Setup';
import { StudentReport } from '@/components/parent/StudentReport';
import { Usage } from '@/components/parent/Usage';
import { Voice } from '@/components/parent/Voice';
import { ParentGate } from '@/components/ui/ParentGate';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { lock } from '@/lib/client/pin';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';

const TABS = [['children', 'Children'], ['report', 'View student'], ['recruiters', 'Recruiters'], ['privacy', 'Permission and privacy'], ['usage', 'Usage and limits'], ['setup', 'Setup and status'], ['voice', 'Sound and voice'], ['account', 'Account and data']] as const;
type Tab = (typeof TABS)[number][0];

function Area() {
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(() => (TABS.find(([id]) => id === params.get('tab'))?.[0] ?? 'children'));
  const { ready } = useLearner();
  const [student, setStudent] = useState<string | null>(() => params.get('student'));
  const { status, failed, refresh } = useServerStatus();
  if (!ready) return <p role="status">Loading…</p>;
  const server = (render: () => React.ReactNode) => (status ? render() : failed
    ? <div role="alert" className="panel">The server cannot be reached. <button type="button" className="link" onClick={() => void refresh()}>Try again</button></div>
    : <p role="status">Checking the server…</p>);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl">Parent area</h1><p className="text-soft">Your portal. Children cannot open it without your PIN.</p></div>
        <button type="button" className="btn btn-quiet" onClick={() => { lock(); router.push('/dashboard'); }}>Lock and leave</button>
      </div>
      {/* Every section stays in view: they wrap onto more rows rather than scrolling out of sight. */}
      <div role="tablist" aria-label="Parent area sections" className="seg parent-tabs w-full border-b border-line pb-4 max-sm:!grid max-sm:grid-cols-2 max-sm:[&>*]:!px-2 max-sm:[&>*]:text-center max-sm:[&>*]:text-sm max-sm:[&>*]:leading-tight max-sm:[&>*:last-child:nth-child(odd)]:col-span-2">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tab-panel" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'children' && <Children onView={(id) => { setStudent(id); setTab('report'); }} onPermissions={(id) => { setStudent(id); setTab('privacy'); }} />}
        {tab === 'report' && <StudentReport chosen={student} onChoose={setStudent} />}
        {tab === 'recruiters' && <Recruiters />}
        {tab === 'privacy' && (
          <div className="space-y-6">
            {status && status.ai.requested === 'groq' && !status.ai.configured && <GroqSteps status={status} refresh={refresh} />}
            <Consent chosen={student} onChoose={setStudent} back={params.has('back')} />
          </div>
        )}
        {tab === 'usage' && server(() => <Usage status={status!} refreshStatus={refresh} />)}
        {tab === 'setup' && server(() => <Setup status={status!} refresh={refresh} />)}
        {tab === 'voice' && server(() => <Voice status={status!} />)}
        {tab === 'account' && <Account />}
      </div>
    </div>
  );
}

export default function ParentPage() {
  return (
    <>
      <SiteHeader plain title="Parent area" />
      <main id="main" className="page"><ParentGate><Suspense fallback={null}><Area /></Suspense></ParentGate></main>
    </>
  );
}
