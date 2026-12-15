/** Where the home page's language menu keeps its choice, for the first setup of a student. */
export const PICKED_LANGUAGE = 'avt:v1:picked-language';
export function pickedLanguage(): string | undefined {
  try { return localStorage.getItem(PICKED_LANGUAGE) ?? undefined; } catch { return undefined; }
}
