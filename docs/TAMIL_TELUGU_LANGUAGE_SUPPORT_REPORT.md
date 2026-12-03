# Tamil and Telugu language support report

Date: 3 December 2026. Builds on `docs/TAMIL-SPEECH-RECOGNITION-REPORT.md`. All audio below is **synthetic**
(macOS voices "Vani" for Tamil and "Geeta" for Telugu). No real child, no real microphone, no native-speaker review.

## 1. Root causes found
| Stage | Finding |
|---|---|
| Hearing | Tamil and Telugu used the fast Whisper model (fixed earlier). Whisper was also forced to the child's *saved* language, so a Telugu question from a Tamil learner came back as Telugu words in Tamil letters. |
| Routing | The answer language was only the saved choice. A Telugu question while Tamil was saved was answered in Tamil; English likewise. |
| Speaking | Signs in a sum were lost by the voice. Verified: "2 + 3 = 5" was spoken as "2, 3, 5" (Telugu) and the "plus/equals" vanished (Tamil). Written out as words, they were spoken. |
| Voice choice | Already correct: a Tamil or Telugu sentence only ever gets a `ta`/`te` device voice; if the device has none, the words are shown, never an English voice. No change needed. |
| Teaching model | Not a cause. Live answers to both example doubts were correct, simple and in the right script. |

## 2. Files changed
`src/lib/voice/groq.ts` (Tamil/Telugu heard by detection, forced saved language as fallback),
`src/lib/voice/transcript.ts` (either of Tamil/Telugu accepted for a learner of either),
`src/lib/teaching/language.ts` (new: answer language follows what was asked) and `engine.ts`,
`src/lib/speech/spoken.ts` (new: signs and figures 0 to 10 written as words for the voice) and `narrators.ts`,
tests `reply-language.test.ts` (new), `groq-voice.test.ts`, `tamil-speech.test.ts`, `groq.spec.ts`, `tests/fakes/groq-fake.mjs`.

## 3. How a language switch works now
- **Speech:** Tamil and Telugu learners are heard without a forced language. If Whisper names Tamil, Telugu or
  English the text is kept (one request). If it names anything else, the recording is heard again in the saved language.
- **Answer language:** follows the script of the question: Tamil letters give Tamil, Telugu letters give Telugu
  (also when English words are mixed in). A fully English question of 3 or more words gives English.
  Tamil or Telugu in English letters, one English word, and lessons the app starts itself keep the saved language.
  Typed and spoken questions are treated the same.
- **Spoken answer:** each sentence is spoken by the device voice for its own script, as before.

## 4. Tests, with what is real and what is not
**Real Groq (free plan, whisper-large-v3 and gpt-oss-120b, about 30 requests in total):**
- Your 10 sentences, 5 Tamil and 5 Telugu: Whisper named the language correctly **10 of 10**. Meaning kept in all 10;
  "two plus three" comes back as digits ("2 கூட்டி 3"), "ஐந்து" as "5". Some small spelling errors
  ("என்னை" for "எண்ண", "வேலு" for "வேறு", "అధ్ధమ్" for "అర్థం").
- Wrong forced language (4 clips): Telugu speech forced as Tamil came back as Telugu words in Tamil letters, and
  the reverse. Confidence scores did not tell right from wrong (-0.05 to -0.34 on both), so they cannot be used to
  detect a switch; detection by name is what is used.
- Teaching, Tamil doubt "இரண்டு கூட்டி மூன்று ஏன் ஐந்து…": answered in Tamil with apples, 4 short steps, correct.
- Teaching, Telugu doubt: Telugu with apples, 6 steps, correct.
- Switch Tamil saved, Telugu question: answered in Telugu. Telugu saved, Tamil question: answered in Tamil.
  English question while Tamil was saved: answered in English.
- Speaking (Mac voices then Whisper): the Tamil and Telugu answers were understood almost word for word when the
  signs were written as words; with the raw signs they were lost (section 1).
**Not repeated live:** the word-for-figure change (0 to 10 as words) was added last and was not re-checked by audio.
**Imitation server and unit tests:** 1026 unit tests pass; type check and lint clean; browser suite 125 passed,
2 skipped (no speech recognition in WebKit/phone). These prove the plumbing, not Tamil quality.

## 5. Not tested, honestly
- **Real device voices.** The built-in browser lists no voices and the Chrome connection was not available, so I could
  not read which Tamil or Telugu voices Chrome, Safari, Windows or Android offer. On this Mac the system has Vani
  (ta_IN) and Geeta (te_IN). Other devices may have none; then the words are shown, not spoken.
- Whether the voices *sound* natural: only a Whisper round trip was used. Native-speaker review is **pending**.
- Real microphone, real children, noise, accents, speaking speed, interruptions in Tamil/Telugu, repeated regenerate
  with real audio. The interruption and resume code was not changed and the browser tests for it still pass.
- Detection could name the wrong language for a real child's accent. Tamil heard as Telugu would not be noticed
  automatically. If Whisper names a language outside Tamil/Telugu/English, the saved language is used instead.
- Tamil or Telugu typed in English letters is understood by the model but not changed in language.
- Whisper writes small spoken numbers as digits, so the spoken question reaches the teacher as "2 கூட்டி 3".

## 6. Limits and cost
The larger model and, rarely, a second request when detection names another language use more of the free audio
allowance. The second request is not counted separately in the app's own usage ledger. No paid service or billing
was used or enabled; only Groq's free plan was called (about 30 requests across this task and the previous one).
