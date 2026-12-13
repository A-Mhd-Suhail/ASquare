'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { Classroom } from '@/components/classroom/Classroom';
import { courseById } from '@/lib/courses';

function FromAddress() {
  const params = useSearchParams();
  // Read once: the address changes as the lesson is saved, the classroom must not restart.
  const [start] = useState(() => {
    const book = params.get('material');
    const page = Number(params.get('page') ?? 1);
    return {
      sessionId: params.get('session') ?? undefined, topicId: params.get('topic') ?? undefined,
      question: params.get('q') ?? (book ? `Teach me page ${page} of my book` : undefined),
      material: book && Number.isInteger(page) && page > 0 ? { id: book, page } : undefined,
      course: courseById(params.get('course'))?.id,
    };
  });
  return <Classroom start={start} />;
}

export default function ClassroomPage() {
  return <Suspense fallback={null}><FromAddress /></Suspense>;
}
