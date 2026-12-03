import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PAIRING_MS, QUIET_MS, SESSION_MS, type PollReply, type Role, type Signal, type SignalType } from '../phone-camera/protocol';
import type { SupabaseDocuments } from './documents';

/**
 * Pairing and signaling for the phone camera. The server only passes small connection messages between
 * the two browsers; it never sees video. Secrets are random, never stored (only their hashes), and the
 * pairing token works once.
 */
export interface Session {
  id: string;
  /** Hashes of the secrets. */
  pair: string;
  host: string;
  phone: string | null;
  createdAt: number;
  /** When an unused QR code stops working. */
  pairBy: number;
  endsAt: number;
  closed: boolean;
  /** Messages waiting for each side, numbered so a side asks only for newer ones. */
  queue: Record<Role, Signal[]>;
  counter: number;
  seen: Record<Role, number>;
}

export interface Store {
  /** Reads, lets `work` change the record, and saves it when `work` says so. A missing record gives `undefined` to `work`. */
  run<R>(id: string, work: (s: Session | undefined) => { result: R; save?: Session | null }): Promise<R>;
  sweep(now: number): Promise<void>;
}

const NAMESPACE = 'phone-camera';
export const MAX_SIGNAL = 16_000;
const MAX_QUEUE = 120;
/** Written back at most this often by a side that is only listening, so a busy connection costs few writes. */
const SEEN_EVERY = 8_000;
/** A closed session is kept this long so the other side learns it ended. */
const KEEP_CLOSED = 60_000;

const sha = (value: string) => createHash('sha256').update(value).digest('hex');
const same = (hash: string | null, secret: string) => Boolean(hash) && timingSafeEqual(Buffer.from(hash as string, 'hex'), Buffer.from(sha(secret), 'hex'));
export const newSecret = () => randomBytes(32).toString('base64url');
export const newId = () => randomBytes(16).toString('base64url');

/** Kept in this process. Fine for one server; many server instances use the database store. */
export class MemoryStore implements Store {
  private readonly sessions = new Map<string, Session>();
  private chain: Promise<unknown> = Promise.resolve();
  run<R>(id: string, work: (s: Session | undefined) => { result: R; save?: Session | null }): Promise<R> {
    const next = this.chain.then(() => {
      const out = work(structuredClone(this.sessions.get(id)));
      if (out.save === null) this.sessions.delete(id);
      else if (out.save) this.sessions.set(id, out.save);
      return out.result;
    });
    this.chain = next.catch(() => undefined);
    return next;
  }
  async sweep(now: number) {
    for (const [id, s] of this.sessions) if (gone(s, now)) this.sessions.delete(id);
  }
  get size() { return this.sessions.size; }
}

export class DatabaseStore implements Store {
  constructor(private readonly documents: SupabaseDocuments) {}
  async run<R>(id: string, work: (s: Session | undefined) => { result: R; save?: Session | null }): Promise<R> {
    for (let attempt = 0; attempt < 8; attempt++) {
      const row = await this.documents.read<Session>(NAMESPACE, id);
      const out = work(row?.doc);
      if (out.save === undefined) return out.result;
      if (out.save === null) { if (row) await this.documents.remove(NAMESPACE, id); return out.result; }
      if (await this.documents.write(NAMESPACE, id, out.save, row ? row.version : null)) return out.result;
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1) + Math.random() * 30));
    }
    throw new Error('Phone camera storage is busy.');
  }
  async sweep(now: number) {
    for (const key of await this.documents.keys(NAMESPACE)) {
      const row = await this.documents.read<Session>(NAMESPACE, key);
      if (row && gone(row.doc, now)) await this.documents.remove(NAMESPACE, key);
    }
  }
}

/** Over for good: ended long ago, expired unused, or past its limit. */
function gone(s: Session, now: number): boolean {
  if (s.closed) return now > s.createdAt + KEEP_CLOSED && now > Math.max(s.seen.host, s.seen.phone) + KEEP_CLOSED;
  if (!s.phone && now > s.pairBy + KEEP_CLOSED) return true;
  return now > s.endsAt + KEEP_CLOSED;
}

export type Failure = 'bad_request' | 'unauthorized' | 'gone' | 'busy';
export class PhoneCameraError extends Error {
  constructor(readonly kind: Failure) { super(kind); }
}

function fail(kind: Failure): never { throw new PhoneCameraError(kind); }

function stateOf(s: Session, now: number): PollReply['state'] {
  if (s.closed) return 'closed';
  if (now > s.endsAt) return 'expired';
  if (!s.phone) return now > s.pairBy ? 'expired' : 'waiting';
  // Once paired, a session that has gone quiet on both sides is over.
  return now > Math.max(s.seen.host, s.seen.phone) + QUIET_MS ? 'expired' : 'paired';
}

let lastSweep = 0;

export class PhoneCameras {
  constructor(private readonly store: Store, private readonly clock: () => number = Date.now) {}

  /** The Mac asks for a new session. Returns secrets that exist nowhere else. */
  async create(): Promise<{ id: string; hostSecret: string; pairToken: string; expiresAt: number }> {
    const now = this.clock();
    if (now - lastSweep > 30_000) { lastSweep = now; void this.store.sweep(now).catch(() => undefined); }
    const id = newId(), hostSecret = newSecret(), pairToken = newSecret();
    const session: Session = {
      id, pair: sha(pairToken), host: sha(hostSecret), phone: null, createdAt: now, pairBy: now + PAIRING_MS, endsAt: now + SESSION_MS,
      closed: false, queue: { host: [], phone: [] }, counter: 0, seen: { host: now, phone: 0 },
    };
    await this.store.run(id, () => ({ result: null, save: session }));
    return { id, hostSecret, pairToken, expiresAt: session.pairBy };
  }

  /** The phone uses its one-time pairing token. It works once, and only before it expires. */
  async claim(id: string, pairToken: string): Promise<{ phoneSecret: string }> {
    const now = this.clock();
    const phoneSecret = newSecret();
    return this.store.run(id, (s) => {
      if (!s || s.closed || s.phone || now > s.pairBy || !same(s.pair, pairToken)) fail('gone');
      s.phone = sha(phoneSecret);
      s.seen.phone = now;
      // The token is spent: an empty hash can never match.
      s.pair = '';
      return { result: { phoneSecret }, save: s };
    });
  }

  private who(s: Session, secret: string): Role {
    if (same(s.host, secret)) return 'host';
    if (same(s.phone, secret)) return 'phone';
    return fail('unauthorized');
  }

  /** Leaves a message for the other side. */
  async send(id: string, secret: string, type: SignalType, data: string): Promise<void> {
    if (data.length > MAX_SIGNAL) fail('bad_request');
    const now = this.clock();
    await this.store.run(id, (s) => {
      if (!s) return fail('gone');
      const me = this.who(s, secret);
      const state = stateOf(s, now);
      const allowed = state === 'paired' || (state === 'waiting' && me === 'host') || (type === 'bye' && !s.closed);
      if (!allowed) return fail('gone');
      const other: Role = me === 'host' ? 'phone' : 'host';
      s.counter++;
      s.queue[other].push({ n: s.counter, type, data });
      if (s.queue[other].length > MAX_QUEUE) s.queue[other].splice(0, s.queue[other].length - MAX_QUEUE);
      s.seen[me] = now;
      if (type === 'bye') { s.closed = true; }
      return { result: undefined, save: s };
    });
  }

  /** Returns what is new for this side. `after` is the last message number it has handled. */
  async poll(id: string, secret: string, after: number): Promise<PollReply> {
    const now = this.clock();
    return this.store.run(id, (s) => {
      if (!s) return { result: { state: 'expired' as const, peerHere: false, signals: [] } };
      const me = this.who(s, secret);
      const other: Role = me === 'host' ? 'phone' : 'host';
      const state = stateOf(s, now);
      const signals = s.queue[me].filter((m) => m.n > after);
      const handled = s.queue[me].length !== signals.length;
      const refresh = now - s.seen[me] > SEEN_EVERY;
      const reply: PollReply = { state, peerHere: s.seen[other] > 0 && now - s.seen[other] < QUIET_MS, signals };
      if (!handled && !refresh) return { result: reply };
      s.queue[me] = signals;
      s.seen[me] = now;
      return { result: reply, save: s };
    });
  }

  async close(id: string, secret: string): Promise<void> {
    const now = this.clock();
    await this.store.run(id, (s) => {
      if (!s) return { result: undefined };
      const me = this.who(s, secret);
      const other: Role = me === 'host' ? 'phone' : 'host';
      s.closed = true;
      s.counter++;
      s.queue[other] = [{ n: s.counter, type: 'bye', data: '' }];
      s.seen[me] = now;
      return { result: undefined, save: s };
    });
  }
}
