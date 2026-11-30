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
- `test:e2e` needs Playwright browsers (`npx playwright install` on a new computer). It builds into `.next-e2e` and starts five app servers (ports 3201 to 3203, 3205, 3206) and two local imitations: Gemini (3299), and a chat and speech server (3298). Every provider setting is overridden, so keys in `.env.local` are never used.
- `test:live:providers` and `test:live` are the only suites that contact real services. They skip anything that is not configured **and approved** (see [AI-PROVIDERS.md](AI-PROVIDERS.md)). They are charged.

## What is real and what is a test double

| Part | In tests |
|---|---|
| Server routes, engine, validation, board, GSAP, director, storage | real |
| AI model | **mock** (`ai/mock.ts`), refused in production unless `AVT_ALLOW_MOCK=1`, with a visible banner |
| Teaching and speech adapters (Anthropic, Gemini, Azure, Sarvam, OpenAI compatible) | real code against local imitation servers |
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
