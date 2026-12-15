import { Suspense } from 'react';
import { OrgPortal } from '@/components/talent/OrgPortal';

export const metadata = { title: 'Talent Hub' };

export default function TalentPage() {
  return <Suspense fallback={null}><OrgPortal kind="recruiter" /></Suspense>;
}
