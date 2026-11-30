# Deployment

**Nothing has been deployed, and the Dockerfile has not been built** (Docker is not installed on the build computer).

## Recommended shape for about 10 students a day

One small Node server (a container host such as Render, Railway or Fly.io, or a small VPS) with:

- one instance only (usage limits are counted in one process),
- a persistent, backed up disk for `AVT_DATA_DIR`, otherwise spending and permission records reset on each restart,
- HTTPS (browsers allow the microphone only on HTTPS or localhost).

Serverless hosting is not suitable as it stands: it has no durable disk and runs many instances. Moving the ledger into the database would be needed first.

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

## Settings before going online

| Setting | Why |
|---|---|
| Provider, key, switch and approvals | only after the steps in [AI-PROVIDERS.md](AI-PROVIDERS.md) and [API-KEY-SETUP.md](API-KEY-SETUP.md) |
| `APP_ACCESS_CODE` or Supabase | otherwise the AI stays closed |
| `ADMIN_PASSCODE`, `APP_SECRET` | usage page and signed cookies, long random values |
| `TRUST_PROXY=1` | only behind a proxy that sets `X-Forwarded-For`; without it, code attempt limits are shared by everyone |
| `AVT_DATA_DIR` | a full path on the persistent disk |
| `DATA_RETENTION_DAYS` | how long the permission and use log is kept, at least 365 |
| `LIMIT_*` | spending protection |

Never set `AI_PRIMARY_PROVIDER=mock`, `AVT_ALLOW_MOCK`, or any `*_BASE_URL` pointing at a test imitation on a real server. Apply both database migrations.

## Checklist

1. `npm run check`, `npm run test:db`, `npm run test:e2e` pass.
2. `npm run check:production` has no failure. It checks codes, redirects, tracked secret files and secrets in browser files. It does **not** check that the app is lawful for children.
3. `/api/status` reports `mock: false`, the right model, and access protection.
4. Run `npm run test:live:providers`, and try voice on the actual tablets or phones.
5. Back up the data disk and the database.
6. Settle the legal points in [KNOWN-LIMITATIONS.md](KNOWN-LIMITATIONS.md) before offering it to other families.
