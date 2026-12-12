import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Server records kept in one Supabase table (public.server_documents), for hosting without a durable
 * disk or with many server instances at once (Vercel). Reached only with the service role key, which
 * never leaves the server. Each change names the version it read, so two instances changing the same
 * record cannot overwrite each other: the loser reads again and repeats its change.
 */
export interface Row<T> { doc: T; version: number }

export class StorageUnavailable extends Error {
  /** The database's own error code and message (never a key or a record), for the server log only. */
  readonly detail: string;
  constructor(message = 'Server storage is not available.', detail = '') { super(message); this.name = 'StorageUnavailable'; this.detail = detail; }
}

/** A short, safe description of a database error: its code and message only. */
const why = (error: { code?: string; message?: string }) => `${error.code ?? 'no-code'}: ${(error.message ?? '').slice(0, 160)}`;

/** What a grown-up is told when the database is paused, deleted or unreachable. */
export const STORAGE_DOWN = 'The site’s database cannot be reached. A grown-up who runs this site needs to check that the Supabase project is active.';

const ATTEMPTS = 8;

export class SupabaseDocuments {
  private readonly client: SupabaseClient;

  /** The client can be given, so tests need no network. */
  constructor(url: string, serviceKey: string, client?: SupabaseClient) {
    this.client = client ?? createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }

  async read<T>(namespace: string, key: string): Promise<Row<T> | null> {
    const { data, error } = await this.client.from('server_documents').select('doc, version').eq('namespace', namespace).eq('key', key).maybeSingle();
    if (error) throw new StorageUnavailable(undefined, why(error));
    return data ? { doc: data.doc as T, version: Number(data.version) } : null;
  }

  /** Writes only if the record is still at the version that was read (null: it must not exist yet). False when another server got there first. */
  async write<T>(namespace: string, key: string, doc: T, expected: number | null): Promise<boolean> {
    const size = JSON.stringify(doc).length;
    if (expected === null) {
      const { error } = await this.client.from('server_documents').insert({ namespace, key, doc, version: 1, size_bytes: size });
      if (!error) return true;
      if (error.code === '23505') return false;
      throw new StorageUnavailable(undefined, why(error));
    }
    const { data, error } = await this.client.from('server_documents')
      .update({ doc, version: expected + 1, size_bytes: size, updated_at: new Date().toISOString() })
      .eq('namespace', namespace).eq('key', key).eq('version', expected).select('version');
    if (error) throw new StorageUnavailable(undefined, why(error));
    return (data?.length ?? 0) > 0;
  }

  /** Reads, changes and writes one record, repeating when another server changed it in between. */
  async transact<T, R>(namespace: string, key: string, initial: () => T, work: (data: T) => R | Promise<R>, write: boolean): Promise<R> {
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const row = await this.read<T>(namespace, key);
      const data = row?.doc ?? initial();
      const result = await work(data);
      if (!write) return result;
      if (await this.write(namespace, key, data, row ? row.version : null)) return result;
      // Another server changed it first: wait a moment (a little longer each time) and start again.
      await new Promise((resolve) => setTimeout(resolve, 20 * (attempt + 1) + Math.random() * 30));
    }
    throw new StorageUnavailable('Server storage is busy. Try again.');
  }

  async keys(namespace: string, prefix = ''): Promise<string[]> {
    const { data, error } = await this.client.from('server_documents').select('key').eq('namespace', namespace).like('key', `${prefix.replace(/[\\%_]/g, '\\$&')}%`);
    if (error) throw new StorageUnavailable(undefined, why(error));
    return (data ?? []).map((r) => r.key as string);
  }

  async remove(namespace: string, key: string): Promise<void> {
    const { error } = await this.client.from('server_documents').delete().eq('namespace', namespace).eq('key', key);
    if (error) throw new StorageUnavailable(undefined, why(error));
  }

  /** Total stored size of a namespace, in bytes. */
  async totalBytes(namespace: string): Promise<number> {
    const { data, error } = await this.client.from('server_documents').select('size_bytes').eq('namespace', namespace);
    if (error) throw new StorageUnavailable(undefined, why(error));
    return (data ?? []).reduce((sum, r) => sum + Number(r.size_bytes ?? 0), 0);
  }
}
