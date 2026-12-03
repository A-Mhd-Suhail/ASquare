# Doubt-solving audit and repair, 3 December 2026

## 1. What was tested, with what
- **Browser:** the built-in browser pane of the Claude app, against the real app and the real Groq setup.
  **Chrome DevTools MCP was not available** (no such tool in this session; the Chrome extension did not connect), so
  console and network were read with a fetch hook and page inspection in the pane, plus Playwright for the suites.
- **Two servers:** your running app on port 3000 (touched only to read status and send one doubt) and a scratch copy on
  port 3100 with an empty data folder, the same keys and the same settings. A fictional test child (Class 2) and its
  permission were created **only on the scratch copy**; it was stopped and removed afterwards.
- Real Groq was called about 8 times in this task (free plan). No paid service.

## 2. Reproduction evidence
| # | Input | Setup | Result |
|---|---|---|---|
| 1 | Typed "I don't understand" in an addition lesson | Port 3000, new test child, no permission recorded | `/api/teach` 200 in 10 ms, caption: "A grown-up needs to give permission for the AI teacher in the Parent area." Error state, no answer. **By design (children's privacy), but it looks like "no answer".** |
| 2 | Same, with permission | Scratch copy | 200, answer on the board in 0.66 s (built-in re-explanation of the sum). |
| 3 | "Why is this happening?" | Scratch | 200, AI answer in 0.9 s, apples drawn. |
| 4 | Tamil lesson request, Tamil child | Scratch | Tamil lesson in about 10 s (345 + 276 by place value). |
| 5 | Tamil "எனக்குப் புரியல" | Scratch | 200, answer started after 1.1 s, in Tamil. **Problems:** narration kept the old 345 split while the board drew apples; the heading "Your question 1:" and the note "A drawing could not be shown…" were English on a Tamil screen. |
| 6 | Telugu lesson, then Telugu "నాకు అర్థం కాలేదు" | Scratch | Telugu answer after 1.0 s using a number line (a different method), heading in English before the fix, Telugu after. |
| 7 | Earlier live runs (Groq free plan, two doubts of about 3.8k input tokens within seconds) | | Third request refused: "Lots of questions right now" (a Groq per-minute limit; the app keeps the teacher paused for at least a minute after one). |
| 8 | Voice | | Not repeated here: no real microphone. Synthetic-audio results are in the two Tamil/Telugu reports. |
**Typed doubts in English, Tamil and Telugu did reach a terminal state with an answer in every run where permission
existed and the free Groq limit was not exceeded.** I could not reproduce "stuck forever". The client already has a
silence watchdog and treats a cut-off or empty stream as a failure (`director.ts`), and the server times out after 20 s of silence.

## 3. Root causes found
1. **Permission not recorded** for a child shows as a one-line error that reads like a broken teacher (evidence 1).
   Not changed: this gate is the privacy protection. A grown-up grants it in the Parent area.
2. **Groq's free per-minute token limit versus the request size.** Each AI doubt sends about 3,750 to 3,900 input tokens
   (mostly the fixed teaching rules, about 10,400 characters). Two doubts in a few seconds exhaust the minute (evidence 7). This is the
   most likely cause of "sometimes no explanation". **Not fixed** (needs a decision: shorter rules, a smaller model for
   follow-ups, or a higher Groq plan). Groq's real limit for your account was not read.
3. **Words not recognised as doubts:** "Explain this", "Explain step by step", "இதை விளக்குங்கள்", "నాకు వివరించండి" and
   "ஏன் இப்படிச் செய்தீர்கள்?" were treated as brand-new questions. **Fixed.**
4. **English left on Tamil/Telugu screens:** board heading and the "drawing could not be shown" note. **Fixed.**
5. **Re-explanation quality:** in evidence 5 the model reused the same hard sum; the narration and drawing did not match.
   **Not fixed**; shown as a limitation.

## 4. Changes
`src/lib/teaching/pedagogy.ts` (more doubt phrases in a lesson), `src/lib/teaching/engine.ts` (notice in the child's
language), `src/lib/ui-text.ts`, `src/components/board/Board.tsx`, `src/components/classroom/Classroom.tsx` (heading in the
child's language), tests `tests/unit/doubt-matrix.test.ts` (new), `tests/unit/ui-text.test.ts`.

## 5. Coverage
`doubt-matrix.test.ts` opens **all 125 real curriculum topics** (Pre-KG to Class 5; literacy, English, maths, EVS) and checks that
the teacher is told the class, the topic and where "this" points; then asks "I don't understand" in English, Tamil and
Telugu on every topic (375 runs) and requires an answer, a clarifying question or a clear error each time. It uses the
offline mock teacher, so it proves the context and the flow, **not the quality of the real AI's explanation**. Real Groq
answers were checked for 3 topic/language cases only.

## 6. Results
Unit 1074 passed; type check and lint clean; production build passes; browser suite 125 passed, 2 skipped (no speech
recognition in WebKit/phone).

## 7. NOT VERIFIED
Chrome DevTools MCP; real microphone and speech in Tamil/Telugu/English on this build; Tamil and Telugu voice playback on a
real device; native-speaker review; animation on weak devices; real answers for every class and subject (only mock);
latency percentiles and failure rates (a handful of samples only); Groq's real account limits.
