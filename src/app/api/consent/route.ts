import { z } from 'zod';
import { VENDORS, type Vendor } from '@/lib/providers/policy';
import { ACCESS_COOKIE, clientKey, codeMatches, cookieValue, issueToken, sameOrigin, sessionCookie, supabaseUserId, verifyToken } from '@/lib/server/auth';
import { needsConsent, NOTICE_VERSION, PURPOSES, type ConsentRecord, type Purpose } from '@/lib/server/consent';
import { json, runtime, withStorage } from '@/lib/server/runtime';
import { availableTeachers, TEACHERS, type TeacherId } from '@/lib/server/teacher';
import type { AppConfig } from '@/lib/server/config';

export const dynamic = 'force-dynamic';
const REF = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

const DATA: Record<Purpose, string> = {
  teaching: 'The child’s questions, class, language, approved subjects and the text of the current lesson. Common phone numbers, email addresses and ID numbers are removed first. The nickname is not sent.',
  speech_to_text: 'A recording of the child’s voice for each spoken question, and its language. Details spoken aloud cannot be removed from a recording.',
  text_to_speech: 'The teacher’s words, one sentence at a time, to be turned into speech. They may repeat part of the child’s question.',
  tests: 'To make a test: the class, language, subject and topic names. To mark written answers: the question and what the child typed. The nickname is not sent.',
  materials: 'Text from the pages of an uploaded book or syllabus that the child asks to learn or be tested from. Common phone numbers, email addresses and ID numbers are removed first. The file itself is not sent, except a photo of a page when the AI reader has to read it, which also needs the permission for AI reading.',
  written_work: 'A photo of the paper the child captured, to read the handwriting. Anything else in the picture is sent too, so frame only the paper.',
};
const WHAT: Record<Purpose, string> = { teaching: 'AI teacher', speech_to_text: 'Voice questions', text_to_speech: 'Cloud voice', tests: 'AI tests', materials: 'Uploaded books', written_work: 'AI reading of written work' };

/** What is switched on now and would receive a child's data. */
function services(config: AppConfig, teacher?: TeacherId) {
  const found: { purpose: Purpose; vendors: { id: string; baseURL?: string }[] }[] = [];
  const add = (purpose: Purpose, list: ({ id: string; baseURL?: string } | null)[]) => {
    const vendors = list.filter((v): v is { id: string; baseURL?: string } => v !== null && needsConsent(v.id, v.baseURL));
    if (vendors.length) found.push({ purpose, vendors });
  };
  // A chosen teacher other than the main one receives the teaching, tests and books on its own.
  const main = teacher && teacher !== config.ai.provider
    ? [{ id: teacher as string, baseURL: config.teachers[teacher].baseURL }]
    : [
      config.ai.provider ? { id: config.ai.provider as string, baseURL: config.ai.baseURL } : null,
      config.backup.provider ? { id: config.backup.provider as string, baseURL: config.backup.baseURL } : null,
    ];
  // The providers tried when the one before cannot answer are listed too: a child's words reach one of them only if the parent agrees here.
  const taken = new Set(main.map((m) => m?.id));
  const chain = config.chain.filter((id) => config.teachers[id].provider !== null && id !== config.ai.provider && id !== teacher && !taken.has(id))
    .map((id) => ({ id: id as string, baseURL: config.teachers[id].baseURL }));
  const teachers = [...main, ...chain];
  add('teaching', teachers);
  add('speech_to_text', [config.stt ? { id: config.stt.provider, baseURL: config.stt.baseURL } : null]);
  add('text_to_speech', [config.tts ? { id: config.tts.provider, baseURL: config.tts.baseURL } : null]);
  add('tests', teachers);
  add('materials', teachers);
  add('written_work', [config.vision ? { id: config.vision.provider, baseURL: config.vision.baseURL } : null]);
  return found.map(({ purpose, vendors }) => {
    const known = vendors.map((v) => VENDORS[v.id as Vendor]);
    return {
      purpose, vendor: vendors.map((v) => v.id).join('+'), title: WHAT[purpose], data: [DATA[purpose], ...known.map((v) => v.data).filter(Boolean)].join(' '),
      provider: known.map((v) => v.name).join(' and '), terms: known.map((v) => v.terms).filter(Boolean),
    };
  });
}

const codeRequired = (config: AppConfig) => Boolean(config.accessCode || config.adminPasscode);

/** The notice a parent reads, and what they have agreed to for this child. */
async function handleGET(request: Request) {
  const query = new URL(request.url).searchParams;
  const studentRef = REF.safeParse(query.get('studentRef'));
  if (!studentRef.success) return json({ error: 'The request was incomplete.' }, 400);
  const { config, consents } = runtime();
  const record = await consents.get(studentRef.data);
  const owner = (await supabaseUserId(config, request)) ?? undefined;
  // Which AI teacher is shown: the one asked about, else the one saved for this student, else the main one.
  const available = availableTeachers(config);
  const asked = TEACHERS.find((id) => id === query.get('teacher'));
  const saved = TEACHERS.find((id) => record?.purposes.teaching?.split('+').includes(id));
  const current = [asked, saved, config.ai.provider as TeacherId | null].find((id): id is TeacherId => Boolean(id) && available.includes(id as TeacherId)) ?? available[0];
  const items = services(config, current);
  const granted: Purpose[] = [];
  // Given before, but not for what is sent or who receives it now.
  const stale: Purpose[] = [];
  // The record was read once above: checking each item against it needs no further database reads.
  for (const item of items) {
    if (item.vendor.split('+').every((v) => consents.covers(record, item.purpose, v, owner))) granted.push(item.purpose);
    else if (record?.purposes[item.purpose]) stale.push(item.purpose);
  }
  const unlocked = Boolean(config.accessCode) && verifyToken(config, 'access', cookieValue(request, ACCESS_COOKIE));
  return json({
    version: NOTICE_VERSION, items, granted, stale, grantedAt: record?.grantedAt ?? null,
    // Offered only when there is a real choice.
    teachers: available.length > 1 ? available.map((id) => ({ id, name: VENDORS[id].name })) : [],
    teacher: available.length > 1 ? current ?? null : null,
    // Not asked again on a device the family code has already unlocked.
    codeRequired: codeRequired(config) && !owner && !unlocked,
    canGrant: Boolean(owner) || unlocked || codeRequired(config) || !config.production,
  });
}

const Agreement = z.object({
  studentRef: REF,
  purposes: z.array(z.enum(PURPOSES)).min(1),
  relationship: z.enum(['parent', 'guardian']),
  adult: z.literal(true),
  version: z.literal(NOTICE_VERSION),
  code: z.string().max(200).optional(),
  teacher: z.enum(TEACHERS).optional(),
});

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const parsed = Agreement.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Read the current notice, choose what to allow, and confirm you are the child’s parent or guardian and 18 or older.' }, 400);
  const { config, consents, attempts } = runtime();
  const { studentRef, purposes, relationship, code, teacher } = parsed.data;
  if (teacher && !availableTeachers(runtime().config).includes(teacher)) return json({ error: 'That AI teacher is not set up and approved on this site.' }, 400);

  const owner = (await supabaseUserId(config, request)) ?? undefined;
  let method: ConsentRecord['method'];
  const unlocked = Boolean(config.accessCode) && verifyToken(config, 'access', cookieValue(request, ACCESS_COOKIE));
  // The right family code unlocks the AI on this device too, so a parent need not enter it twice.
  let unlock: Record<string, string> | undefined;
  if (owner) method = 'account';
  else if (unlocked) method = 'access-code';
  else if (codeRequired(config)) {
    const guesser = `consent:${clientKey(config, request)}`;
    if (!attempts.allow(guesser)) return json({ error: 'Too many tries. Wait a few minutes.' }, 429);
    if (!code || !(codeMatches(config, 'access', code) || codeMatches(config, 'admin', code))) return json({ error: 'Enter the family access code to give permission.' }, 403);
    attempts.succeeded(guesser);
    method = 'access-code';
    if (config.accessCode && codeMatches(config, 'access', code)) {
      const ttl = 60 * 60 * 24 * 30;
      const secure = new URL(request.url).protocol === 'https:' || request.headers.get('x-forwarded-proto') === 'https';
      unlock = { 'set-cookie': sessionCookie(ACCESS_COOKIE, issueToken(config, 'access', ttl), ttl, secure) };
    }
  } else if (!config.production) method = 'local-development';
  else return json({ error: 'This site has no way to check who is a parent, so permission cannot be given. Set APP_ACCESS_CODE or cloud sign-in.' }, 403);

  const current = await consents.get(studentRef);
  if (current?.owner && current.owner !== owner) return json({ error: 'Permission for this learner belongs to another account.' }, 403);
  const chosen = services(config, teacher).filter((s) => purposes.includes(s.purpose));
  if (!chosen.length) return json({ error: 'Nothing chosen here is switched on.' }, 400);
  const record = await consents.grant({ studentRef, relationship, method, owner, purposes: Object.fromEntries(chosen.map((s) => [s.purpose, s.vendor])) });
  return json({ ok: true, grantedAt: record.grantedAt }, 200, unlock);
}

/** Withdrawing is as easy as giving: no code is asked for, since it only stops data leaving. */
async function handleDELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const studentRef = REF.safeParse(new URL(request.url).searchParams.get('studentRef'));
  if (!studentRef.success) return json({ error: 'The request was incomplete.' }, 400);
  const { config, consents } = runtime();
  const current = await consents.get(studentRef.data);
  if (current?.owner && current.owner !== (await supabaseUserId(config, request))) return json({ error: 'Permission for this learner belongs to another account.' }, 403);
  await consents.withdraw(studentRef.data);
  return json({ ok: true });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
export const DELETE = withStorage(handleDELETE);
