/** A parent's switches for Nebula Network on this device, one set for each student. */
export interface CampusSettings { off: boolean; noChat: boolean }

const key = (student: string) => `avt:v1:campus:${student}`;

export function readCampusSettings(student: string): CampusSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(key(student)) ?? 'null') as Partial<CampusSettings> | null;
    return { off: Boolean(saved?.off), noChat: Boolean(saved?.noChat) };
  } catch {
    return { off: false, noChat: false };
  }
}

export function writeCampusSettings(student: string, settings: CampusSettings) {
  try { localStorage.setItem(key(student), JSON.stringify(settings)); } catch { /* private mode */ }
}
