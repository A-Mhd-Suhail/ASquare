import { Suspense } from 'react';
import { SkillLookup } from '@/components/campus/SkillLookup';

export const metadata = { title: 'Check a Skill Card' };

export default function SkillPage() {
  return <Suspense fallback={null}><SkillLookup /></Suspense>;
}
