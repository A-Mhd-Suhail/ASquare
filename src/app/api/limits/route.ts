import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

/** How much of today one student has used. Counts only: the id is the student's own random one. */
async function handleGET(request: Request) {
  const student = new URL(request.url).searchParams.get('student') ?? '';
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(student)) return json({ error: 'Which student?' }, 400);
  return json(await runtime().ledger.studentToday(student));
}

export const GET = withStorage(handleGET);
