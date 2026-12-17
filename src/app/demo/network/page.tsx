'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Campus } from '@/components/campus/Campus';
import { makeDemoClub, type DemoClub } from '@/components/campus/demo';
import { setClubDemo } from '@/components/campus/shared';
import { SiteHeader } from '@/components/ui/SiteHeader';
import type { ClubView } from '@/lib/club';
import '../../institution/institution.css';

/** Nebula Network as a made-up student. Everything stays in this tab and nothing is sent anywhere. */
export default function NetworkDemo() {
  const [club] = useState<DemoClub>(() => makeDemoClub());
  const [view, setView] = useState<ClubView | null>(null);
  useEffect(() => {
    setClubDemo(club);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the demo network is built in the browser after mounting.
    setView(club.view());
    return () => setClubDemo(null);
  }, [club]);
  return (
    <>
      <SiteHeader plain title="Nebula Network" />
      <main id="main" className="page space-y-4">
        <p className="inst-demo" data-testid="demo-bar"><strong>Demo.</strong> A made-up student, Demo Asha, and her made-up friends. Post, like, comment, connect and chat. Nothing is saved or sent. <Link href="/demo" className="link">Other demos</Link></p>
        {view ? <Campus view={view} name="Demo Asha" reload={() => setView(club.view())} /> : <p role="status">Opening the demo…</p>}
      </main>
    </>
  );
}
