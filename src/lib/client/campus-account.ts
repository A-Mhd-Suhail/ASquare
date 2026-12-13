/**
 * One username for everything: the same name and password a student uses for lessons open their Campus.
 * Campus is on the server, so every call here may fail (no internet, or a site without it) and the
 * lessons still open.
 */
import { USERNAME } from '../club';

async function ask(body: object): Promise<number> {
  try {
    const response = await fetch('/api/club', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
    return response.status;
  } catch { return 0; }
}

/** Ends the last student's Campus session, so a shared computer never shows someone else's. */
export const campusSignOut = async () => { await ask({ action: 'logout' }); };

export async function campusSignIn(username: string, password: string): Promise<boolean> {
  return USERNAME.test(username) && (await ask({ action: 'login', username, password })) === 200;
}

/** Makes the Campus profile, or opens it if this student already has one. "taken": the name is someone else's. */
export async function campusOpen(username: string, password: string, avatar: string, chat = true): Promise<'in' | 'taken' | 'unavailable'> {
  const made = await ask({ action: 'join', username, password, avatar, chat, parentOk: true });
  if (made === 200) return 'in';
  if (made !== 409) return 'unavailable';
  const opened = await ask({ action: 'login', username, password });
  return opened === 200 ? 'in' : opened === 401 ? 'taken' : 'unavailable';
}
