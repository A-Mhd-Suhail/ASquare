import { describe, expect, it } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseDocuments } from '@/lib/server/documents';
import { SupabaseLedgerStorage, UsageLedger, type LedgerData } from '@/lib/server/ledger';
import { ConsentStore } from '@/lib/server/consent';
import { SupabaseMaterialStore } from '@/lib/server/materials';

/** A table in memory that behaves like public.server_documents, including the version check and duplicate keys. */
function fakeClient(delayMs = 0) {
  const rows = new Map<string, { namespace: string; key: string; doc: unknown; version: number; size_bytes: number }>();
  const id = (n: string, k: string) => `${n}\u0000${k}`;
  const wait = () => new Promise((r) => setTimeout(r, delayMs));
  const select = (columns: string) => {
    const match: Record<string, unknown> = {};
    let pattern: string | undefined;
    const run = async () => {
      await wait();
      const found = [...rows.values()].filter((r) => Object.entries(match).every(([k, v]) => (r as Record<string, unknown>)[k] === v) && (!pattern || r.key.startsWith(pattern.replace(/\\(.)/g, '$1').slice(0, -1))));
      return found.map((r) => Object.fromEntries(columns.split(',').map((c) => [c.trim(), structuredClone((r as Record<string, unknown>)[c.trim()])])));
    };
    const chain: Record<string, unknown> = {
      eq(c: string, v: unknown) { match[c] = v; return chain; },
      like(_c: string, p: string) { pattern = p; return chain; },
      async maybeSingle() { return { data: (await run())[0] ?? null, error: null }; },
      then(resolve: (v: unknown) => void) { return run().then((data) => resolve({ data, error: null })); },
    };
    return chain;
  };
  const client = {
    from() {
      return {
        select,
        async insert(row: { namespace: string; key: string; doc: unknown; version: number; size_bytes: number }) {
          await wait();
          if (rows.has(id(row.namespace, row.key))) return { error: { code: '23505' } };
          rows.set(id(row.namespace, row.key), structuredClone(row));
          return { error: null };
        },
        update(patch: { doc: unknown; version: number; size_bytes: number }) {
          const match: Record<string, unknown> = {};
          const chain: Record<string, unknown> = {
            eq(c: string, v: unknown) { match[c] = v; return chain; },
            async select() {
              await wait();
              const row = rows.get(id(match.namespace as string, match.key as string));
              // The version is compared and changed in one step, as the database does.
              if (!row || row.version !== match.version) return { data: [], error: null };
              Object.assign(row, structuredClone(patch));
              return { data: [{ version: row.version }], error: null };
            },
          };
          return chain;
        },
        delete() {
          const match: Record<string, unknown> = {};
          const chain: Record<string, unknown> = {
            eq(c: string, v: unknown) { match[c] = v; return chain; },
            then(resolve: (v: unknown) => void) { rows.delete(id(match.namespace as string, match.key as string)); return resolve({ error: null }); },
          };
          return chain;
        },
      };
    },
  } as unknown as SupabaseClient;
  return { client, rows };
}

const documents = (delay = 0) => { const f = fakeClient(delay); return { docs: new SupabaseDocuments('http://x', 'k', f.client), ...f }; };

describe('server documents in the database', () => {
  it('creates a record, then changes it by version', async () => {
    const { docs } = documents();
    expect(await docs.read('ns', 'a')).toBeNull();
    expect(await docs.write('ns', 'a', { n: 1 }, null)).toBe(true);
    expect(await docs.write('ns', 'a', { n: 9 }, null)).toBe(false);
    expect(await docs.write('ns', 'a', { n: 2 }, 1)).toBe(true);
    expect(await docs.write('ns', 'a', { n: 3 }, 1)).toBe(false);
    expect(await docs.read('ns', 'a')).toEqual({ doc: { n: 2 }, version: 2 });
  });

  it('loses no count when many servers change the same record at once', async () => {
    const { docs } = documents(2);
    await Promise.all(Array.from({ length: 12 }, () => docs.transact<{ n: number }, void>('ns', 'counter', () => ({ n: 0 }), (d) => { d.n++; }, true)));
    expect((await docs.read<{ n: number }>('ns', 'counter'))?.doc.n).toBe(12);
  });

  it('keeps usage limits across two separate servers sharing one database', async () => {
    const { docs } = documents(1);
    const limits = { dailyRequests: 5, perStudentDaily: 60, perSessionRequests: 40, perMinute: 12, dailyUsd: 100, monthlyUsd: 100, dailySttMinutes: 60, dailyTtsChars: 200000 };
    const pricing = { inputPerMTok: 0, outputPerMTok: 0, sttPerMinute: 0, ttsPerMChar: 0, known: true };
    const a = new UsageLedger(new SupabaseLedgerStorage(docs), limits, pricing);
    const b = new UsageLedger(new SupabaseLedgerStorage(docs), limits, pricing);
    const input = (n: number) => ({ kind: 'ai' as const, studentRef: `student-${n}-abcdefgh`, sessionRef: `session-${n}-abcdefgh`, clientKey: `c${n}` });
    const verdicts = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? a : b).reserve(input(i))));
    expect(verdicts.filter((v) => v.ok).length).toBe(5);
    expect(verdicts.filter((v) => !v.ok).length).toBe(3);
    const saved = (await docs.read<LedgerData>('ledger', 'usage'))!.doc;
    expect(Object.values(saved.days)[0]!.aiRequests).toBe(5);
  });

  it('shares a parent’s agreement between servers and does not let another parent use it', async () => {
    const { docs } = documents();
    const one = new ConsentStore('unused', 365, undefined, docs);
    const two = new ConsentStore('unused', 365, undefined, docs);
    await one.grant({ studentRef: 'student-abcdefgh', purposes: { teaching: 'groq' }, relationship: 'parent', method: 'account', owner: 'parent-1' });
    expect(await two.allows('student-abcdefgh', 'teaching', 'groq', 'parent-1')).toBe(true);
    expect(await two.allows('student-abcdefgh', 'teaching', 'groq', 'parent-2')).toBe(false);
    await two.withdraw('student-abcdefgh');
    expect(await one.allows('student-abcdefgh', 'teaching', 'groq', 'parent-1')).toBe(false);
  });

  it('stores a book for one student and one owner only, and counts its size', async () => {
    const { docs } = documents();
    const store = new SupabaseMaterialStore(docs);
    const book = { id: 'book-12345678', title: 'Maths', fileName: 'm.pdf', kind: 'pdf' as const, at: '2026-12-01T00:00:00Z', totalPages: 1, pages: [{ n: 1, text: 'one two', method: 'text' as const }], owner: 'parent-1' };
    await store.add('student-abcdefgh', book);
    expect((await store.list('student-abcdefgh', 'parent-1')).map((m) => m.id)).toEqual(['book-12345678']);
    expect(await store.list('student-abcdefgh', 'parent-2')).toEqual([]);
    expect(await store.get('student-abcdefgh', 'book-12345678', 'parent-2')).toBeNull();
    expect(await store.totalBytes()).toBeGreaterThan(50);
    expect(await store.remove('student-abcdefgh', 'book-12345678', 'parent-1')).toBe(true);
    expect(await store.list('student-abcdefgh', 'parent-1')).toEqual([]);
  });
});
