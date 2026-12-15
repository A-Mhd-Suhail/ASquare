import { Suspense } from 'react';
import { InstitutionPortal } from '@/components/institution/Portal';
import './institution.css';

export const metadata = { title: 'Institutions' };

export default function InstitutionPage() {
  return <Suspense fallback={null}><InstitutionPortal /></Suspense>;
}
