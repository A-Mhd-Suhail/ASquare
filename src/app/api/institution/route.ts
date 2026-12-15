import { z } from 'zod';
import { AttemptLimiter, clientKey, cookieValue, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { SchoolError } from '@/lib/server/institution';
import { institutions, localAIOn } from '@/lib/server/institution-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { DOCUMENTS, KINDS, type InstitutionKind } from '@/lib/institution';

export const dynamic = 'force-dynamic';

const COOKIE = 'avt_inst';
const short = z.string().max(120);
const id = z.string().max(64);
const date = z.string().max(10);
const words = z.string().max(5000);
const Body = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('register'), name: short, kind: z.enum(Object.keys(KINDS) as [InstitutionKind, ...InstitutionKind[]]), city: short, board: short, registration: short,
    contactName: short, email: short, phone: z.string().max(30), documents: z.array(z.enum(DOCUMENTS)).max(DOCUMENTS.length), password: z.string().min(1).max(200), agree: z.literal(true),
  }),
  z.object({ action: z.literal('login'), institution: z.string().max(20), id: z.string().max(12), password: z.string().min(1).max(200), parent: z.boolean().default(false) }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('password'), old: z.string().max(200), next: z.string().max(200) }),
  z.object({ action: z.literal('add-person'), role: z.enum(['hm', 'teacher', 'student']), name: short, className: z.string().max(20).optional(), subjects: z.array(z.string().max(60)).max(8).optional() }),
  z.object({ action: z.literal('reset-password'), id }),
  z.object({ action: z.literal('remove-person'), id }),
  z.object({ action: z.literal('term'), termStart: date }),
  z.object({ action: z.literal('syllabus'), className: z.string().max(20), subject: short, topics: z.array(z.string().max(200)).max(200) }),
  z.object({ action: z.literal('add-period'), day: z.number().int(), start: z.string().max(5), end: z.string().max(5), className: z.string().max(20), subject: short, teacherId: id }),
  z.object({ action: z.literal('remove-period'), id }),
  z.object({ action: z.literal('plan'), date, periodId: id, topic: z.string().max(200) }),
  z.object({ action: z.literal('note'), date, className: z.string().max(20), subject: short, title: z.string().max(200), text: words }),
  z.object({ action: z.literal('attendance'), date, className: z.string().max(20), absent: z.array(id).max(500) }),
  z.object({ action: z.literal('doubt'), to: id, text: z.string().max(1000) }),
  z.object({ action: z.literal('answer'), id, text: words }),
  z.object({ action: z.literal('mark'), studentId: id, subject: short, title: short, score: z.number(), outOf: z.number(), remark: z.string().max(400), date }),
  z.object({ action: z.literal('monitor'), enabled: z.boolean(), agree: z.boolean().default(false) }),
  z.object({ action: z.literal('parent-consent'), granted: z.boolean(), agree: z.boolean().default(false) }),
  z.object({ action: z.literal('class-report'), date, periodId: id, minutes: z.number(), presentMinutes: z.number(), boardText: words, notice: z.literal(true) }),
  z.object({ action: z.literal('assistant'), question: z.string().max(600), today: date }),
]);

const registering = new AttemptLimiter(6, 60 * 60_000);
const busy = new AttemptLimiter(120, 60_000);
const OFF = () => json({ error: 'The institution portal is not set up on this site yet.' }, 503);
const SLOW = () => json({ error: 'Too many tries. Wait a few minutes.' }, 429);
const secure = (request: Request) => new URL(request.url).protocol === 'https:';

async function answer(work: () => Promise<Response>) {
  try { return await work(); } catch (error) {
    if (!(error instanceof SchoolError)) throw error;
    return json({ error: error.message }, error.status);
  }
}

async function handleGET(request: Request) {
  const site = institutions();
  if (!site) return OFF();
  return answer(async () => json(await site.view(await site.who(cookieValue(request, COOKIE)), localAIOn())));
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = institutions();
  if (!site) return OFF();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const body = parsed.data;
  const { config, attempts } = runtime();
  const signedIn = (made: { token: string; maxAge: number }) => json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, made.token, made.maxAge, secure(request)) });
  return answer(async () => {
    if (body.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, '', 0, secure(request)) });
    if (body.action === 'register') {
      if (!registering.allow(clientKey(config, request))) return SLOW();
      return json(await site.register(body));
    }
    if (body.action === 'login') {
      const key = `inst|${body.institution.trim().toUpperCase()}|${body.id.trim().toUpperCase()}`;
      if (!attempts.allow(key)) return SLOW();
      const made = await site.logIn(body.institution, body.id, body.password, body.parent);
      attempts.succeeded(key);
      return signedIn(made);
    }
    const me = await site.who(cookieValue(request, COOKIE));
    if (!busy.allow(`${me.code}|${me.person.id}`)) return SLOW();
    switch (body.action) {
      case 'password': await site.changePassword(me, body.old, body.next); break;
      case 'add-person': return json(await site.addPerson(me, body));
      case 'reset-password': return json(await site.resetPassword(me, body.id));
      case 'remove-person': await site.removePerson(me, body.id); break;
      case 'term': await site.setTerm(me, body.termStart); break;
      case 'syllabus': await site.setSyllabus(me, body); break;
      case 'add-period': await site.addPeriod(me, body); break;
      case 'remove-period': await site.removePeriod(me, body.id); break;
      case 'plan': await site.planTopic(me, body.date, body.periodId, body.topic); break;
      case 'note': await site.addNote(me, body); break;
      case 'attendance': await site.markAttendance(me, body); break;
      case 'doubt': await site.askDoubt(me, body.to, body.text); break;
      case 'answer': await site.answerDoubt(me, body.id, body.text); break;
      case 'mark': await site.addMark(me, body); break;
      case 'monitor':
        if (body.enabled && !body.agree) return json({ error: 'Read the notice and tick that you agree first.' }, 400);
        await site.setMonitor(me, body.enabled); break;
      case 'parent-consent':
        if (body.granted && !body.agree) return json({ error: 'Read the notice and tick that you agree first.' }, 400);
        await site.setParentConsent(me, body.granted); break;
      case 'class-report': return json(await site.classReport(me, body));
      case 'assistant': return json(await site.assistant(me, body.question, body.today));
    }
    return json({ ok: true });
  });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
