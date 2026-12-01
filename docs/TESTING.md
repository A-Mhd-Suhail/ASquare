# Testing

```bash
npm run check
```

```bash
npm run test:db
```

```bash
npm run test:e2e
```

- `test:db` needs `initdb`, `pg_ctl` and `psql` on PATH. It creates and deletes a temporary server.
- `test:e2e` needs Playwright browsers (`npx playwright install` on a new computer). It builds into `.next-e2e` and starts seven app servers (ports 3201 to 3207) and four local imitations: two of Gemini (3299, 3297), a chat and speech server for the other providers (3298), and one of Groq (3296). Every provider setting is overridden, so keys in `.env.local` are never used.
- `tests/e2e/groq.spec.ts` checks the Groq setup in a real browser: the real server, adapters, microphone pipeline on a generated sound file, and the Groq imitation `tests/fakes/groq-fake.mjs` on port 3296 with the app on port 3207. It checks that nothing reaches Groq until a parent unlocks it, plus the teaching, listening and speaking paths. The imitation is not Groq, so the test says nothing about the real service's answers, speed or languages.
- `load:test` (`npm run load:test`) builds into `.next-load` and runs the app on port 3208 for ten children, for five minutes by default (`-- --minutes 10` to change it). It uses an in-process imitation of Groq (`-- --provider gemini` for Gemini). Its delays are made up. It writes `docs/load-test.json`.
- `check:production` inspects settings, tracked files and the build. It sends nothing.
- `test:live:providers`, `test:live` and `test:live:groq` are the only suites that contact real services. `test:live:providers` skips anything that is not configured **and approved** (see [AI-PROVIDERS.md](AI-PROVIDERS.md)). `test:live` covers Gemini only. They are charged. `test:live:groq` is described below.

## The live Groq test

```bash
GROQ_LIVE_TEST=1 npm run test:live:groq
```

This is the only test of the real Groq service. It is never part of `npm test`, `npm run check` or any build. It runs only when:

- `GROQ_API_KEY` is set in `.env.local`. Without it the script prints **BLOCKED BY MISSING KEY**, sends nothing, and that is not a pass.
- `GROQ_LIVE_TEST=1` is given on the command line. Requests are charged.

It sends made-up school questions and speech made by this computer, and no child's data. It calls the model list; teaching with `GROQ_CHAT_MODEL`, including streaming, interruption, a time limit, deliberate errors and retries after **staged** failures; `GROQ_STT_MODEL` (and the accuracy model with `GROQ_LIVE_ACCURACY=1`); and, only if `GROQ_TTS_ENABLED=true`, one English sentence of speech. If `GROQ_BASE_URL` points away from `api.groq.com`, the script says so and the run is an imitation, not Groq. Results go to `test-results/live-groq/report.md`. A pass there shows that the calls worked. It does not show that answers or transcriptions are right for children; read the report and listen to the results yourself.

## What is real and what is a test double

| Part | In tests |
|---|---|
| Server routes, engine, validation, board, GSAP, director, storage | real |
| AI model | **mock** (`ai/mock.ts`), refused in production unless `AVT_ALLOW_MOCK=1`, with a visible banner |
| Groq teaching, listening and speaking | real code against a local imitation (`tests/fakes/groq-fake.mjs`) |
| Teaching and speech adapters (Gemini teaching, listening and speaking; Anthropic, Azure, Sarvam, OpenAI compatible) | real code against local imitation servers |
| Parent permission, subject limits | real |
| Ten children at once | real browser sessions and server, imitation provider |
| Speech synthesis | **double** in most browser tests; real engines in `real-speech` below |
| Speech recognition | **double** |
| Microphone and voice detection | real browser pipeline fed a generated file |
| PostgreSQL | real, with a stand-in `auth` schema |

## Extra scripts

```bash
AVT_SCRIPT=real-speech npx playwright test -c scripts/playwright.screens.config.ts
```

```bash
AVT_SCRIPT=measure npx playwright test -c scripts/playwright.screens.config.ts
```

```bash
npx playwright test -c scripts/playwright.screens.config.ts
```

They need a build in `.next-e2e` (run `npm run test:e2e` first). They check real speech engines, measure response times (`docs/performance.json`) and capture `docs/screenshots/`.

Test mode words understood only by the mock: `mock-invalid`, `mock-down`, `mock-slow`, `mock-partial`, `mock-clarify`, `mock-wrongmath`.

Test counts and results are recorded in [TEST-REPORT.md](TEST-REPORT.md).
