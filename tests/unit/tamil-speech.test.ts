import { describe, expect, it } from 'vitest';
import { judgeTranscript, recognitionHint, UNCLEAR_MESSAGE, withoutHintEcho } from '@/lib/voice/transcript';
import { readConfig } from '@/lib/server/config';

describe('Tamil and Telugu transcripts', () => {
  it('accepts real Tamil, Telugu, and Tamil mixed with English', () => {
    expect(judgeTranscript('பின்னம் என்றால் என்ன?', 'ta')).toBe('ok');
    expect(judgeTranscript('photosynthesis எப்படி நடக்கிறது', 'ta')).toBe('ok');
    expect(judgeTranscript('భిన్నాలు అంటే ఏమిటి', 'te')).toBe('ok');
    expect(judgeTranscript('what is a fraction', 'ta')).toBe('ok');
  });
  it('accepts the other of Tamil and Telugu, because a learner may switch', () => {
    expect(judgeTranscript('రెండు ప్లస్ మూడు ఎంత?', 'ta')).toBe('ok');
    expect(judgeTranscript('இரண்டு கூட்டி மூன்று எவ்வளவு?', 'te')).toBe('ok');
  });
  it('rejects text in a script the child does not use', () => {
    expect(judgeTranscript('ما هو الكسر في الرياضيات', 'ta')).toBe('unclear');
    expect(judgeTranscript('什么是分数 请解释一下', 'te')).toBe('unclear');
    expect(judgeTranscript('Это вопрос про дроби', 'ta')).toBe('unclear');
  });
  it('rejects a repeating loop', () => {
    expect(judgeTranscript('வணக்கம் வணக்கம் வணக்கம் வணக்கம் வணக்கம் வணக்கம் வணக்கம் வணக்கம் வணக்கம்', 'ta')).toBe('unclear');
  });
  it('removes the spelling hint when the recogniser echoes it on silence', () => {
    for (const l of ['ta', 'te'] as const) {
      expect(withoutHintEcho(recognitionHint(l)!, l)).toBe('');
      expect(withoutHintEcho('சரி', 'ta')).toBe('சரி');
    }
  });
  it('has a message in each language', () => {
    expect(UNCLEAR_MESSAGE.ta).toMatch(/\p{Script=Tamil}/u);
    expect(UNCLEAR_MESSAGE.te).toMatch(/\p{Script=Telugu}/u);
  });
});

describe('speech recogniser choice for Tamil and Telugu', () => {
  const base = { STT_PROVIDER: 'groq', GROQ_API_KEY: 'k', AI_PRIMARY_PROVIDER: 'groq' };
  it('hears Tamil and Telugu with the larger model unless turned off', () => {
    expect(readConfig({ ...base } as never).groq.sttAccuracyLanguages).toEqual(['ta', 'te']);
    expect(readConfig({ ...base, GROQ_STT_ACCURACY_LANGUAGES: 'none' } as never).groq.sttAccuracyLanguages).toEqual([]);
  });
});
