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

/** Each student has their own parent PIN. The one PIN a device used to have is accepted until then. */
const pinKey = (student?: string) => (student ? `${KEY}:${student}` : KEY);
const unlockedKey = (student?: string) => (student ? `${UNLOCKED}:${student}` : UNLOCKED);
const saved = (student?: string) => localStorage.getItem(pinKey(student)) ?? localStorage.getItem(KEY);

export const hasPin = (student?: string) => { try { return Boolean(saved(student)); } catch { return false; } };

export async function setPin(pin: string, student?: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  localStorage.setItem(pinKey(student), JSON.stringify({ salt: Array.from(salt), hash: await derive(pin, salt) }));
  markUnlocked(student);
}

export async function checkPin(pin: string, student?: string): Promise<boolean> {
  const found = JSON.parse(saved(student) ?? 'null') as { salt: number[]; hash: string } | null;
  const ok = !found || (await derive(pin, new Uint8Array(found.salt))) === found.hash;
  if (ok) {
    if (student && found && !localStorage.getItem(pinKey(student))) localStorage.setItem(pinKey(student), JSON.stringify(found));
    markUnlocked(student);
  }
  return ok;
}

export const markUnlocked = (student?: string) => sessionStorage.setItem(unlockedKey(student), String(Date.now() + MINUTES * 60_000));
export const isUnlocked = (student?: string) => { try { return Number(sessionStorage.getItem(unlockedKey(student)) ?? 0) > Date.now(); } catch { return false; } };
export const lock = () => { for (const key of Object.keys(sessionStorage)) if (key.startsWith(UNLOCKED)) sessionStorage.removeItem(key); };
export const forgetPin = (student: string) => { localStorage.removeItem(pinKey(student)); localStorage.removeItem(KEY); };
