import { describe, expect, it } from 'vitest';
import { MemoryStore, PhoneCameraError, PhoneCameras } from '@/lib/server/phone-camera';
import { PAIRING_MS, QUIET_MS } from '@/lib/phone-camera/protocol';

function setup() {
  let now = 1_000_000;
  const cameras = new PhoneCameras(new MemoryStore(), () => now);
  return { cameras, advance: (ms: number) => { now += ms; } };
}
const kind = async (p: Promise<unknown>) => p.then(() => 'ok', (e) => (e instanceof PhoneCameraError ? e.kind : 'other'));

describe('phone camera pairing', () => {
  it('makes long random secrets and shows them only once', async () => {
    const { cameras } = setup();
    const a = await cameras.create(), b = await cameras.create();
    for (const s of [a.hostSecret, a.pairToken, a.id]) expect(s.length).toBeGreaterThanOrEqual(22);
    expect(a.pairToken).not.toBe(b.pairToken);
    expect(a.hostSecret).not.toBe(a.pairToken);
  });

  it('lets the phone join once with the token, and never again', async () => {
    const { cameras } = setup();
    const s = await cameras.create();
    const joined = await cameras.claim(s.id, s.pairToken);
    expect(joined.phoneSecret).toBeTruthy();
    expect(await kind(cameras.claim(s.id, s.pairToken))).toBe('gone');
  });

  it('rejects a wrong token and an expired one', async () => {
    const { cameras, advance } = setup();
    const s = await cameras.create();
    expect(await kind(cameras.claim(s.id, 'x'.repeat(43)))).toBe('gone');
    advance(PAIRING_MS + 1);
    expect(await kind(cameras.claim(s.id, s.pairToken))).toBe('gone');
    expect((await cameras.poll(s.id, s.hostSecret, 0)).state).toBe('expired');
  });

  it('rejects an unknown session', async () => {
    const { cameras } = setup();
    expect(await kind(cameras.claim('a'.repeat(22), 'x'.repeat(43)))).toBe('gone');
    expect((await cameras.poll('a'.repeat(22), 'x'.repeat(43), 0)).state).toBe('expired');
  });

  it('refuses outsiders: wrong secrets cannot read, send or close', async () => {
    const { cameras } = setup();
    const s = await cameras.create();
    await cameras.claim(s.id, s.pairToken);
    const stranger = 'z'.repeat(43);
    expect(await kind(cameras.poll(s.id, stranger, 0))).toBe('unauthorized');
    expect(await kind(cameras.send(s.id, stranger, 'offer', '{}'))).toBe('unauthorized');
    expect(await kind(cameras.close(s.id, stranger))).toBe('unauthorized');
    // The pairing token is not a secret that can read the session either.
    expect(await kind(cameras.poll(s.id, s.pairToken, 0))).toBe('unauthorized');
  });

  it('passes messages in each direction, once each', async () => {
    const { cameras } = setup();
    const s = await cameras.create();
    const { phoneSecret } = await cameras.claim(s.id, s.pairToken);
    await cameras.send(s.id, phoneSecret, 'offer', 'OFFER');
    const first = await cameras.poll(s.id, s.hostSecret, 0);
    expect(first.state).toBe('paired');
    expect(first.signals.map((m) => m.data)).toEqual(['OFFER']);
    expect((await cameras.poll(s.id, s.hostSecret, first.signals[0].n)).signals).toEqual([]);
    await cameras.send(s.id, s.hostSecret, 'answer', 'ANSWER');
    expect((await cameras.poll(s.id, phoneSecret, 0)).signals.map((m) => m.data)).toEqual(['ANSWER']);
    // Messages meant for the Mac never reach the phone.
    expect((await cameras.poll(s.id, phoneSecret, 0)).signals.some((m) => m.data === 'OFFER')).toBe(false);
  });

  it('rejects oversized messages', async () => {
    const { cameras } = setup();
    const s = await cameras.create();
    const { phoneSecret } = await cameras.claim(s.id, s.pairToken);
    expect(await kind(cameras.send(s.id, phoneSecret, 'ice', 'x'.repeat(17_000)))).toBe('bad_request');
  });

  it('tells the other side when one disconnects, and stays closed', async () => {
    const { cameras } = setup();
    const s = await cameras.create();
    const { phoneSecret } = await cameras.claim(s.id, s.pairToken);
    await cameras.close(s.id, phoneSecret);
    const reply = await cameras.poll(s.id, s.hostSecret, 0);
    expect(reply.state).toBe('closed');
    expect(reply.signals.map((m) => m.type)).toEqual(['bye']);
    expect(await kind(cameras.send(s.id, s.hostSecret, 'offer', '{}'))).toBe('gone');
  });

  it('ends a paired session when both sides go quiet', async () => {
    const { cameras, advance } = setup();
    const s = await cameras.create();
    await cameras.claim(s.id, s.pairToken);
    advance(QUIET_MS - 1000);
    expect((await cameras.poll(s.id, s.hostSecret, 0)).state).toBe('paired');
    advance(QUIET_MS + 1000);
    expect((await cameras.poll(s.id, s.hostSecret, 0)).state).toBe('expired');
  });
});
