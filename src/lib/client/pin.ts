/**
 * A PIN that keeps children out of the parent area on a shared device. It is a
 * convenience lock, not security: anyone who can open the browser's developer
 * tools can remove it. Server settings are protected separately.
 */
const KEY = 'avt:v1:parent-pin';
const UNLOCKED = 'avt:v1:parent-unlocked';
const MINUTES = 15;

export async function derive(pin: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 120_000 }, material, 256);
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const hasPin = () => { try { return Boolean(localStorage.getItem(KEY)); } catch { return false; } };

export async function setPin(pin: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(KEY, JSON.stringify({ salt: Array.from(salt), hash: await derive(pin, salt) }));
  markUnlocked();
}

export async function checkPin(pin: string): Promise<boolean> {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { salt: number[]; hash: string } | null;
  const ok = !saved || (await derive(pin, new Uint8Array(saved.salt))) === saved.hash;
  if (ok) markUnlocked();
  return ok;
}

export const markUnlocked = () => sessionStorage.setItem(UNLOCKED, String(Date.now() + MINUTES * 60_000));
export const isUnlocked = () => { try { return Number(sessionStorage.getItem(UNLOCKED) ?? 0) > Date.now(); } catch { return false; } };
export const lock = () => sessionStorage.removeItem(UNLOCKED);

/** Forgetting the PIN removes everything stored on this device, so it cannot be used to peek. */
export function resetDevice() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('avt:')) localStorage.removeItem(key);
  sessionStorage.clear();
}
