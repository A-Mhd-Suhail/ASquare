# Learning, testing and parent features (1 December 2026)

Not complete for acceptance: real-AI checks of the new features are still to be done. Changes are not committed.

Owner check (2 December 2026): after being given the steps for checking a handwritten sum with their own camera, the owner reported "it worked". Which camera was used, whether Desk View was offered and the exact lines read were not reported.

## What was broken

- Parent permission ticks disappeared after saving: the form cleared every box instead of showing what was saved.
- No student PIN, tests, study report, book upload or written-work check existed. View Student showed only lesson totals.
- The site's security header blocked the camera completely (`camera=()` in `next.config.ts`).

## What was changed

| Area | Where |
|---|---|
| Permission states (Granted, Not granted, Pending, Error) read from the server | `src/components/parent/Consent.tsx`, `src/lib/client/permission-view.ts` |
| One profile per student, five-digit PIN (salted hash), five tries then a growing wait, parent reset | `src/lib/client/student-pin.ts`, `src/components/ui/StudentLogin.tsx` |
| Learn and Test, subject test offered when all its lessons are finished, study report | `src/app/test`, `src/lib/tests` |
| View Student dashboard, Parent area sections all visible | `src/components/parent` |
| Optional PDF/JPG/PNG upload, learning and tests from a page | `src/app/books`, `src/app/api/materials`, `scripts/reader` |
| Check My Written Work (camera or photo) | `src/app/test/written`, `src/lib/work/check.ts` |
| Optional Groq image reader, off by default | `src/lib/ai/groq-vision.ts`, `GROQ_VISION_ENABLED` |
| About and privacy text | `src/app/about`, `src/app/privacy` |

## Test results

- `npm run check` (types, lint, 793 unit tests, build): passed.
- Browser tests: 101 passed, 2 skipped (not counted as passed).
- Database access rules: 40 passed.
- On the running app at port 3000: camera header, one PDF upload and removal, and one picture read, using made-up files.

## What was real and what was imitated

- Real: Apple's PDF and text reader on this Mac, with computer-made PDFs and handwriting-style pictures.
- Imitated: all AI tests, marking, teaching from books and the AI photo reader (mock or local imitation of Groq).
- Camera: Chromium's fake camera in automated tests, then the owner's own check above. Desk View is untested, and one successful sum does not show how well other handwriting is read.
- One Groq model-list request was made (no student data). `qwen/qwen3.8-27b` is listed for the account. No other Groq request was made for these features.

## Limits

- The app checks written work when a button is pressed, not while the student writes. Arithmetic only.
- Pictures and scanned pages are read in English only. A test Tamil/Telugu PDF came out scrambled; the app rejects text it can tell is scrambled, but cannot catch every case.
- Reading files needs the app to run on a Mac with Apple's command line tools.
- Maths tests are built in. Other subjects and book tests need the AI teacher and the parent's permission, and AI questions can be wrong.
- The student PIN is checked in the browser. It separates brothers and sisters; it is not protection against developer tools.
- The camera permission is enforced by the app's screen; the server cannot see it.
- Cloud accounts need the new migration `supabase/migrations/20261203000000_student_records.sql`.
- macOS lists a "MacBook Air Desk View Camera" to apps; whether a browser offers it has not been checked.

## Owner's steps

1. **My learning**: each existing student chooses a five-digit PIN.
2. **Parent area → Children**: tick **Camera** for each student who may use it.
3. **Parent area → Permission and privacy**: tick **AI tests: Groq** and **Uploaded books: Groq**, tick **I am 18 or older and I agree to what I have ticked above**, press **Give permission**.
4. **Test → Check My Written Work → Start camera**, then **Allow**.
5. Optional, to send paper photos to Groq: double-click `Groq Setup.command` and answer every question yourself.

---

# Final report: Groq integration, 1 December 2026

## First real answer through the website (1 December 2026, 22:20 IST)

After the owner answered the setup and gave permission, the server log shows one teaching request answered by real Groq: `openai/gpt-oss-120b`, 2,431 tokens in, 294 out, first words after 0.57 s, complete in 1.08 s, no error. The log holds no question or answer text, so what appeared, whether it was heard and whether the lesson resumed need the owner's word. A spoken question had not yet been tried at that point. At 22:22 the owner's spoken question followed: `whisper-large-v3-turbo` took a 7.4 s recording (1.3 s, no error), then `openai/gpt-oss-120b` answered (first words 0.70 s, complete 1.14 s, no error).

The owner then confirmed that all of it worked: the answers appeared, were heard, and the lesson resumed (English, typed and spoken). Tamil and Telugu have not been tried with real Groq through the website.

## Owner-path rehearsal pass (1 December 2026)

No question or recording was sent to Groq. `npm run ai:check` made one model list request, which generates nothing, once the settings showed approval.

- In a throwaway copy with a dummy key and an imitation Groq: `Groq Setup.command` run by double-click file, the development server picked up the answers without a restart, permission given in the Parent area, then a typed and a spoken doubt in English, Tamil and Telugu, spoken with this Mac's voices (Rishi, Vani, Geeta; volume zero), each followed by the lesson resuming.
- Fixed: "Try again" is offered after an unlock or permission error; "Test the voice" speaks the child's language.
- Open: a real test through the website needs a parent's permission for a child, given by the parent.

## Second doubt pass (1 December 2026)

No request was sent to Groq. Groq is still off: the owner's answers and a child's permission are missing.

| Fault found | Fix |
|---|---|
| Interrupting just as a server voice sentence started showed a false sound warning and dropped to captions | Stopping sound on purpose is no longer treated as a fault |
| If something else cut the device voice off, the lesson waited for ever | The words are shown and the lesson carries on |
| The previous pass's change could drop a lesson that broke off part way when a doubt was asked | The lesson is kept and returned to |

Added: a doubt asked at every step of 14 built-in lessons (unit), and a browser rehearsal of the owner's own setup against an imitation Groq: free-tier-only mode, permission in the Parent area, two typed doubts and one spoken.

## Free tier and stuck doubts pass (1 December 2026)

No request was sent to Groq in this pass. Groq is still off: the account holder's answers (`Groq Setup.command`) and each child's permission are missing.

| Root cause found | Fix |
|---|---|
| Real answers need the owner's approvals, which are not recorded; one of them was an approval to be charged | Free-tier-only mode; a question and answer setup; a step list in the Parent area |
| The running app kept settings and old code from when it started | In development the settings are read again when they change |
| "I have a doubt" was disabled after a pause, after the lesson and after a failed answer | Enabled whenever there is a lesson |
| A doubt asked before the lesson arrived deleted the lesson | The lesson is kept and taught afterwards |
| A half-delivered answer that failed came back after the next answer | It stays on the board and is not returned to |
| The microphone could wait for ever, and "Done" did nothing while it was opening | Time limits, and "Done" always ends it |
| A silent Groq answer was awaited 45 seconds, leaving the second model almost no time | 20 seconds |
| There was no About page and no link to one; the home page hid the Parent area on phones | Page added and linked; both links shown on phones |

## Doubt flow pass

The app said "not set up" because the four Groq approval settings are empty or false; the key alone never switches Groq on. Added: `openai/gpt-oss-20b` as fallback, and a message that says approval is missing. With an imitation of Groq: typed and spoken doubts in English, Tamil and Telugu are answered on the board, spoken in that language, and the lesson resumes. This Mac's own voices spoke all three through the app in WebKit and Chromium (answers from the imitation). Unit tests 678, browser tests 77 passed and 2 skipped. No Groq request was made.

## Final scope pass: three languages, Classes 1 to 5

- **Offered:** English, Tamil and Telugu only; Classes 1 to 5 only. Older Pre-KG, LKG and UKG learners are taught as Class 1, and other saved languages become English. Code for other languages and early years remains unused.
- **Language selector** (English / தமிழ் / తెలుగు) in the classroom header; the chosen language is always sent to Whisper. Automatic language detection was removed.
- **Tamil and Telugu** questions go to the AI teacher. Built-in lessons are English only, and a notice says so to a Tamil or Telugu learner shown them without AI. The teacher's return and praise sentences exist in Tamil and Telugu (not checked by a native speaker).
- **Voices:** device voices speak. Another language's voice is never used; a message in the learner's language plus English says the voice is missing and the words are shown. Groq TTS, Gemini and Azure stay off.
- **Local checks:** type check, lint and build pass; unit tests 663 passed (35 files); browser tests 73 passed, 2 skipped; database rules 34 passed. Browser tests use imitations. Four microphone browser tests failed once while the computer was heavily loaded and passed on the full rerun.
- **Final live check** (real Groq, exactly six requests, speech made by this Mac, Whisper turbo and `openai/gpt-oss-120b`, adapters called directly, app approvals still off):
  - English, Class 5: heard exactly; 6-step lesson with drawings. **Pass.**
  - Tamil, Class 1: heard with errors; correct answer (8 legs) in Tamil with drawings. **Pass.**
  - Telugu, Class 3: heard as garbled text; the teacher asked back which topic was wanted, so no lesson. **Fail.**
  - Classes 2, 3 and 4 had no successful live answer in this check (covered by local tests; Class 3 was used in earlier live runs).
- **Remaining blockers:** Telugu speech recognition with Whisper turbo (needs real Telugu speakers; `whisper-large-v3` for Telugu is untried, via `GROQ_STT_ACCURACY_LANGUAGES=te`); account limit 8,000 tokens a minute; teacher review of answers; legal review, verifiable parental consent, age check, named contact and breach process; Groq approvals unset, so the app itself does not call Groq; not deployed.

## G. Final status: READY FOR APPROVED LIVE API TESTING

The code passes every local test, and a first live test with the owner's key and made-up content has run ([LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md)). It found defects the imitation could not, which are fixed; **Telugu speech was misheard in the final check, automatic detection has been removed**, some Hindi and Telugu answers were wrong, and the account's limits are too low for ten children. The status name is unchanged because Groq has not been used through the app itself. It is **not** ready for children or for production: Groq leaves the legal duty for children's use to you, verifiable parental consent, an age check, a named contact and a breach process are missing, and nothing is deployed.

| For | Ready? |
|---|---|
| Local testing with built-in lessons, device voices and imitations | Yes |
| An adult testing real Groq with made-up questions | Yes: first live test done, through the test harness |
| Children, with any outside AI or speech service | **No** |
| Production | **No** |

## A. Completed

Tested locally or against imitations.

- **Groq teaching** (`openai/gpt-oss-120b`, configurable): server only, streamed, cancelled when the child interrupts, timeouts, limited retries, rate and quota handling, errors without secrets, duplicate protection, tokens, cost, per child and daily limits. No automatic move to another model.
- **Groq speech to text** (`whisper-large-v3-turbo`; `whisper-large-v3` for chosen languages): the learner's chosen language (automatic detection removed), no translation, audio checks, silence and damaged files not sent, ten second minimum priced, nothing stored.
- **Groq English voice** (preview model) behind `GROQ_TTS_ENABLED`, off. Other languages go to the device voice sentence by sentence.
- **Device voices** remain the default; speed, pause, resume from the word reached, interruption unchanged.
- **Gates:** key, review of use by children, privacy approval, spending approval and per child parent permission, all enforced on the server. Another vendor's address cannot skip that vendor's rules.
- **Kept:** Gemini, Azure, Claude, Sarvam and OpenAI compatible adapters, all off. Lesson, board and animation code do not depend on the provider.
- **Voice experience:** "Send it again" after a failed recording; "listening" shown only once recording; lesson pauses in a hidden tab; honest message when listening fails.
- **Parents and administrator:** Groq approval panel, notice saying where data goes, language options, cost for each service.
- **Operations:** `/api/health`, start-up and error logging without private data, production checks, Docker health check updated, load test and cost estimate for Groq.
- **Documents** updated; screenshots retaken.

## B. Test results

| Check | Passed | Failed | Skipped |
|---|---|---|---|
| Unit and contract tests | 663 (35 files) | 0 | 0 |
| Browser tests | 73 | 0 | 2 (checks for one browser only) |
| Database access rules | 34 | 0 | 0 |
| Ten student load run (imitation) | 100 requests | 0 | |
| Live Groq test (real service, before the scope pass; latest result of each) | 38 | **2** (Tamil, Telugu detection) | 1 (speech is off) |
| Live tests of other providers | – | – | 23 skipped (19 + 4), not passes |

Type check, lint and production build pass. `npm audit`: 0 vulnerabilities. No secret found in files git would include or in browser files. `check:production` fails on this computer for three codes not yet set, as it should. Details: [TEST-REPORT.md](TEST-REPORT.md).

## C. Groq configuration

All in `/Users/suhail/Desktop/AI TEACHER/.env.local`. Never paste a key into chat.

| Variable | Value now | When |
|---|---|---|
| `GROQ_API_KEY` | added by you | |
| `GROQ_CHILD_APP_APPROVED` | `false` | `true` only after your review |
| `GROQ_CHILD_USE_REVIEW` | empty | Who reviewed what, and the date |
| `PRIVACY_APPROVED_PROVIDERS` | empty | `groq`, after your review |
| `PAID_APPROVED_PROVIDERS` | empty | `groq`, to allow charges |
| `APP_ACCESS_CODE`, `ADMIN_PASSCODE`, `APP_SECRET` | empty | Needed on a shared server |
| `AI_PRIMARY_PROVIDER`, `STT_PROVIDER` | `groq` | Already set |
| `TTS_PROVIDER` | empty (device voices) | Leave empty |
| `GROQ_CHAT_MODEL` | `openai/gpt-oss-120b` | |
| `GROQ_STT_MODEL` | `whisper-large-v3-turbo` | |
| `GROQ_STT_ACCURACY_MODEL` | `whisper-large-v3` | |
| `GROQ_STT_ACCURACY_LANGUAGES` | empty | e.g. `ta,te` or `all` |
| `GROQ_TTS_ENABLED` | `false` | |
| `GROQ_TTS_MODEL` | `canopylabs/orpheus-v1-english` | |
| `GROQ_TTS_VOICE`, `GROQ_MAX_COMPLETION_TOKENS` | empty (diana, 4096) | |

Changes made to your `.env.local`: eleven Groq settings added; `AI_PRIMARY_PROVIDER` and `STT_PROVIDER` changed from `gemini` to `groq`; `TTS_PROVIDER` emptied. No key, limit or approval was changed. Spending limits remain $1 a day and $15 a month.

**Local setup, step by step** (full guide: [API-KEY-SETUP.md](API-KEY-SETUP.md)):

1. Open the file and paste your key after `GROQ_API_KEY=`:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && open -e .env.local
```

2. Live test with made-up content (charged, about $0.01 a run):

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && GROQ_LIVE_TEST=1 npm run test:live:groq
```

Read `test-results/live-groq/report.md`.

3. To use it in the app, only after your review: fill in the approval settings above, then check and restart:

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run ai:check
```

```bash
cd "/Users/suhail/Desktop/AI TEACHER" && npm run dev
```

4. In the app: Parent area, **Permission and privacy**, give permission for each child.

## D. Voice language support

Hindi and the other languages below are no longer offered (the app now offers English, Tamil and Telugu); their rows are the earlier record.

**Speech to text (Groq Whisper)**

| Language | Documented | Tested | Fallback |
|---|---|---|---|
| English | `en` listed; no per-language accuracy | Live, Mac voice: exact | Typing; on-device recognition if offered |
| Tamil | `ta` listed; no accuracy figure | Live, Mac voice: word errors; detection failed (removed later); final check: answered correctly | Same |
| Hindi | `hi` listed; no accuracy figure | Live, Mac voice: word errors | Same |
| Telugu | `te` listed; no accuracy figure | Live, Mac voice: word errors; detection failed (removed later); final check: misheard | Same |

**Text to speech**

| Language | Groq documented | Groq tested | Planned voice, and its test |
|---|---|---|---|
| English | Yes, preview model | Imitation only | Device voice; spoke on this Mac in an earlier pass |
| Tamil | **No** | Never sent to Groq (tested) | Device voice; spoke on this Mac |
| Hindi | **No** | Never sent to Groq (tested) | Device voice; spoke on this Mac |
| Telugu | **No** | Never sent to Groq (tested) | Device voice; spoke on this Mac |

How the voices sound was not judged. A device without a voice for a language shows the words instead. No speech from a real person has been transcribed. Odia is not in Groq's language list.

## E. Cost: 10 students × 30 minutes a day, 30 days

**Estimates** at list prices read on 1 December 2026: gpt-oss-120b $0.15 in / $0.60 out per million tokens; Whisper turbo $0.04 and large-v3 $0.111 per hour, at least 10 s per recording; English voice $22 per million characters.

| Per day / per 30 days | light | typical | heavy |
|---|---|---|---|
| **Planned (device voices)** | $0.04 / $1.33 | **$0.15 / $4.50** | $0.55 / $16.52 |
| With the accuracy listening model | $0.06 / $1.69 | $0.17 / $5.21 | $0.61 / $18.30 |
| With the Groq English voice | $1.03 / $31.03 | $2.10 / $62.91 | $3.48 / $104.31 |

Typical day: teaching $0.14, listening $0.01, device voices $0. One student: about $0.015 a day, $0.45 a month. A heavy month is above the $15 limit, and so is server speech.

**Capacity warning:** your account reports **8,000 tokens a minute and 1,000 requests a day** for the teaching model, about three questions a minute. Ten typical students, needing about four a minute, **would not fit**. A measured question cost about $0.0005, below the assumption in these estimates. Method and assumptions: [COSTS.md](COSTS.md).

## F. Remaining external actions only

1. **Raise your Groq limits** if several children are to use it, and check the console for the actual charges.
2. **Have someone judge** the answers and each language with real speakers and the real devices children will use.
3. **Legal review** of Groq's agreement and data handling (United States, log retention, Zero Data Retention), and of India's data protection duties; then record it in the settings.
4. **Verifiable parental consent and age check** (needs an identity verification method), a **named contact**, privacy notice and **breach process**.
5. **Deployment:** a host and domain, the three server codes, a Supabase project if accounts are wanted, Docker or the host's build, backups, encryption at rest and monitoring.

Optional providers need their own permission and keys. Gemini stays blocked by Google's under-18 terms.

## Notes

- Live test of 1 December 2026: [LIVE-GROQ-TEST.md](LIVE-GROQ-TEST.md). Other sections describe the Groq integration pass of the same day.
- Nothing was committed or pushed.
- Known limitations: [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md).
