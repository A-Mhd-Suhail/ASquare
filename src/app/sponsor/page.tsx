import { Suspense } from 'react';
import { OrgPortal } from '@/components/talent/OrgPortal';

export const metadata = { title: 'Sponsors' };

export default function SponsorPage() {
  return <Suspense fallback={null}><OrgPortal kind="sponsor" /></Suspense>;
}
