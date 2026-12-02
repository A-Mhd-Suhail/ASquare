export type TeacherMood = 'speaking' | 'listening' | 'thinking' | 'waiting' | 'paused';

const MOOD_TEXT: Record<TeacherMood, string> = {
  speaking: 'Nebula is speaking', listening: 'Nebula is listening', thinking: 'Nebula is getting ready', waiting: 'Nebula is waiting for you', paused: 'Lesson paused',
};

/** Nebula, the teacher's face. Its movement shows what the teacher is doing. */
export function Teacher({ mood }: { mood: TeacherMood }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1" data-teacher={mood} data-testid="teacher">
      <svg viewBox="0 0 80 80" className="h-16 w-16 sm:h-20 sm:w-20" aria-hidden="true">
        <circle className="tara-ring" cx="40" cy="40" r="29" fill="none" stroke="#ffb000" strokeWidth="3" opacity="0" />
        <circle cx="40" cy="40" r="30" fill="#c98a5b" />
        <path d="M12 38 C10 4 70 4 68 38 C60 24 52 20 40 22 C30 24 20 26 12 38 Z" fill="#241c2c" />
        <circle cx="62" cy="16" r="9" fill="#241c2c" />
        <circle cx="40" cy="27" r="2.2" fill="#d6453d" />
        <g fill="#14213d"><ellipse className="tara-eye" cx="30" cy="39" rx="3.4" ry="4" /><ellipse className="tara-eye" cx="50" cy="39" rx="3.4" ry="4" /></g>
        {mood === 'speaking'
          ? <ellipse className="tara-mouth" cx="40" cy="53" rx="7" ry="4.5" fill="#6d1f24" />
          : <path d="M31 51 Q40 59 49 51" fill="none" stroke="#6d1f24" strokeWidth="3" strokeLinecap="round" />}
        {mood === 'thinking' && [0, 1, 2].map((i) => <circle key={i} className="tara-dot" style={{ animationDelay: `${i * 0.18}s` }} cx={28 + i * 12} cy="76" r="3" fill="#2447b8" />)}
      </svg>
      <span className="max-w-24 text-center text-xs leading-tight text-soft" role="status">{MOOD_TEXT[mood]}</span>
    </div>
  );
}
