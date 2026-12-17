# AI Visual Teacher

A teacher on a living chalkboard for Classes 1 to 5, in English, Tamil and Telugu. A child types or speaks a question, Nebula explains it step by step with speech and drawings, can be interrupted at any moment, answers on the same board and then continues the first lesson from where it stopped.

**Status:** the platform runs and its automated tests pass. **Groq was first tested against the real service on 1 December 2026** with made-up questions ([results](docs/LIVE-GROQ-TEST.md)): teaching and transcription work after fixes, Telugu speech was misheard in the final check, and the account's limits allow about three questions a minute. Groq is still switched off in the app. Ready for adults to try the built-in lessons. **Not ready for children to use any AI, or for production.**

> **As shipped, nothing is sent to any AI or speech service.** Groq is the planned provider for teaching and listening. Speaking uses the device's own voices by default. Every outside service stays off until its key and approvals are in place. Google Gemini is optional and off: Google's terms bar it from apps for under-18s. See [AI providers](docs/AI-PROVIDERS.md).

See [docs/FEATURE-CHECKLIST.md](docs/FEATURE-CHECKLIST.md) and [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md) before showing it to children.

## What the app does

- Built-in lessons, computed and checked in code: letters and beginning sounds, counting, tracing, the four operations, tables, shapes, shape comparison and fractions. These need no service and no key.
- The AI teacher answers science, language, word problems and free questions. It stays on school subjects: anything else gets a fixed reply.
- Listening: a child can speak a question instead of typing it. Audio is sent only after the approvals and a parent's permission are in place, and the app never stores it.
- Interruption, resume, the board, progress and the parent area, covered by automated tests.

## How Groq is used

Groq is the planned provider. Each task has its own model:

| Task | Model | Setting | Notes |
|---|---|---|---|
| Teaching (answers and drawings) | `openai/gpt-oss-120b` | `GROQ_CHAT_MODEL` | Alternative: `openai/gpt-oss-20b`. Reasoning effort follows `AI_EFFORT`. |
| Listening (speech to text) | `whisper-large-v3-turbo` | `GROQ_STT_MODEL` | Used unless a language is given to the accuracy model. |
| Listening, more accurate | `whisper-large-v3` | `GROQ_STT_ACCURACY_MODEL` | Used only for the languages named in `GROQ_STT_ACCURACY_LANGUAGES`. It costs more. |
| Speaking, English only | `canopylabs/orpheus-v1-english` (preview) | `GROQ_TTS_MODEL`, `GROQ_TTS_ENABLED` | Off by default. Speaking uses the device voice unless this is switched on. |

Once switched on, Groq receives the child's questions with the lesson text, and recordings of spoken questions, and only after every approval below is given. (The live test described further down sends only made-up content.) Prices and terms are in [docs/AI-PROVIDERS.md](docs/AI-PROVIDERS.md) and [docs/COSTS.md](docs/COSTS.md).

### Which engine speaks and hears which language

- **Listening:** the app offers English, Tamil and Telugu, and Groq's language list includes all three. No per-language accuracy is published. Automatic language detection has been removed; the chosen language is always sent. Live tests used only Mac voices: English was heard exactly and Tamil answered correctly, but Telugu was misheard in the final check. Each needs a real test with children's speech.
- **Speaking:** by default the browser or device voice speaks every language. Groq's English voice is used only for English, and only when `GROQ_TTS_ENABLED=true`. For any other language the app falls back to the device voice, sentence by sentence.

## Turn on Groq

Follow [docs/API-KEY-SETUP.md](docs/API-KEY-SETUP.md). It covers the key, the file it goes in, and the steps for each approval. A key alone switches nothing on.

Nothing is sent to Groq until **all** of these are in place:

1. `GROQ_API_KEY` in `.env.local` (never in chat or git).
2. `GROQ_CHILD_APP_APPROVED=true`, with `GROQ_CHILD_USE_REVIEW` recording who reviewed Groq's terms and your legal duties, and when. It must be at least 12 characters.
3. `groq` in `PRIVACY_APPROVED_PROVIDERS`, after you have approved how Groq handles children's data.
4. `groq` in `PAID_APPROVED_PROVIDERS`, to allow Groq to charge you.
5. A parent's permission for each child in the app (Parent area, Permission and privacy).
6. On a shared server, an access code or sign-in (`APP_ACCESS_CODE` or Supabase).

Groq's Services Agreement requires the account holder to be 18 or older, and makes the operator solely responsible for the laws that apply to an app used by minors. Those duties are yours, not the app's.

## Run it on this computer

Needs Node.js 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and choose **Start learning**. The built-in lessons work with no setup. The AI teacher and speech need the approvals above and a key in `.env.local`.

### What works with no setup

Built-in lessons, computed and checked in code: letters and beginning sounds, counting, tracing, the four operations, tables, shapes and shape comparison, fractions. Interruption, resume, the board, progress and the parent area all work.

### Turn on the AI teacher or speech services

Needed for science, language, word problems, free questions, and for voice questions. Follow [docs/API-KEY-SETUP.md](docs/API-KEY-SETUP.md): a key, the provider's switch, privacy and spending approval, and in the app a parent's permission for each child. The Setup tab in the Parent area shows what is on and why anything is off.

## How usage and costs are limited

- **Providers:** the teacher switches on its own from Groq to OpenRouter to Gemini when one hits a limit, a used-up day or an outage (`AI_FALLBACK_CHAIN`, default `openrouter,gemini`). Each needs its key, your approval and the parent's permission. See [docs/PROVIDER-CHAIN.md](docs/PROVIDER-CHAIN.md).
- **Money:** `LIMIT_DAILY_USD` (default $1) and `LIMIT_MONTHLY_USD` (default $15). A call that would go over either limit is refused before it is sent. The app's estimates use the list prices in the code; Groq's account page is the authority.
- **Counts:** `LIMIT_DAILY_REQUESTS` (3,750), `LIMIT_PER_STUDENT_DAILY` (2,363), `LIMIT_PER_SESSION` (1,575), `LIMIT_PER_MINUTE` (0 = off), `LIMIT_DAILY_STT_MINUTES` (1,800), `LIMIT_DAILY_TTS_CHARS` (7,875,000). `AI_DAILY_CALL_LIMIT` and `AI_CALLS_PER_MINUTE` add optional caps.
- **Per question:** at most three calls to the teacher. The same question from the same child within 10 minutes reuses the earlier answer. Answers are capped at `GROQ_MAX_COMPLETION_TOKENS` (default 4096).
- **Recordings:** silent or too-short recordings are not sent and not charged. A WAV over 30 seconds, or compressed audio over 2 MB, is refused. Recordings are never stored.
- **Estimates:** `npm run cost:estimate -- --students 1` (see [docs/COSTS.md](docs/COSTS.md)). For ten students at about 30 minutes a day each, with device voices, the estimate is about $0.15 a day, or about $4.50 a month for typical use. A heavy month (about $16.52) is above the $15 limit. Groq's English voice does not fit within the limits.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` then `npm start` | Production server |
| `npm run check` | Type check, lint, unit tests, production build |
| `npm run test:db` | Database migration and access rules on a temporary PostgreSQL |
| `npm run test:e2e` | Browser tests in Chromium, Firefox, WebKit and a phone profile, including the Groq setup against an imitation |
| `npm run load:test` | Ten children at once against an imitation provider |
| `npm run check:production` | Settings, tracked files and build, before deploying. Sends nothing |
| `npm run cost:estimate` | Estimated volume and cost for a group of students |
| `npm run test:live:providers` | Real checks of configured and approved providers (**charged**) |
| `npm run test:live:groq` | Real checks of Groq (**charged**), only with the conditions below |
| `npm run ai:check`, `npm run test:live` | Gemini only; send nothing without a recorded permission and approvals |
| `npm run db:seed:generate` | Rebuild `supabase/seed.sql` after editing the curriculum |

## Running all the tests

```bash
npm run check
```

```bash
npm run test:db
```

```bash
npm run test:e2e
```

`npm run test:e2e` builds into `.next-e2e` and uses local imitations, so keys in `.env.local` are never used. For the steps and what each test covers, see [docs/TESTING.md](docs/TESTING.md). Results are in [docs/TEST-REPORT.md](docs/TEST-REPORT.md).

## The optional live Groq test

`npm run test:live:groq` is the only test that sends requests to the real Groq service. It runs only when all of these hold:

- `GROQ_API_KEY` is set in `.env.local`. Without it the script prints **BLOCKED BY MISSING KEY** and sends nothing. That is not a pass.
- `GROQ_LIVE_TEST=1` is set on the command line, because the requests are charged:

  ```bash
  GROQ_LIVE_TEST=1 npm run test:live:groq
  ```

It sends only made-up school questions and speech made by this computer, and no child's data. The latest results are summarised in [docs/LIVE-GROQ-TEST.md](docs/LIVE-GROQ-TEST.md). Each run writes `test-results/live-groq/report.md`. Read that report: a pass does not show that the answers are right for children.

## Folders

```
src/
  app/                 Pages and server routes (api/teach, stt, tts, consent, status, access, admin, health)
  components/
    board/             Chalkboard, 25 visual types, letter strokes, GSAP animator
    classroom/         Classroom screen, microphone, session saving
    parent/ ui/ landing/
  lib/
    classroom/         Director: lesson state, interruption and resume (no DOM)
    teaching/          Question understanding, built-in lessons, prompt, engine, safety, subject limits
    scene/             Safe scene format, validation, exact arithmetic checker
    ai/                Teaching adapters: Groq, Gemini, Anthropic, OpenAI compatible, test mock
    animation/         Local drawing planner
    providers/         Which vendors may be used
    speech/ voice/     Narration, recognition, voice detection, Groq, Gemini, Azure, Sarvam and other speech adapters
    curriculum/        Classes 1 to 5 outline and sources
    storage/           Device and Supabase storage
    server/            Configuration, access control, parent permission, usage limits, turns and pauses
supabase/              Migration and seed
tests/                 unit/, e2e/, live/, db/, fakes/
scripts/               Database, load, cost and production checks, screenshots, timing
docs/                  Documentation, test report, screenshots
Dockerfile  .env.example
```

## Documents

- [Architecture](docs/ARCHITECTURE.md)
- [Final report and readiness](docs/FINAL-REPORT.md)
- [API key setup](docs/API-KEY-SETUP.md)
- [AI providers: choice, terms, approvals](docs/AI-PROVIDERS.md)
- [Audit](docs/AI-AUDIT.md) and [costs](docs/COSTS.md)
- [Teaching model settings](docs/SETUP-AI.md)
- [Voice](docs/VOICE.md)
- [Database and cloud accounts](docs/DATABASE.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Testing](docs/TESTING.md) and [test report](docs/TEST-REPORT.md)
- [Feature checklist](docs/FEATURE-CHECKLIST.md)
- [Known limitations and blockers](docs/KNOWN-LIMITATIONS.md)
- [Curriculum notes](docs/CURRICULUM.md)

## Still needs outside action

- **Groq:** a real account and key, your review of Groq's terms and legal duties, and the approvals above. A first live test with made-up content ran on 1 December 2026 ([results](docs/LIVE-GROQ-TEST.md)). Answer quality (some Hindi and Telugu answers were wrong), transcription of real speech, behaviour with several users and the actual bill are still **unverified**. The account reported 8,000 tokens a minute and 1,000 requests a day, too few for ten children.
- **Children:** verifiable parental consent, an age check, a named contact, a breach process and a legal review are missing. The app is **not cleared for children**.
- **Deployment:** nothing is deployed, and the Dockerfile has not been built (Docker is not installed on the build computer). See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Gemini:** off, and blocked for children by Google's terms unless Google's written permission or changed terms are recorded.
- **Other services** (Azure, Sarvam, Claude, your own server): off, and not tested with real accounts.
