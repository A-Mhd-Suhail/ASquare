import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SchoolError } from '@/lib/server/institution';

const state = vi.hoisted(() => ({ vision: true, denied: '', sent: 0 }));
vi.mock('@/lib/server/institution-site', () => ({
  institutions: () => ({
    who: async () => ({ code: 'INS-AAAAAA', person: { id: 'T-001', role: 'teacher' }, parent: false }),
    mayReadBoard: async () => { if (state.denied) throw new SchoolError(state.denied, 403); },
  }),
}));
vi.mock('@/lib/server/runtime', () => ({
  json: (body: unknown, status = 200) => Response.json(body, { status }),
  withStorage: <T>(handler: T) => handler,
  runtime: () => ({
    config: { vision: state.vision ? { provider: 'groq', model: 'm', apiKey: 'k', baseURL: 'http://reader.test/v1' } : null, callCaps: {}, groq: { setup: { freeTierOnly: true } } },
    ledger: { reserve: async () => ({ ok: true, reservation: {} }), countCall: async () => 'ok', recordProvider: async () => {}, settle: async () => {} },
  }),
}));
vi.mock('@/lib/server/auth', async (real) => ({ ...await real<typeof import('@/lib/server/auth')>(), sameOrigin: () => true, clientKey: () => 'c', cookieValue: () => 't' }));

const { POST } = await import('@/app/api/institution/board/route');
const picture = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
const ask = async (body: object) => {
  const response = await POST(new Request('http://site.test/api/institution/board', { method: 'POST', body: JSON.stringify(body) }));
  return { status: response.status, ...(await response.json() as { text?: string; error?: string }) };
};

beforeEach(() => {
  state.vision = true; state.denied = ''; state.sent = 0;
  vi.stubGlobal('fetch', async () => { state.sent++; return Response.json({ choices: [{ message: { content: '{"lines":[{"text":"Fractions"},{"text":"1/2 = 2/4"}]}' } }], usage: {} }); });
});

describe('Reading the board from the camera', () => {
  it('returns the words for the teacher to check', async () => {
    expect(await ask({ periodId: 'p', noStudents: true, image: picture })).toMatchObject({ status: 200, text: 'Fractions\n1/2 = 2/4' });
  });

  it('sends nothing without the teacher’s word, without permission, or without a reader', async () => {
    expect((await ask({ periodId: 'p', image: picture })).status).toBe(400);
    state.denied = 'The camera is off.';
    expect(await ask({ periodId: 'p', noStudents: true, image: picture })).toMatchObject({ status: 403, error: 'The camera is off.' });
    state.denied = ''; state.vision = false;
    expect((await ask({ periodId: 'p', noStudents: true, image: picture })).status).toBe(503);
    expect(state.sent).toBe(0);
  });
});
