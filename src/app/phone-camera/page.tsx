import type { Metadata } from 'next';
import { PhoneCameraPage } from '@/components/work/PhoneCameraPage';

export const metadata: Metadata = { title: 'Phone camera', robots: { index: false, follow: false } };

export default function Page() {
  return <PhoneCameraPage />;
}
