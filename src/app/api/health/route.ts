import { access, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { StorageUnavailable } from '@/lib/server/documents';
import { json, runtime } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

/** Answers whether records can be kept and read. Says nothing about settings. */
export async function GET() {
  try {
    const { config, ledger, documents } = runtime();
    // Records live in the database on a host with no durable disk (Vercel); the usage read below proves it can be reached.
    if (config.stateStore === 'file') {
      await mkdir(/* turbopackIgnore: true */ config.dataDir, { recursive: true });
      await access(/* turbopackIgnore: true */ config.dataDir, constants.W_OK);
    }
    else {
      // The database must be set up and reachable: one small read proves it.
      if (!documents) throw new Error('Server storage is not set up.');
      await documents.read('ledger', 'usage');
    }
    await ledger.limits();
    return json({ status: 'ok' });
  } catch (error) {
    console.error(`Health check failed: ${error instanceof Error ? error.name : 'error'}${error instanceof StorageUnavailable && error.detail ? ` (${error.detail})` : ''}`);
    return json({ status: 'unavailable' }, 503);
  }
}
