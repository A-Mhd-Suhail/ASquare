import { z } from 'zod';
import { USERNAME, USERNAME_RULE } from '@/lib/club';
import { COURSE_IDS } from '@/lib/courses';
import { AttemptLimiter, clientKey, cookieValue, sameOrigin, sessionCookie } from '@/lib/server/auth';
import { ClubError } from '@/lib/server/club';
import { club } from '@/lib/server/club-site';
import { SchoolError } from '@/lib/server/institution';
import { institutions } from '@/lib/server/institution-site';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

const COOKIE = 'avt_club';
const password = z.string().min(1).max(200);
const name = z.string().max(40);
const id = z.string().max(64);
const words = z.string().max(2000);
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('join'), username: z.string(), password, avatar: z.string().max(8), parentOk: z.literal(true), chat: z.boolean().default(true) }),
  z.object({ action: z.literal('login'), username: name, password }),
  z.object({ action: z.literal('logout') }),
  z.object({ action: z.literal('guardian'), username: name, password }),
  z.object({ action: z.literal('list'), username: name, password, listed: z.boolean(), guardian: z.literal(true), who: z.enum(['recruiter', 'sponsor']).default('recruiter') }),
  z.object({ action: z.literal('share'), parent: z.boolean(), posts: z.boolean().optional(), school: z.object({ institution: z.string().max(20), id: z.string().max(12), password: z.string().min(1).max(200) }).nullable().optional() }),
  z.object({ action: z.literal('sync'), streak: z.number(), lessons: z.number() }),
  z.object({ action: z.literal('skills'), skills: z.array(z.string().max(40)).max(30) }),
  z.object({ action: z.literal('seen') }),
  z.object({ action: z.literal('post'), kind: z.enum(['thought', 'lesson', 'streak']), text: words }),
  z.object({ action: z.literal('project'), title: z.string().max(200), about: words, language: z.string().max(40), code: z.string().max(20000) }),
  z.object({ action: z.literal('delete-post'), id }),
  z.object({ action: z.literal('like'), author: name, id }),
  z.object({ action: z.literal('comment'), author: name, id, text: words }),
  z.object({ action: z.literal('delete-comment'), author: name, id, comment: id }),
  z.object({ action: z.literal('report'), author: name, id, comment: id.optional() }),
  z.object({ action: z.literal('connect'), username: name }),
  z.object({ action: z.literal('disconnect'), username: name }),
  z.object({ action: z.literal('block'), username: name }),
  z.object({ action: z.literal('unblock'), username: name }),
  z.object({ action: z.literal('message'), to: name, text: words }),
  z.object({ action: z.literal('report-chat'), username: name }),
  z.object({ action: z.literal('exam'), course: z.enum(COURSE_IDS) }),
  z.object({ action: z.literal('submit'), token: z.string().max(200), answers: z.array(z.number().int().min(-1).max(3)).max(20) }),
  z.object({ action: z.literal('collab'), open: z.boolean(), interests: z.array(z.string().max(40)).max(12), goals: z.string().max(300) }),
  z.object({ action: z.literal('peers') }),
  z.object({ action: z.literal('skillcard') }),
  z.object({ action: z.literal('skill-public'), on: z.boolean() }),
  z.object({ action: z.literal('delete') }),
]);

/** Talking is quick work, so it has a roomier limit than logging in. */
const busyness = new AttemptLimiter(60, 5 * 60_000);
/** A whole class joins from one school connection, so new profiles have room for that. */
const joining = new AttemptLimiter(60, 5 * 60_000);
/** Looking up a Skill Card needs no login, so it is limited by connection. */
const lookups = new AttemptLimiter(30, 5 * 60_000);
const OFF = () => json({ error: 'Nebula Network is not set up on this site yet.', code: 'club_off' }, 503);
const secure = (request: Request) => new URL(request.url).protocol === 'https:';

async function answer(work: () => Promise<Response>) {
  try { return await work(); } catch (error) {
    if (!(error instanceof ClubError)) throw error;
    return json({ error: error.message }, error.status);
  }
}

async function handleGET(request: Request) {
  const site = club();
  if (!site) return OFF();
  return answer(async () => {
    const skill = new URL(request.url).searchParams.get('skill');
    if (skill !== null) {
      if (!lookups.allow(clientKey(runtime().config, request))) return json({ error: 'Slow down a little, then try again in a few minutes.' }, 429);
      return json({ card: await site.lookupSkillCard(skill.slice(0, 20)) }, 200, { 'cache-control': 'no-store' });
    }
    const me = await site.who(cookieValue(request, COOKIE));
    const chat = new URL(request.url).searchParams.get('chat');
    return json(chat ? { messages: await site.chat(me, chat.slice(0, 40)) } : await site.view(me));
  });
}

async function handlePOST(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Cross-site requests are not allowed.' }, 403);
  const site = club();
  if (!site) return OFF();
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return json({ error: 'Fill in every box.' }, 400);
  const body = parsed.data;
  const { config, attempts } = runtime();
  const SLOW = () => json({ error: 'Slow down a little, then try again in a few minutes.' }, 429);
  const limited = (key: string) => (attempts.allow(`club|${key}`) ? null : SLOW());
  const signedIn = (made: { token: string; maxAge: number }) => json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, made.token, made.maxAge, secure(request)) });

  return answer(async () => {
    if (body.action === 'logout') return json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, '', 0, secure(request)) });
    if (body.action === 'join') {
      if (!USERNAME.test(body.username)) return json({ error: `Username: ${USERNAME_RULE}` }, 400);
      if (!joining.allow(clientKey(config, request))) return SLOW();
      return signedIn(await site.join(body.username, body.password, body.avatar, body.chat));
    }
    if (body.action === 'login') {
      const key = `login|${body.username.toLowerCase()}`;
      const stop = limited(key);
      if (stop) return stop;
      const made = await site.logIn(body.username, body.password);
      attempts.succeeded(`club|${key}`);
      return signedIn(made);
    }
    // The parent area, which has no Campus session: the student's password says whose profile it is.
    if (body.action === 'guardian' || body.action === 'list') {
      const key = `login|${body.username.toLowerCase()}`;
      const stop = limited(key);
      if (stop) return stop;
      const view = body.action === 'list' ? await site.list(body.username, body.password, body.listed, body.who) : await site.guardian(body.username, body.password);
      attempts.succeeded(`club|${key}`);
      return json(view);
    }
    const me = await site.who(cookieValue(request, COOKIE));
    // What happens by itself on every visit is not counted with the things a student does.
    if (body.action !== 'sync' && body.action !== 'seen' && !busyness.allow(me.username.toLowerCase())) return SLOW();
    switch (body.action) {
      case 'share': {
        // Hiding things needs nobody's leave; showing them needs a parent.
        if ((body.posts || body.school) && !body.parent) return json({ error: 'A parent or guardian has to agree first.' }, 403);
        const school = body.school === null ? null : undefined;
        if (body.school) {
          const places = institutions();
          if (!places) return json({ error: 'Institutions are not set up on this site.' }, 503);
          const { institution, id, password } = body.school;
          if (!attempts.allow(`inst|${institution.trim().toUpperCase()}|${id.trim().toUpperCase()}`)) return SLOW();
          try {
            await site.share(me, { posts: body.posts, school: await places.shareable(institution, id, password) });
          } catch (error) {
            if (!(error instanceof SchoolError)) throw error;
            return json({ error: error.message }, error.status);
          }
          break;
        }
        await site.share(me, { posts: body.posts, school });
        break;
      }
      case 'sync': await site.sync(me, body.streak, body.lessons); break;
      case 'skills': await site.setSkills(me, body.skills); break;
      case 'seen': await site.seen(me); break;
      case 'post': await site.post(me, body.kind, body.text); break;
      case 'project': await site.shareProject(me, body); break;
      case 'delete-post': await site.deletePost(me, body.id); break;
      case 'like': await site.like(me, body.author, body.id); break;
      case 'comment': await site.comment(me, body.author, body.id, body.text); break;
      case 'delete-comment': await site.deleteComment(me, body.author, body.id, body.comment); break;
      case 'report': await site.report(me, body.author, body.id, body.comment); break;
      case 'connect': await site.connect(me, body.username); break;
      case 'disconnect': await site.disconnect(me, body.username); break;
      case 'block': await site.block(me, body.username); break;
      case 'unblock': await site.unblock(me, body.username); break;
      case 'message': await site.message(me, body.to, body.text); break;
      case 'report-chat': await site.reportChat(me, body.username); break;
      case 'collab': await site.setCollab(me, body); return json(await site.peers(me));
      case 'peers': return json(await site.peers(me));
      case 'skillcard': return json(await site.skillCard(me));
      case 'skill-public': await site.setSkillPublic(me, body.on); return json(await site.skillCard(me));
      case 'exam': return json(site.exam(me, body.course));
      case 'submit': return json(await site.submit(me, body.token, body.answers));
      case 'delete':
        await site.remove(me);
        return json({ ok: true }, 200, { 'set-cookie': sessionCookie(COOKIE, '', 0, secure(request)) });
    }
    return json({ ok: true });
  });
}

export const GET = withStorage(handleGET);
export const POST = withStorage(handlePOST);
