'use client';

import { useEffect, useState } from 'react';
import type { LanguageId } from '@/lib/languages';

/** What the app is busy with. Each has its own words. */
export type ThinkingKind = 'lesson' | 'doubt' | 'next' | 'paper' | 'marking' | 'test';

type Words = Record<ThinkingKind, [string, string, string]> & { slow: string; done: string };

/** Tamil and Telugu await a native speaker's check. */
const WORDS: Partial<Record<LanguageId, Words>> & { en: Words } = {
  en: {
    lesson: ['Getting your lesson ready', 'Planning the drawings', 'Your lesson is about to start'],
    doubt: ['Reading your doubt', 'Working out the answer', 'Getting ready to explain it'],
    next: ['Getting the next part ready', 'Planning the drawings', 'Almost there'],
    paper: ['Looking at your work', 'Reading your writing', 'Checking each step'],
    marking: ['Collecting your answers', 'Checking each answer', 'Adding up your score'],
    test: ['Choosing your questions', 'Checking the answers are right', 'Your test is almost ready'],
    slow: 'The teacher is busy. Please wait a little more.',
    done: 'Ready',
  },
  ta: {
    lesson: ['உன் பாடம் தயாராகிறது', 'படங்களைத் திட்டமிடுகிறேன்', 'பாடம் தொடங்கப் போகிறது'],
    doubt: ['உன் சந்தேகத்தைப் படிக்கிறேன்', 'பதிலைக் கண்டுபிடிக்கிறேன்', 'விளக்கத் தயாராகிறேன்'],
    next: ['அடுத்த பகுதி தயாராகிறது', 'படங்களைத் திட்டமிடுகிறேன்', 'இதோ வந்துவிட்டது'],
    paper: ['உன் வேலையைப் பார்க்கிறேன்', 'உன் எழுத்தைப் படிக்கிறேன்', 'ஒவ்வொரு படியையும் சரிபார்க்கிறேன்'],
    marking: ['உன் பதில்களைச் சேர்க்கிறேன்', 'ஒவ்வொரு பதிலையும் சரிபார்க்கிறேன்', 'மதிப்பெண்ணைக் கூட்டுகிறேன்'],
    test: ['கேள்விகளைத் தேர்ந்தெடுக்கிறேன்', 'விடைகள் சரியா எனப் பார்க்கிறேன்', 'தேர்வு தயாராகப் போகிறது'],
    slow: 'ஆசிரியர் வேலையாக இருக்கிறார். இன்னும் கொஞ்சம் காத்திரு.',
    done: 'தயார்',
  },
  te: {
    lesson: ['నీ పాఠం సిద్ధమవుతోంది', 'బొమ్మలను ప్లాన్ చేస్తున్నాను', 'పాఠం మొదలవబోతోంది'],
    doubt: ['నీ సందేహాన్ని చదువుతున్నాను', 'జవాబును కనుగొంటున్నాను', 'వివరించడానికి సిద్ధమవుతున్నాను'],
    next: ['తర్వాతి భాగం సిద్ధమవుతోంది', 'బొమ్మలను ప్లాన్ చేస్తున్నాను', 'దాదాపు వచ్చేసింది'],
    paper: ['నీ పనిని చూస్తున్నాను', 'నీ రాతను చదువుతున్నాను', 'ప్రతి అడుగును సరిచూస్తున్నాను'],
    marking: ['నీ జవాబులను సేకరిస్తున్నాను', 'ప్రతి జవాబును సరిచూస్తున్నాను', 'మార్కులు కలుపుతున్నాను'],
    test: ['ప్రశ్నలను ఎంచుకుంటున్నాను', 'జవాబులు సరైనవో చూస్తున్నాను', 'పరీక్ష దాదాపు సిద్ధం'],
    slow: 'టీచర్ బిజీగా ఉన్నారు. ఇంకొంచెం వేచి ఉండు.',
    done: 'సిద్ధం',
  },
};

/** About how long each job takes, in seconds. Only the pace of the ring depends on it. */
const PACE: Record<ThinkingKind, number> = { lesson: 1.8, doubt: 2.4, next: 1.6, paper: 3, marking: 2.5, test: 6 };
const SLOW_AFTER = 12;
const FINISH_MS = 450;
const R = 34;
const ROUND = 2 * Math.PI * R;

/**
 * The wait, made visible: a ring that fills towards 100 and says what is being done. The AI service
 * reports no progress, so the number is an estimate from the usual time; it holds at 95 until the
 * answer has really arrived, and only then reaches 100.
 */
export function Thinking({ active, kind, language = 'en', className = '' }: { active: boolean; kind: ThinkingKind; language?: LanguageId; className?: string }) {
  const [clock, setClock] = useState({ run: 0, seconds: 0 });
  const [shown, setShown] = useState(active);
  const [was, setWas] = useState(active);
  const [run, setRun] = useState(0);
  // Adjusted while rendering, so a new wait never flashes the last one's number.
  if (active !== was) {
    setWas(active);
    if (active) { setShown(true); setRun(run + 1); }
  }
  useEffect(() => {
    if (!active) {
      const leave = setTimeout(() => setShown(false), FINISH_MS);
      return () => clearTimeout(leave);
    }
    const from = performance.now();
    const tick = setInterval(() => setClock({ run, seconds: (performance.now() - from) / 1000 }), 100);
    return () => clearInterval(tick);
  }, [active, run]);

  if (!shown) return null;
  const words = WORDS[language] ?? WORDS.en;
  const seconds = clock.run === run ? clock.seconds : 0;
  const pace = PACE[kind];
  const percent = active ? Math.round(95 * (1 - Math.exp(-seconds / pace))) : 100;
  const message = !active ? words.done : seconds > SLOW_AFTER ? words.slow : words[kind][seconds < pace * 0.6 ? 0 : seconds < pace * 1.6 ? 1 : 2];

  return (
    <div className={`thinking ${className}`} data-done={active ? undefined : true}>
      <div className="thinking-ring" role="progressbar" aria-label={words[kind][0]} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <svg viewBox="0 0 80 80" aria-hidden="true">
          <circle className="thinking-track" cx="40" cy="40" r={R} />
          <circle className="thinking-arc" cx="40" cy="40" r={R} strokeDasharray={ROUND} strokeDashoffset={ROUND * (1 - percent / 100)} />
          <circle className="thinking-orbit" cx="40" cy="6" r="3.5" />
        </svg>
        <span className="thinking-number" aria-hidden="true">{percent}<small>%</small></span>
      </div>
      {/* Only the words are announced, not every number. */}
      <p key={message} className="thinking-words" role="status">{message}</p>
      <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
    </div>
  );
}
