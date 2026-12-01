import { access, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import { json, runtime } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

/** Answers whether records can be kept and read. Says nothing about settings. */
export async function GET() {
  try {
    const { config, ledger } = runtime();
    await mkdir(/* turbopackIgnore: true */ config.dataDir, { recursive: true });
    await access(/* turbopackIgnore: true */ config.dataDir, constants.W_OK);
    await ledger.limits();
    return json({ status: 'ok' });
  } catch (error) {
    console.error(`Health check failed: ${error instanceof Error ? error.name : 'error'}`);
    return json({ status: 'unavailable' }, 503);
  }
}
