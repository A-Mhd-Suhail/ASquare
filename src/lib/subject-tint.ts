/** Each subject keeps one colour on every screen, so a child learns it by sight. */
const TINT: Record<string, string> = { maths: 'var(--pen)', evs: 'var(--leaf)', english: '#b4531a', science: '#7a3fb0' };

export const subjectTint = (id: string) => TINT[id] ?? 'var(--pen)';
/** A soft background for an icon disc in that colour. */
export const subjectWash = (id: string) => `color-mix(in srgb, ${subjectTint(id)} 16%, white)`;
