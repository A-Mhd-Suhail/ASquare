/** The institutions of this site, or nothing when there is nowhere safe to keep them. */
import { campusSecret } from './club-site';
import { databaseDocs, fileDocs, Institutions, type Institution } from './institution';
import { askLocal, localAIUrl } from './local-ai';
import { runtime } from './runtime';

export function institutions(): Institutions | null {
  const { config, documents } = runtime();
  const secret = campusSecret();
  if (!secret || (config.stateStore === 'supabase' && !documents)) return null;
  const store = documents ? databaseDocs<Institution>(documents, 'school') : fileDocs<Institution>(config.dataDir, 'school');
  return new Institutions(store, `${secret}|school`, (system, prompt) => askLocal(system, prompt, 220));
}

export const localAIOn = () => localAIUrl() !== null;
