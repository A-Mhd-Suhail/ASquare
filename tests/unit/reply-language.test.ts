import { describe, expect, it } from 'vitest';
import { replyLanguage } from '@/lib/teaching/language';
import { spokenText } from '@/lib/speech/spoken';

describe('which language the answer is in', () => {
  it('follows the script the child asked in, not the saved choice', () => {
    expect(replyLanguage('రెండు ప్లస్ మూడు ఎంత?', 'ta', 'doubt')).toBe('te');
    expect(replyLanguage('இரண்டு கூட்டி மூன்று எவ்வளவு?', 'te', 'doubt')).toBe('ta');
    expect(replyLanguage('இரண்டு கூட்டி மூன்று எவ்வளவு?', 'en', 'doubt')).toBe('ta');
  });
  it('keeps Tamil when English words are mixed in', () => {
    expect(replyLanguage('photosynthesis என்றால் என்ன', 'te', 'doubt')).toBe('ta');
  });
  it('answers a plain English question in English', () => {
    expect(replyLanguage('Why is two plus three equal to five? Explain again', 'ta', 'doubt')).toBe('en');
  });
  it('does not switch for Tamil or Telugu written in English letters, or one English word', () => {
    expect(replyLanguage('oru plus moonu evlo', 'ta', 'doubt')).toBe('ta');
    expect(replyLanguage('why', 'te', 'doubt')).toBe('te');
    expect(replyLanguage('cat', 'ta', 'doubt')).toBe('ta');
  });
  it('never changes the language of a lesson the app itself started', () => {
    expect(replyLanguage('Counting 1 to 10 with the whole class today', 'ta', 'lesson')).toBe('ta');
  });
});

describe('what the voice is given', () => {
  it('says the signs in a sum in words, in Tamil and Telugu', () => {
    expect(spokenText('2 + 3 = 5', 'ta-IN')).toBe('இரண்டு கூட்டல் மூன்று சமம் ஐந்து');
    expect(spokenText('2 + 3 = 5', 'te-IN')).toBe('రెండు ప్లస్ మూడు సమానం ఐదు');
    expect(spokenText('5 − 2 = 3', 'ta-IN')).toBe('ஐந்து கழித்தல் இரண்டு சமம் மூன்று');
  });
  it('writes only small whole figures as words', () => {
    expect(spokenText('மொத்தம் 5.', 'ta-IN')).toBe('மொத்தம் ஐந்து.');
    expect(spokenText('25 மற்றும் 2.5 மற்றும் 1,000 மற்றும் 10', 'ta-IN')).toBe('25 மற்றும் 2.5 மற்றும் 1,000 மற்றும் பத்து');
  });
  it('leaves English and ordinary punctuation alone', () => {
    expect(spokenText('2 + 3 = 5', 'en-IN')).toBe('2 + 3 = 5');
    expect(spokenText('இது ஒரு பழம்-போல இருக்கும்.', 'ta-IN')).toBe('இது ஒரு பழம்-போல இருக்கும்.');
  });
});
