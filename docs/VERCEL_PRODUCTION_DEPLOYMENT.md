# NEBULA AI Teacher: Vercel production deployment

**Status: READY WITH MANUAL CONFIGURATION. No deployment has been made.** Nothing in this repository has been pushed, committed or deployed to Vercel. Every item marked NOT VERIFIED needs the real production accounts, which this preparation did not have and did not use.

## A. Project readiness

| Item | Value |
|---|---|
| Framework | Next.js `^16.4.6`, App Router, React 19, TypeScript |
| Node.js | `engines.node >=22.12.0`. In Vercel, Project Settings, Node.js Version: choose 24.x (or 22.x) |
| Package manager | npm (`package-lock.json`). Vercel runs `npm install` |
| Build command | `next build` (the `npm run build` script, Vercel's default for Next.js) |
| Output | Default. No `output`, `vercel.json`, `middleware` or `proxy` file is needed or present |
| Runtime | Every route handler uses the default **Node.js** runtime. None is Edge. Nothing needs a native module on the server |
| Function duration | `maxDuration` is set only on `/api/teach` (120 s), `/api/tests/paper` (120 s), `/api/tests/mark` (120 s), `/api/materials` (300 s) and `/api/work` (300 s). Vercel's documented maximum for Hobby with Fluid compute is 300 s, so no value exceeds a plan limit ([Vercel duration docs](https://vercel.com/docs/functions/configuring-functions/duration)) |
| Request size | Vercel refuses request bodies over 4.5 MB ([Vercel limits](https://vercel.com/docs/errors/FUNCTION_PAYLOAD_TOO_LARGE)). On Vercel (`VERCEL=1`) the app now limits recordings, photos and book uploads to about 4.3 MB itself and says so |

### What was changed to make this deployable

The app was built for one server with a disk. Vercel has no durable disk and runs many instances, so three kinds of record could not be kept as files:

| Record | Before | Now on Vercel |
|---|---|---|
| Usage counts and spending limits (the "ledger") | `.data/usage.json` | Supabase table `public.server_documents` |
| Parents' agreement and the processing log | `.data/consent.json` | same table |
| Words read from uploaded books | `.data/materials/` | same table |

* Selected by `AVT_STATE_STORE`: `file` (default on your own computer and Docker) or `supabase` (default when `VERCEL=1`).
* Each change names the version it read, so two instances changing the same record cannot overwrite each other. The loser reads again and repeats. This is tested (`tests/unit/server-documents.test.ts`) with many simultaneous writers and two ledgers sharing one table, and the table's access rules are tested on PostgreSQL 17 (`npm run test:db`, 52 checks).
* If the database is chosen but not set up, every use **fails closed**: `/api/health` returns 503 and AI, consent and book routes refuse. Nothing is skipped silently.
* Not moved, on purpose: the in-memory per-minute question counter, the concurrency "turn" queue and the code-guess limiter are per instance. They are only brakes. The money and daily limits, which matter, are in the database.

## B. Vercel setup

1. Push the repository to GitHub yourself (commands in the final report).
2. Vercel, Add New Project, import the repository.
3. Root Directory: the repository root (where `package.json` is). Framework Preset: Next.js (detected). Build and Install commands: leave default. Output Directory: leave default.
4. Production Branch: `main`.
5. Add the environment variables in section C **before the first deployment**. `NEXT_PUBLIC_*` values are compiled into the browser code and into the Content-Security-Policy, so they must exist at build time; changing them later needs a redeploy.
6. Do not enable Vercel add-ons or paid features for this app.

## C. Environment variables

Never put a secret in a `NEXT_PUBLIC_*` variable. In Vercel mark every secret as **Sensitive**. Values below are names only. `.env.example` lists every variable with a safe placeholder; the check `npm run check:production` prints only names.

### 1. Public configuration (visible in the browser)

| Name | Required | Where to get it |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes (Production, Preview) | Supabase, Project Settings, API, Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Supabase, Project Settings, API, anon (public) key. Protected by Row Level Security |

### 2. Server-side secrets

| Name | Required | Notes |
|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | **Yes on Vercel** | Server only. Bypasses Row Level Security by design; used only by `src/lib/server`. Without it the server refuses to run (fail closed) |
| `APP_SECRET` | Yes | Random, at least 32 characters. Signs cookies |
| `ADMIN_PASSCODE` | Yes | At least 12 characters. Usage page and limits |
| `APP_ACCESS_CODE` | Optional | A family code. Not needed when parents sign in with Supabase |

### 3. Third-party provider credentials

| Name | Required | Notes |
|---|---|---|
| `GROQ_API_KEY` | Yes for the AI teacher and listening | https://console.groq.com. Keep the account on the free plan with no payment method |
| `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `AZURE_SPEECH_KEY`, `SARVAM_API_KEY`, `AI_API_KEY`, `STT_API_KEY`, `TTS_API_KEY` | No | Leave unset. Zero billing mode keeps them off |

### 4. Database configuration

`AVT_STATE_STORE` (optional on Vercel, defaults to `supabase`), `AVT_DATA_DIR` (ignored when the store is `supabase`), `DATA_RETENTION_DAYS` (default and minimum 365).

### 5. Authentication and access configuration

`ALLOW_ANONYMOUS_AI` (leave unset), `TRUST_PROXY` (not needed: the app trusts `X-Forwarded-For` automatically when `VERCEL=1`, which Vercel sets and overwrites itself).

### 6. Optional feature and policy configuration

| Name | Suggested production value |
|---|---|
| `GROQ_FREE_TIER_ONLY` | `true` |
| `GROQ_ACCOUNT_HOLDER_ADULT` | `true` only if the account holder is 18 or older |
| `GROQ_CHILD_APP_APPROVED`, `GROQ_CHILD_USE_REVIEW` | `true` and a written review (12+ characters) **only after you have made that review yourself** |
| `PRIVACY_APPROVED_PROVIDERS` | `groq` after you have reviewed how Groq handles children's data |
| `PAID_APPROVED_PROVIDERS` | leave empty to stay free-only (see `.env.example` for how free-tier-only mode treats this) |
| `ZERO_BILLING_MODE` | leave unset: it is ON on a live server |
| `AI_PRIMARY_PROVIDER`, `STT_PROVIDER` | `groq` (defaults) |
| `TTS_PROVIDER`, `GROQ_TTS_ENABLED` | leave empty / `false`: the teacher is heard through the device's voices |
| `LIMIT_*`, `AI_*`, `*_MAX_CONCURRENT`, `QUEUE_WAIT_MS`, `MATERIALS_MAX_TOTAL_MB`, model names | defaults are safe; see `.env.example` |

Never set on a live site: `AI_PRIMARY_PROVIDER=mock`, `AVT_ALLOW_MOCK`, or any `*_BASE_URL`. `npm run check:production` fails when they are set.

## D. Supabase setup

1. Create a project (a region near your students).
2. SQL editor: run **every file in `supabase/migrations/` in name order** (`20261201...` through `20261206000000_server_state.sql`), then `supabase/seed.sql`. The earlier `docs/DATABASE.md` lists only the first file; the later four are also required (learner records, voices, teacher character, server records).
3. Authentication, URL Configuration: set **Site URL** to your production address (for example `https://your-project.vercel.app`) and add it to **Redirect URLs**. Sign-up sends a confirmation email whose link goes to the Site URL. Add your preview URL pattern only if you test sign-up on previews.
4. Authentication: require email confirmation. For a private deployment turn off public sign-ups after creating parent accounts.
5. **Google OAuth is not part of this app.** Sign-in is email and password (`signInWithPassword`, `signUp`). There is no OAuth callback route, so no Google provider or callback URL is configured or needed. NOT PRESENT, not failing.
6. Row Level Security stays on for every table. `public.server_documents` has RLS on and **no policy**, so browsers (anon and signed-in) cannot read or write it; only the service role can.
7. Realtime and Storage: not used by the app.

## E. Production testing after the first deployment

Run these yourself on the live address. Each needs production accounts and is NOT VERIFIED until you do.

1. `GET /api/health` returns `{"status":"ok"}` (proves the database is reachable and the service key works). `GET /api/status` shows the model, `mock:false` and access protection.
2. Authentication: sign up with a test email, confirm it, sign in, sign out.
3. Parent area: give permission for one child, reload, confirm it is still granted (this exercises `server_documents`).
4. AI teaching: ask one question in English, one in Tamil, one in Telugu. Expect a lesson on the board and the voice. This uses your free Groq quota.
5. Voice: allow the microphone, speak a question, check the transcript. Check on a real phone and a real tablet.
6. Learning Board and the selected teacher: open a lesson, confirm the teacher walks and points; change teacher in Settings.
7. Tests: finish one test, check the results and Review answers.
8. Security: `/api/admin/usage` without signing in returns 401; a request from another origin to `/api/teach` returns 403; the admin page works with the passcode.
9. Usage: after the AI question, open the admin usage page and confirm the count rose by one.

## F. Known limitations

* **Uploaded books (PDF) and the written-work photo check cannot be read on Vercel.** They are read by a small program built on a Mac (`scripts/reader`, Swift and Apple's Vision). Vercel runs Linux, so the app answers "reading files needs a Mac" and the child can type their steps instead. Features that need it: `/api/materials` upload, `/api/work` local reading, and tests made from a book. A Linux reader (for example an OCR library) was not written, because it needs a design decision on OCR quality for Tamil and Telugu. Groq's photo reading (`GROQ_VISION_ENABLED`) is off in zero-billing mode.
* The per-minute question limiter and the concurrency queue are per Vercel instance, so under heavy traffic more than the configured per-minute calls can reach the provider. Daily request, money and per-child limits are in the database and hold across instances. Under extreme simultaneous use the database retries a few times and may answer "storage is busy".
* Every question and spending record is a database read and write (about two round trips). This was not load tested against a real Supabase project.
* **Provider quotas:** when Groq's free allowance is used up, the app pauses that service with a clear message until the quota resets. It does not switch to a paid provider. It cannot see your provider account: keep the Groq account on the free plan with no card yourself.
* **Vercel plan:** check Vercel's current plan limits and terms of use for your use yourself; this document does not claim that hosting or AI usage is free.
* Streaming (`/api/teach`) runs as one function invocation and ends with the request. No background job is used. Long answers are bounded by the 120 s `maxDuration`.
* Tamil and Telugu text and speech recognition were checked with test doubles and the earlier language reports, not with a real Tamil or Telugu child, and the real browser voice differs by device.
* The app is not cleared for children's data law (consent verification, age check, a named contact). See `docs/KNOWN-LIMITATIONS.md`.
* No `vercel.json` is added: nothing needed one.

## G. Deployment and rollback

1. Deploy a **Preview** first (a branch). Add the same variables to Preview. Run section E on the preview.
2. Merge to `main` for Production. Vercel builds with `next build`; the build must pass.
3. Smoke tests: section E items 1, 3, 4, 8.
4. **Rollback:** Vercel, Deployments, pick the last good deployment, Promote to Production (or Instant Rollback). Records live in Supabase, so a rollback loses no usage or permission data. The migration `20261206000000_server_state.sql` only adds a table, so older code ignores it.
5. If `/api/health` is 503 after deploy: check `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, and that all six migration files were run.
