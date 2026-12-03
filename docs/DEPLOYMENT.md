# Deployment

**Nothing has been deployed, and the Dockerfile has not been built.** Hosting on Vercel: see [VERCEL_PRODUCTION_DEPLOYMENT.md](VERCEL_PRODUCTION_DEPLOYMENT.md). (Docker is not installed on the build computer).

## Recommended shape for about 10 students a day

One small Node server (a container host such as Render, Railway or Fly.io, or a small VPS) with:

- one instance only (usage limits are counted in one process),
- a persistent, backed up disk for `AVT_DATA_DIR`, otherwise spending and permission records reset on each restart,
- HTTPS (browsers allow the microphone only on HTTPS or localhost).

Serverless hosting (Vercel) is supported when `AVT_STATE_STORE=supabase`: records then live in the database. See [VERCEL_PRODUCTION_DEPLOYMENT.md](VERCEL_PRODUCTION_DEPLOYMENT.md).

Check current prices and the data location with the host you choose.

## Plain Node

```bash
npm ci
```

```bash
npm run build
```

```bash
npm start
```

`npm start` listens on port 3000 on all network interfaces. Put it behind your host's HTTPS proxy.

## Docker

```bash
docker build -t ai-visual-teacher .
```

```bash
docker run -p 3000:3000 -v avt-data:/data --env-file .env.production ai-visual-teacher
```

The Dockerfile's health check calls `GET /api/health` every 30 seconds. See [Health check](#health-check).

## Settings before going online

| Setting | Why |
|---|---|
| `AI_PRIMARY_PROVIDER=groq` (default), `GROQ_API_KEY`, `GROQ_CHILD_APP_APPROVED=true` with `GROQ_CHILD_USE_REVIEW` (at least 12 characters), `groq` in `PRIVACY_APPROVED_PROVIDERS` and `PAID_APPROVED_PROVIDERS` | Groq sends nothing until all of these are set. Steps in [API-KEY-SETUP.md](API-KEY-SETUP.md), approvals in [AI-PROVIDERS.md](AI-PROVIDERS.md) |
| `STT_PROVIDER=groq` (default), `GROQ_STT_MODEL`, `GROQ_STT_ACCURACY_MODEL`, `GROQ_STT_ACCURACY_LANGUAGES` | Listening. The accurate model is used only for the languages named |
| `TTS_PROVIDER` (empty), `GROQ_TTS_ENABLED=false` | Speaking uses the device voice. Groq's English voice is a preview model: switch it on only after checking it. `npm run check:production` warns when it is on |
| `GROQ_MAX_COMPLETION_TOKENS` | The most Groq may write in one answer. Default 4096 |
| `APP_ACCESS_CODE` or Supabase | otherwise the AI stays closed |
| `ADMIN_PASSCODE`, `APP_SECRET` | usage page and signed cookies, long random values |
| `TRUST_PROXY=1` | only behind a proxy that sets `X-Forwarded-For`; without it, code attempt limits are shared by everyone |
| `AVT_DATA_DIR` | a full path on the persistent disk |
| `DATA_RETENTION_DAYS` | how long the permission and use log is kept, at least 365 |
| `LIMIT_*` | spending protection: `LIMIT_DAILY_USD` (default 1), `LIMIT_MONTHLY_USD` (default 15), and the request, minute, student and speech limits. See the README |

Never set `AI_PRIMARY_PROVIDER=mock`, `AVT_ALLOW_MOCK`, or any `*_BASE_URL` (including `GROQ_BASE_URL`) pointing at a test imitation on a real server. Apply both database migrations.

## Health check

`GET /api/health` returns `{"status":"ok"}` with HTTP 200 when the data directory can be written and the usage records can be read. It returns `{"status":"unavailable"}` with HTTP 503 otherwise. It says nothing about the settings. The Dockerfile's `HEALTHCHECK` uses it.

## Start-up and error logging

- **Start-up:** the server logs one line each for teaching, speech to text and text to speech. Each says whether the service is on, names any missing settings, and gives the number of approvals still needed. It prints setting names only, never a key or a value.
- **Errors:** a failed request is logged as one JSON line with the event, method, path (without the query string), route, kind and error name. Query strings, headers and messages are not logged, because they may hold a child's words.

## Checklist

1. `npm run check`, `npm run test:db`, `npm run test:e2e` pass.
2. `npm run check:production` has no failure. It sends nothing. It checks codes, redirects, tracked secret files and secrets in browser files. It does **not** check that the app is lawful for children.
3. `/api/status` reports `mock: false`, the right model, and access protection. `/api/health` returns `ok`.
4. Run `npm run test:live:providers` (charged), and `GROQ_LIVE_TEST=1 npm run test:live:groq` if you want the Groq check (charged). Try voice on the actual tablets or phones.
5. Back up the data disk and the database.
6. Settle the legal points in [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) before offering it to other families.
