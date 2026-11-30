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
- `test:e2e` needs Playwright browsers (`npx playwright install` on a new computer). It builds into `.next-e2e` and starts six app servers (ports 3201 to 3206) and three local imitations: two of Gemini (3299, 3297), and a chat and speech server (3298). Every provider setting is overridden, so keys in `.env.local` are never used.
- `load:test` builds into `.next-load` and runs ten children against an imitation (port 3207) for five minutes, or `-- --minutes 10` when run as `node scripts/load-test.mjs`. It writes `docs/load-test.json`. Its delays are made up.
- `check:production` inspects settings, tracked files and the build. It sends nothing.
- `test:live:providers` and `test:live` are the only suites that contact real services. They skip anything that is not configured **and approved** (see [AI-PROVIDERS.md](AI-PROVIDERS.md)). They are charged.

## What is real and what is a test double

| Part | In tests |
|---|---|
| Server routes, engine, validation, board, GSAP, director, storage | real |
| AI model | **mock** (`ai/mock.ts`), refused in production unless `AVT_ALLOW_MOCK=1`, with a visible banner |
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
