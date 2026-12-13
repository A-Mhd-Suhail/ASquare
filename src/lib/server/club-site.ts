/** The Campus of this site, or nothing when there is nowhere safe to keep it. */
import { Club, databaseStore, fileStore } from './club';
import { runtime } from './runtime';

/** The private key cookies are signed with. A live site without APP_SECRET still has the database's. */
export function campusSecret(): string {
  const { config } = runtime();
  return config.secret ?? config.supabase?.serviceKey ?? (process.env.NODE_ENV === 'production' ? '' : 'development-only');
}

export function club(): Club | null {
  const { config, documents } = runtime();
  const secret = campusSecret();
  if (!secret || (config.stateStore === 'supabase' && !documents)) return null;
  return new Club(documents ? databaseStore(documents) : fileStore(config.dataDir), secret);
}
