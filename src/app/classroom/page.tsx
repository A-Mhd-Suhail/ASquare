'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Classroom } from '@/components/classroom/Classroom';

function FromAddress() {
  const params = useSearchParams();
  // Read once: the address changes as the lesson is saved, the classroom must not restart.
  const [start] = useState(() => ({ sessionId: params.get('session') ?? undefined, topicId: params.get('topic') ?? undefined, question: params.get('q') ?? undefined }));
  return <Classroom start={start} />;
}

export default function ClassroomPage() {
  return <Suspense fallback={null}><FromAddress /></Suspense>;
}
