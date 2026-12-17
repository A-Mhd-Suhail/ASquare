/**
 * A made-up Nebula Network, kept in the visitor's browser. It answers the same requests the real server does, so
 * every button works, but nothing is read from or sent to the server, a database or any AI.
 */
import type { ClubView, FeedItem, Friend, Message, Note, PostKind, Project } from '@/lib/club';
import { levelOf, nebulaScore } from '@/lib/club';
import { matchPeers } from '@/lib/matching';
import { DEMO_ME, DEMO_STUDENTS, certificateOf, daysAgo, type DemoStudent } from '@/lib/demo-people';

interface DPost { id: string; by: string; kind: PostKind; text: string; project?: Project; at: string; likes: Set<string>; comments: { id: string; by: string; text: string; at: string }[]; hidden?: boolean }

export interface DemoClub {
  view(): ClubView;
  messages(friend: string): Message[] | null;
  send(body: Record<string, unknown>): { ok: true; data?: unknown } | { ok: false; error: string };
}

const REPLIES = ['Thanks! That made my day.', 'Nice. Tell me more about it.', 'I will try that too.', 'Let us work on a project together.'];

export function makeDemoClub(now = new Date()): DemoClub {
  const me = DEMO_ME;
  const people = new Map<string, DemoStudent>([[me.username, me], ...DEMO_STUDENTS.map((s) => [s.username, s] as const)]);
  let n = 0;
  const id = () => `demo-${++n}`;
  const posts: DPost[] = [];
  for (const s of people.values()) {
    s.posts.forEach(([text, days]) => posts.push({ id: id(), by: s.username, kind: 'thought', text, at: daysAgo(days, now), likes: new Set(), comments: [] }));
    s.projects.forEach((project, i) => posts.push({ id: id(), by: s.username, kind: 'project', text: '', project, at: daysAgo(3 + i * 4, now), likes: new Set(), comments: [] }));
    if (s.streak >= 20) posts.push({ id: id(), by: s.username, kind: 'streak', text: `On a ${s.streak} day streak.`, at: daysAgo(1, now), likes: new Set(), comments: [] });
  }
  // Likes and comments, so the feed looks lived in.
  const crowd = [...people.keys()];
  posts.forEach((p, i) => {
    const likers = crowd.filter((u) => u !== p.by).filter((_, k) => (k + i) % 3 === 0);
    likers.slice(0, 1 + (i % 4)).forEach((u) => p.likes.add(u));
  });
  const comment = (by: string, text: string, match: (p: DPost) => boolean) => { const p = posts.find(match); if (p) p.comments.push({ id: id(), by, text, at: daysAgo(0, now) }); };
  comment('demo_fathima', 'Great idea. Does it work for five subjects too?', (p) => p.by === 'demo_kavin' && p.kind === 'project');
  comment('demo_priya', 'The line-follower is so cool.', (p) => p.by === 'demo_kavin' && p.project?.title === 'Line-follower robot');
  comment('demo_ravi', 'Well done, keep going.', (p) => p.by === 'demo_nila');
  comment('demo_asha', 'Congratulations!', (p) => p.by === 'demo_fathima' && p.text.includes('chess'));
  comment('demo_kavin', 'Welcome to the Network, Asha!', (p) => p.by === 'demo_asha');
  const mine = (p: DPost) => p.by === me.username;
  posts.filter(mine).forEach((p) => ['demo_kavin', 'demo_nila', 'demo_meera'].forEach((u) => p.likes.add(u)));

  const friends = new Set(DEMO_STUDENTS.filter((s) => s.friend).map((s) => s.username));
  const incoming = new Set(['demo_joseph', 'demo_priya']);
  const outgoing = new Set(['demo_vimal']);
  const blocked = new Set<string>();
  let skills = [...me.skills];
  const streak = me.streak;
  const chats = new Map<string, Message[]>([
    ['demo_kavin', [{ id: id(), mine: false, text: 'Hi Asha! Did you try the marks calculator?', at: daysAgo(1, now) }, { id: id(), mine: true, text: 'Yes, it worked on my first try.', at: daysAgo(1, now) }]],
    ['demo_nila', [{ id: id(), mine: false, text: 'Can you check my class page?', at: daysAgo(0, now) }]],
  ]);
  const notes: Note[] = [
    { id: id(), kind: 'request', by: 'demo_joseph', avatar: '🐙', at: daysAgo(0, now), unread: true },
    { id: id(), kind: 'like', by: 'demo_kavin', avatar: '🦊', at: daysAgo(1, now), unread: true },
    { id: id(), kind: 'comment', by: 'demo_kavin', avatar: '🦊', at: daysAgo(2, now), unread: false },
    { id: id(), kind: 'message', by: 'demo_nila', avatar: '🐼', at: daysAgo(0, now), unread: true },
  ];
  const keyOf = (u: string) => u.toLowerCase();
  const find = (u: string) => people.get(keyOf(u));

  const earnedOf = (s: DemoStudent) => {
    const own = posts.filter((p) => p.by === s.username && !p.hidden);
    return { streak: s.username === me.username ? streak : s.streak, lessons: s.lessons, certificates: s.certificates.length, projects: own.filter((p) => p.kind === 'project').length, cheers: own.reduce((sum, p) => sum + p.likes.size, 0) };
  };
  const scoreOf = (s: DemoStudent) => nebulaScore(earnedOf(s));
  const feedItem = (p: DPost): FeedItem => {
    const author = find(p.by)!;
    return {
      id: p.id, by: p.by, avatar: author.avatar, at: p.at, kind: p.kind, text: p.text, project: p.project, likes: p.likes.size, liked: p.likes.has(me.username), mine: mine(p),
      comments: p.comments.map((c) => ({ id: c.id, by: c.by, avatar: find(c.by)?.avatar ?? '🙂', text: c.text, at: c.at, mine: c.by === me.username })),
    };
  };
  const friendOf = (s: DemoStudent): Friend => ({ username: s.username, avatar: s.avatar, score: scoreOf(s), skills: s.skills, certificates: s.certificates.map((c) => c.title), streak: s.streak });
  // Nebula Global: made-up students, a few open to collaborating (never the ones a demo parent hid).
  let collab = { open: false, interests: ['robots', 'chess'], goals: 'build a robot for the science fair' };
  const peersData = () => {
    const open = new Set(['demo_joseph', 'demo_priya', 'demo_vimal', 'demo_sana', 'demo_hari']);
    const others = DEMO_STUDENTS.filter((s) => open.has(s.username)).map((s) => ({ username: s.username, skills: s.skills, interests: s.skills.map((k) => k.toLowerCase()), goals: s.about, projects: s.projects.map((p) => p.title), open: true }));
    const found = collab.open ? matchPeers({ username: me.username, skills, interests: collab.interests, goals: collab.goals, projects: [], open: true }, others, [...blocked], [...friends]).map((c) => ({ ...c, avatar: find(c.username)!.avatar, level: levelOf(scoreOf(find(c.username)!)).name })) : [];
    return { me: collab, found };
  };
  // A made-up Skill Card. Its ID is not real and cannot be looked up.
  let skillPublic = false;
  const skillData = () => ({
    public: skillPublic, listed: true,
    card: {
      id: 'SB-DEMO-0000', level: levelOf(scoreOf(me)).name, score: scoreOf(me), skills, streak, lessons: me.lessons,
      certificates: certificates().map((c) => ({ id: c.id, title: c.title, right: c.right, total: c.total, at: c.at })),
      projects: posts.filter((p) => p.by === me.username && p.kind === 'project' && p.project).map((p) => ({ title: p.project!.title, language: p.project!.language })),
      basis: 'DEMO: made-up numbers. A real Skill Card has a real Skill Bank ID that anyone can check.',
    },
  });
  const certificates = () => me.certificates.map((_, i) => certificateOf(me, i, now));

  const view = (): ClubView => ({
    me: {
      username: me.username, avatar: me.avatar, skills, score: scoreOf(me), earned: earnedOf(me), certificates: certificates(), canChat: true, listed: false,
      sharing: { listed: false, sponsorable: false, posts: false, school: null },
    },
    friends: [...friends].map((u) => friendOf(find(u)!)).sort((a, b) => b.score - a.score),
    requests: [...incoming].map((u) => ({ username: u, avatar: find(u)!.avatar })),
    sent: [...outgoing], blocked: [...blocked],
    feed: posts.filter((p) => !p.hidden && (mine(p) || friends.has(p.by))).sort((a, b) => b.at.localeCompare(a.at)).map(feedItem),
    notes: notes.slice(0, 40),
  });

  type Reply = ReturnType<DemoClub['send']>;
  const bad = (error: string): Reply => ({ ok: false, error });
  const GOOD: Reply = { ok: true };
  const text = (b: Record<string, unknown>, key = 'text') => String(b[key] ?? '').replace(/\s+/g, ' ').trim();
  const unsafe = (t: string) => (/\d{10}|@|https?:\/\/|www\./i.test(t) ? 'Remove phone numbers, email addresses and web links.' : '');

  const send: DemoClub['send'] = (b) => {
    const action = String(b.action);
    switch (action) {
      case 'seen': notes.forEach((x) => { x.unread = false; }); return GOOD;
      case 'sync': return GOOD;
      case 'skills': skills = (b.skills as string[]).slice(0, 8); return GOOD;
      case 'post': {
        if (b.kind === 'streak') { posts.unshift({ id: id(), by: me.username, kind: 'streak', text: `On a ${streak} day streak.`, at: now.toISOString(), likes: new Set(), comments: [] }); return GOOD; }
        if (b.kind === 'lesson') { posts.unshift({ id: id(), by: me.username, kind: 'lesson', text: 'Completed a lesson.', at: now.toISOString(), likes: new Set(), comments: [] }); return GOOD; }
        const t = text(b);
        if (!t) return bad('Write something first.');
        if (t.length > 500) return bad('Keep it under 500 letters.');
        if (unsafe(t)) return bad(unsafe(t));
        posts.unshift({ id: id(), by: me.username, kind: 'thought', text: t, at: now.toISOString(), likes: new Set(), comments: [] });
        return GOOD;
      }
      case 'project': {
        const title = text(b, 'title'); const about = text(b, 'about');
        if (title.length < 3 || about.length < 10) return bad('Give your project a name and say in a sentence what it does.');
        if (unsafe(`${title} ${about}`)) return bad(unsafe(`${title} ${about}`));
        posts.unshift({ id: id(), by: me.username, kind: 'project', text: '', project: { title, about, language: String(b.language), code: String(b.code ?? '') }, at: now.toISOString(), likes: new Set(), comments: [] });
        return GOOD;
      }
      case 'delete-post': { const i = posts.findIndex((p) => p.id === b.id && mine(p)); if (i >= 0) posts.splice(i, 1); return GOOD; }
      case 'like': {
        const p = posts.find((x) => x.id === b.id);
        if (!p) return bad('That post is gone.');
        if (p.likes.has(me.username)) p.likes.delete(me.username); else p.likes.add(me.username);
        return GOOD;
      }
      case 'comment': {
        const p = posts.find((x) => x.id === b.id);
        const t = text(b);
        if (!p) return bad('That post is gone.');
        if (!t) return bad('Write something first.');
        if (unsafe(t)) return bad(unsafe(t));
        p.comments.push({ id: id(), by: me.username, text: t, at: now.toISOString() });
        return GOOD;
      }
      case 'delete-comment': { const p = posts.find((x) => x.id === b.id); if (p) p.comments = p.comments.filter((c) => c.id !== b.comment); return GOOD; }
      case 'report': { const p = posts.find((x) => x.id === b.id); if (p && !b.comment) p.hidden = true; return GOOD; }
      case 'connect': {
        const u = keyOf(String(b.username));
        const them = find(u);
        if (u === me.username) return bad('That is you.');
        if (!them) return bad('No member has that username. Check the spelling.');
        if (friends.has(u)) return bad('You are already connected.');
        if (incoming.has(u)) { incoming.delete(u); friends.add(u); } else outgoing.add(u);
        return GOOD;
      }
      case 'disconnect': { const u = keyOf(String(b.username)); friends.delete(u); incoming.delete(u); outgoing.delete(u); return GOOD; }
      case 'block': { const u = keyOf(String(b.username)); friends.delete(u); incoming.delete(u); outgoing.delete(u); blocked.add(u); return GOOD; }
      case 'unblock': blocked.delete(keyOf(String(b.username))); return GOOD;
      case 'message': {
        const to = keyOf(String(b.to));
        const t = text(b);
        if (!friends.has(to)) return bad('Connect with them first.');
        if (!t) return bad('Write something first.');
        if (unsafe(t)) return bad(unsafe(t));
        const chat = chats.get(to) ?? [];
        chat.push({ id: id(), mine: true, text: t, at: now.toISOString() }, { id: id(), mine: false, text: REPLIES[chat.length % REPLIES.length], at: now.toISOString() });
        chats.set(to, chat);
        return GOOD;
      }
      case 'report-chat': return GOOD;
      case 'share': return GOOD;
      case 'collab': collab = { open: Boolean(b.open), interests: (b.interests as string[]).slice(0, 8), goals: String(b.goals ?? '').slice(0, 200) }; return { ok: true, data: peersData() };
      case 'peers': return { ok: true, data: peersData() };
      case 'skill-public': skillPublic = Boolean(b.on); return { ok: true, data: skillData() };
      case 'skillcard': return { ok: true, data: skillData() };
      case 'exam': case 'submit': return bad('Course exams are not part of the demo. A real account can take them.');
      case 'delete': return bad('Nothing can be deleted in the demo.');
      default: return GOOD;
    }
  };
  return { view, send, messages: (friend) => (friends.has(keyOf(friend)) ? [...(chats.get(keyOf(friend)) ?? [])] : null) };
}
