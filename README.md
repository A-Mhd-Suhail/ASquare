# AI Visual Teacher

A teacher on a living chalkboard for Pre-KG to Class 5. A child types or speaks a question, Tara explains it step by step with speech and drawings, can be interrupted at any moment, answers on the same board and then continues the first lesson from where it stopped.

**Status:** the platform runs and its automated tests pass against imitations. **No outside AI or speech service has been tested with a real account.** Ready for adults to try the built-in lessons. **Not ready for children to use any AI, or for production.**

> **As shipped, nothing is sent to any AI or speech service.** Google Gemini is the planned provider for teaching, listening and speaking, and Google's terms currently bar it from apps for under-18s, so it is switched off. See [AI providers](docs/AI-PROVIDERS.md).

See [docs/FEATURE-CHECKLIST.md](docs/FEATURE-CHECKLIST.md) and [docs/KNOWN-LIMITATIONS.md](docs/KNOWN-LIMITATIONS.md) before showing it to children.

## Run it on this computer

Needs Node.js 22.12 or newer.

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000 and choose **Start learning**.

### What works with no setup

Built-in lessons, computed and checked in code: letters and beginning sounds, counting, tracing, the four operations, tables, shapes and shape comparison, fractions. Interruption, resume, the board, progress and the parent area all work.

### Turn on the AI teacher or speech services

Needed for science, language, word problems, free questions, and for voice questions in most Indian languages. Follow [docs/API-KEY-SETUP.md](docs/API-KEY-SETUP.md): a key, the provider's switch, privacy and spending approval, and in the app a parent's permission for each child. The Setup tab in the Parent area shows what is on and why anything is off.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` then `npm start` | Production server |
| `npm run check` | Type check, lint, unit tests, production build |
| `npm run test:db` | Database migration and access rules on a temporary PostgreSQL |
| `npm run test:e2e` | Browser tests in Chromium, Firefox, WebKit and a phone profile |
| `npm run load:test` | Ten children at once against an imitation provider |
| `npm run check:production` | Settings, tracked files and build, before deploying |
| `npm run cost:estimate` | Estimated volume and cost for a group of students |
| `npm run test:live:providers` | Real checks of approved providers (**charged**) |
| `npm run ai:check`, `npm run test:live` | Gemini only; send nothing without a recorded permission and approvals |
| `npm run db:seed:generate` | Rebuild `supabase/seed.sql` after editing the curriculum |

## Folders

```
src/
  app/                 Pages and server routes (api/teach, stt, tts, consent, status, access, admin)
  components/
    board/             Chalkboard, 25 visual types, letter strokes, GSAP animator
    classroom/         Classroom screen, microphone, session saving
    parent/ ui/ landing/
  lib/
    classroom/         Director: lesson state, interruption and resume (no DOM)
    teaching/          Question understanding, built-in lessons, prompt, engine, safety, subject limits
    scene/             Safe scene format, validation, exact arithmetic checker
    ai/                Teaching adapters: Gemini, Anthropic, OpenAI compatible, test mock
    animation/         Local drawing planner
    providers/         Which vendors may be used
    speech/ voice/     Narration, recognition, voice detection, Gemini, Azure, Sarvam and other speech adapters
    curriculum/        Pre-KG to Class 5 outline and sources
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
