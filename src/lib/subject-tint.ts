/** Each subject keeps one colour on every screen, so a child learns it by sight. */
const TINT: Record<string, string> = { maths: '#2457b0', evs: '#1c7442', english: '#b4531a', science: '#7a3fb0', literacy: '#a03a6b' };

export const subjectTint = (id: string) => TINT[id] ?? '#2457b0';
/** A soft background for an icon disc in that colour. */
export const subjectWash = (id: string) => `color-mix(in srgb, ${subjectTint(id)} 13%, white)`;
