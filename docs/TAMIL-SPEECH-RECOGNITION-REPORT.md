# Tamil and Telugu speech recognition report

Date: 3 December 2026. Engineering test by the developer's assistant. The audio below is **synthetic** (the Mac's
built-in Tamil voice "Vani" and Telugu voice "Geeta"), not real children. It is evidence, not a guarantee.

## 1. Root cause
The pipeline was already passing the chosen language (`ta`/`te`) to Groq Whisper and never used the translation
endpoint. Meaning was lost for three reasons:
1. **Wrong model for Tamil and Telugu.** `GROQ_STT_ACCURACY_LANGUAGES` was empty, so both languages were heard by
   the fast `whisper-large-v3-turbo`. Live test: it dropped, swapped or garbled words (see section 5).
2. **No spelling hint**, so nothing steered Whisper to Tamil or Telugu script and school vocabulary.
3. **No check on the transcript.** Whisper sometimes returns text in a wrong script (one turbo result contained a
   Greek word) or loops on one word. That went straight to the teaching model as the child's question.
The teaching prompt was not the cause of mishearing; the transcript was already wrong when it arrived.

## 2. Files changed
`src/lib/server/config.ts` (Tamil and Telugu use the larger model by default; `none` turns it off),
`src/lib/voice/groq.ts` (sends a spelling hint; removes it if echoed), `src/lib/voice/transcript.ts` (new: hint,
script check, repeat-loop check, messages in English, Tamil, Telugu), `src/app/api/stt/route.ts` (garbled output is
not sent on; the child is asked to repeat), `src/lib/speech/recognizer.ts` (shows that message), `.env.example`,
tests `tamil-speech.test.ts` (new), `groq-voice.test.ts`, `groq-gates.test.ts` (old default expectations updated).

## 3. STT configuration
| | Before | After |
|---|---|---|
| Model for Tamil/Telugu | whisper-large-v3-turbo | whisper-large-v3 (both are on the free-tier allowlist) |
| Language sent | `ta` / `te` | unchanged |
| Hint (`prompt`) | none | one short school sentence in the learner's script |
| Translation endpoint | never | never |
| Bad transcript | passed to the teacher | dropped; child told to repeat, in their language |
| English | unchanged (turbo, no hint) | unchanged |

## 4. Language detection
Not used for Tamil or Telugu: the learner's saved language is sent explicitly. Detection (`auto`) remains only as a
fallback and was not tested.

## 5. Actual transcription results (live Groq, 12 requests, free plan, same real adapter as the app)
| Spoken | whisper-large-v3-turbo | whisper-large-v3 |
|---|---|---|
| பின்னம் என்றால் என்ன? | பின்னம் γενரால் என்னம். (Greek letters) | பின்னம் ஏன்றால் என்ன? (one letter off) |
| ஒளிச்சேர்க்கை எப்படி நடக்கிறது? | ஓழிச் செர்க்கை … (key word misspelt) | exact |
| இரண்டும் மூன்றும் கூட்டினால் எவ்வளவு? | 23 கூட்டி நால் எவ்வளவு. (**wrong sum**) | இரண்டு மூன்றும் … (one suffix off) |
| photosynthesis என்றால் என்ன? | பார்த்தின்றசிச் என்றால் என்ன? | பாதர் சிந்தர்சிஸ் எண்ட்ரால் என்ன? |
| భిన్నాలు అంటే ఏమిటి? | బిన్నాలు, అంటియే అమితి. | exact |
| మొక్కలు ఆహారం ఎలా తయారు చేసుకుంటాయి? | ముక్కలు … (means "pieces", not "plants") | one letter off |
Both models ran with the new hint, so this shows the model difference. The hint's own effect was **not** isolated.

## 6. Tamil-English mixed speech
English words inside Tamil speech come back as Tamil-script sound-alikes (row 4), with both models. The meaning of
the Tamil part is kept, but the English term is not reliably recovered. The teaching model may still guess it from
context; this was not tested end to end.

## 7. Browser and microphone tests
- Unit tests: 1015 pass (new: script check, loop check, hint echo, model and language sent, Tamil/English mix kept,
  Tamil "say it again" message). Type check and lint clean.
- Browser tests with the imitation Groq server: 125 passed, 2 skipped (no speech recognition in WebKit/phone).
  They prove the plumbing, not Tamil quality: the imitation returns fixed text.
- **Not tested:** a real microphone, real children, background noise, different speeds, pauses and interruptions,
  long sentences, repeated questions. Chrome DevTools MCP was not used; no real microphone was available here.

## 8. Remaining limitations
- Synthetic voices are clear and slow. Real children, accents, noise and colloquial Tamil will do worse; expect
  some mistakes even with the larger model.
- The larger model costs about 2.8 times the audio time against Groq's free allowance. Groq's free-plan audio limits
  were not read from your account, so the daily speech minutes may run out sooner. Check the Groq console.
- English words inside Tamil/Telugu speech (section 6).
- A transcript that is in the right script but wrong in meaning cannot be detected; only the child can notice. There is
  no "did you say…?" confirmation step yet. That would be the next improvement.
- A child speaking pure English while Tamil is selected will be heard as Tamil sound-alikes.
- The Tamil/Telugu sentences in the hint and the repeat message were written by the assistant and not reviewed by a
  native speaker.

## 9. Spending
No paid service was used. 12 speech requests were sent to Groq's free plan (both models are on the free-tier
allowlist). No other provider was called. Billing status of the Groq account remains unverified (see the zero-billing report).
