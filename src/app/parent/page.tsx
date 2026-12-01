'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Account } from '@/components/parent/Account';
import { Children } from '@/components/parent/Children';
import { Consent } from '@/components/parent/Consent';
import { GroqSteps } from '@/components/parent/GroqSteps';
import { Setup } from '@/components/parent/Setup';
import { Usage } from '@/components/parent/Usage';
import { Voice } from '@/components/parent/Voice';
import { ParentGate } from '@/components/ui/ParentGate';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { lock } from '@/lib/client/pin';
import { useLearner } from '@/lib/client/learner';
import { useServerStatus } from '@/lib/client/status';

const TABS = [['children', 'Children'], ['privacy', 'Permission and privacy'], ['usage', 'Usage and limits'], ['setup', 'Setup and status'], ['voice', 'Sound and voice'], ['account', 'Account and data']] as const;
type Tab = (typeof TABS)[number][0];

function Area() {
  const params = useSearchParams();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(() => (TABS.find(([id]) => id === params.get('tab'))?.[0] ?? 'children'));
  const { ready } = useLearner();
  const { status, failed, refresh } = useServerStatus();
  if (!ready) return <p role="status">Loading…</p>;
  const server = (render: () => React.ReactNode) => (status ? render() : failed
    ? <div role="alert" className="panel">The server cannot be reached. <button type="button" className="link" onClick={() => void refresh()}>Try again</button></div>
    : <p role="status">Checking the server…</p>);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">Parent area</h1>
        <button type="button" className="btn btn-quiet" onClick={() => { lock(); router.push('/dashboard'); }}>Lock and leave</button>
      </div>
      <div role="tablist" aria-label="Parent area sections" className="flex gap-1 overflow-x-auto border-b border-line pb-2">
        {TABS.map(([id, label]) => <button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={tab === id} aria-controls="tab-panel" className="whitespace-nowrap rounded-lg px-4 py-2 font-bold aria-selected:bg-marigold-soft" onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div role="tabpanel" id="tab-panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'children' && <Children />}
        {tab === 'privacy' && (
          <div className="space-y-6">
            {status && status.ai.requested === 'groq' && !status.ai.configured && <GroqSteps status={status} refresh={refresh} />}
            <Consent />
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
      <SiteHeader />
      <main id="main" className="page"><ParentGate><Suspense fallback={null}><Area /></Suspense></ParentGate></main>
    </>
  );
}
