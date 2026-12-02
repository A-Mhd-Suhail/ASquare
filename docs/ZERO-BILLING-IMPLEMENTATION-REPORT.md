# Zero-billing implementation report

Date: 3 December 2026. Goal: the app spends nothing, and a used-up free allowance pauses the service instead
of charging. This report separates what is **built and tested in code** from what only **you can check in each
provider's dashboard**. Read section 18 and 19 first: the app cannot see any provider's billing settings, so
zero rupees **cannot be promised from code alone**.

## Verdict

- **Code:** done and tested. With `ZERO_BILLING_MODE` on, nothing that is not shown to be free can be called.
- **Provider accounts:** **not verified.** No dashboard was opened and no billing setting was read. This is the
  one thing that decides whether a charge is possible at all, so it is listed as a **zero-billing blocker until
  you confirm it** (section 19).

## 1. Connected services (found in the code)

| Service | Used for | Connected? | Zero-billing treatment |
|---|---|---|---|
| Groq | Teaching, listening; optional voice and photo reading | Yes (main teacher) | Teaching and listening models allowed; voice and photo reading blocked |
| Google Gemini | Optional teaching, listening, speaking | Key present, **blocked for children** by its own approvals | Teaching models on the free list only; listening and speaking blocked |
| Anthropic Claude | Optional backup | Off by default | Blocked (paid) |
| Sarvam, Azure Speech | Optional voices | Off by default | Blocked (promotional credits / cannot prove free resource) |
| Any "OpenAI compatible" server | Your own server | Off by default | Allowed only on your own network |
| Supabase | Parent sign-in, saved lessons | Optional | Free plan; see section 3 |
| Vercel | Hosting | Where you deploy | Hobby plan; see section 3 |
| Not present | LiveKit, email, analytics, error monitoring, Supabase Storage, Realtime, Edge Functions, cron jobs, image generation, CDN beyond the host | Searched in code, packages and config: none | Nothing to block |

Fonts are bundled with the app, so no font service is called. Books you upload are saved on the server's own
disk, not in Supabase Storage.

## 2. The policy (one switch)

`ZERO_BILLING_MODE` in [policy.ts](../src/lib/providers/policy.ts). **On by default on a live server**
(`NODE_ENV=production`); off in development and tests unless set. The setting always wins. Your `.env.local`
now says `ZERO_BILLING_MODE=true`.

The prompt listed seven settings. Only these exist, because only these change behaviour:

| Asked for | What was done |
|---|---|
| `ZERO_BILLING_MODE` | Built. The single master switch. |
| `ALLOW_PROMOTIONAL_CREDITS` | Built. Default off: credits that end in charges are refused. |
| `FREE_TIER_ONLY` | Already existed as `GROQ_FREE_TIER_ONLY` and `GEMINI_FREE_TIER_ONLY`; zero-billing mode now implies them. |
| `PAID_USAGE_ENABLED`, `ALLOW_BILLABLE_FALLBACK`, `HARD_STOP_ON_UNKNOWN_COST`, `AUTO_UPGRADE_ENABLED` | **Not created.** The app has no code that upgrades or pays, paid providers are blocked outright in this mode, and unknown cost always fails closed. An unused setting would only look like protection. |

## 3. Free-tier terms (official pages, read 3 December 2026)

Distinguish **Free Tier** from trial credits: only a permanent free tier is allowed. "Verified" below means the
provider's own page said it, not that an account was inspected.

| Service | What the page says | Limit behaviour | Reset |
|---|---|---|---|
| **Groq** [rate limits](https://console.groq.com/docs/rate-limits), [billing FAQ](https://console.groq.com/docs/billing-faqs) | Upgrading from Free to Developer "needs a valid payment method". Table for `openai/gpt-oss-120b`/`20b`: 30 requests/min, 1,000/day, 8,000 tokens/min, 200,000/day; whisper models 20/min, 2,000/day; Orpheus voice 10/min, **100/day**. **The table is labelled the Developer plan's base limits; the Free plan's own numbers are not stated.** | Over a limit: HTTP 429. Whether a Free account can ever be charged: **not stated as a flat rule**; charges follow an upgrade. | **Not stated.** The app uses Groq's `retry-after`, else rechecks after one hour. |
| **Google Gemini** [rate limits](https://ai.google.dev/gemini-api/docs/rate-limits) (read 2 Dec) | Free tier per project; text models' numbers are only in AI Studio. Free-plan content may be used by Google. Terms forbid use for under-18s. | 429 at the limit; no charge without billing | Midnight Pacific |
| **Supabase Free** [cost control](https://supabase.com/docs/guides/platform/cost-control), [pricing](https://supabase.com/pricing) | 500 MB database, 5 GB egress, 50,000 monthly sign-ins, 2 active projects. | "You will not be charged while using the Free Plan." What a Free project does at a limit: **not stated.** Projects **pause after 1 week of inactivity.** Automatic backups **not included.** The spend cap is Pro-only. | Monthly |
| **Vercel Hobby** [plan](https://vercel.com/docs/plans/hobby), [limits](https://vercel.com/docs/limits) | 100 GB transfer, 1,000,000 function calls a month, 5-minute functions, 100 deployments a day. | **Not billed**: past a limit, "wait until 30 days have passed". Spend Management is Pro-only. "Free forever" and "non-commercial only": **not stated** on those pages. | 30 days |

**Classified UNKNOWN and blocked:** Groq voice (Orpheus) and photo reading, Gemini listening and speaking, Azure
Speech, Sarvam credits, and Anthropic (paid).

## 4. The allowlist (enforced on the server)

[zero-billing.ts](../src/lib/providers/zero-billing.ts) lists each service, feature, exact model ids, cost class,
whether it stops at the limit, the known allowance, the reset, the date read and the source.

**Allowed now:** Groq `openai/gpt-oss-120b`, `openai/gpt-oss-20b` (teaching), `whisper-large-v3-turbo`,
`whisper-large-v3` (listening); Gemini `gemini-3.1-flash-lite`, `gemini-3.5-flash-lite`, `gemini-3.8-flash`,
`gemini-3.6-flash` (teaching, still blocked for children by the Gemini approvals); your own network.

It is applied in [config.ts](../src/lib/server/config.ts) to the main teacher, each parent-chosen teacher,
Gemini's standby model, the Claude backup, listening and speaking (including Groq's second listening model) and
photo reading, and again where a standby model is chosen. A provider name the app does not know is rejected
("not supported"). Nothing is decided in the browser.

**What your real `.env.local` resolves to** (checked with the live code, no secrets printed): Groq teaching and
Groq listening in use; Gemini teaching blocked (Google free-plan privacy rule and no spending approval); Groq
voice, photo reading, Claude, Azure, Sarvam and Gemini speech all blocked.

## 5. Quota management and safety reserve

Already in the app and kept: a spending ledger, per-minute, per-session, per-child and per-day request limits,
speech minutes and characters, and a limit on simultaneous calls. In free mode the ceilings are the lower of your
setting and Groq's published base limits (1,000 requests a day, 30 a minute) and today's defaults are far
below them (300 a day, 12 a minute, 60 per child). Reservations are made one at a time inside the ledger, so many
students at once cannot overshoot: **12 simultaneous students against a limit of 5 let in exactly 5** (new test).
The app's count is an estimate, not Groq's; Groq's dashboard is the authority. Groq's real free-plan numbers
could not be confirmed, so the safe defaults above are a guess kept well under the base limits, not a measurement.

## 6. Pause and resume

- On a quota-exhausted reply the service stops being called, with no retries, no escalation to another model and
  no duplicate sends (a pause is recorded per provider and account).
- A fallback is used only for an outage, never to get round a limit (existing behaviour, tested).
- **Changed:** the pause used to end at Pacific midnight for **every** provider. That time is documented only for
  Google. Now: Gemini rests until Pacific midnight; anyone else rests for the time they send in `retry-after`
  (between 1 minute and 24 hours), or one hour if they sent none, and then **one** real request rechecks. No
  background polling, no guessed schedule. Groq's daily-limit reply now carries its retry-after.
- **Child's message** (now): "Your AI teacher is paused for now because today's free usage limit has been
  reached. Your lesson is saved. … the teacher will be back when the free limit resets." No provider names or codes.
- Built-in lessons (letters, numbers, sums, shapes, fractions) keep working while the AI is paused.
- Resume is gradual: the first request after the rest is a single recheck; the app does not queue and replay
  questions, the child asks again.

## 7. Safe fallback
Groq's second model (`gpt-oss-20b`) is used only after an outage, only if it is on the list, and never if it is not.
A Gemini student's standby is another listed Gemini model. A Gemini child can move to Groq only when the parent
also allowed Groq. Claude is blocked in this mode even with every switch on. No account or project is ever switched.

## 8. Secrets
Covered by the security audit: none in tracked files, Git history or browser bundles; see
[SECURITY-AUDIT-REPORT.md](SECURITY-AUDIT-REPORT.md). Provider keys are read on the server only. No `NEXT_PUBLIC_`
variable holds a key. Nothing was rotated.

## 9. Database and storage
- **New:** uploaded books now have a total ceiling (`MATERIALS_MAX_TOTAL_MB`, default 200 MB). Past it, new uploads
  are refused with "The shelf for books is full for now…" (HTTP 507) and nothing is stored. Tested.
- Existing: 15 MB per file, 20 books per child, PDF/JPG/PNG only, and the file contents are checked rather than the name.
- Supabase: the app uses only Auth and tables. Free plan has no overage charge. **Open:** a Free project pauses
  after a week without use and has no automatic backups; a restore plan is yours to set up.

## 10. Hosting
No `vercel.json`, no cron jobs, no scheduled work in server code (tested). Hobby is capped, not billed. Domains and
any other subscription are separate costs that this app cannot see.

## 11. Dashboard
Admin → Usage → **Free-tier status** ([Usage.tsx](../src/components/parent/Usage.tsx), data from
`/api/admin/usage`): the mode, each service's models, whether it is in use or blocked and why, the provider's
published allowance with its source and date read, and when it resets; Supabase and Vercel notes; and a box that says
**billing is unverified**. It shows no fabricated numbers; usage figures remain the server's own count and are
labelled so. It does not show remaining quota, because these providers do not report it to the app.

## 12. Tests (scenarios from the prompt)

| # | Scenario | Result |
|---|---|---|
| 1 | Primary model reaches free quota | Calls stop at once: existing `resilience.test.ts` (quota protection) |
| 2 | Free fallback available | Used only if listed and only for outages; unlisted fallback returns none (new) |
| 3 | Every approved model exhausted | AI paused, lessons continue, message shown (existing, text updated) |
| 4 | Storage ceiling | Upload refused, 507 `storage_full` (new) |
| 5 | Host allowance reached | App starts nothing paid: no cron, no timers, no upgrade code (new static test). Behaviour at a real Vercel limit **not testable here**. |
| 6 | HTTP 429 | No repeated retries, no fallback (existing) |
| 7 | HTTP 503 | Bounded retries (existing) |
| 8 | Price/model unknown | Blocked (new) |
| 9 | Simultaneous students | 12 asks, limit 5: exactly 5 admitted (new) |
| 10 | Quota resets | New reset rule tested; the first request after a pause is a single recheck |
| 11 | Unknown provider | Rejected; outside-network server blocked (new) |
| 12 | Background job calls a billable service | No jobs exist (new); paid backup blocked even with all switches (new) |

Each new test was shown to fail with its protection removed (9 failures) and pass with it restored.
Unit tests: 1006 passed. Type check and lint clean. End-to-end: see section 20.

## 13. Live requests and costs in this task
**None.** No real Groq or Gemini request was made for this work; official pages were read through a web fetcher.
Earlier tasks in this session made a small number of live Groq requests (dozens, not hundreds). Their real cost is
**not verified**: it should be ₹0 on a Free plan and can be confirmed on Groq's usage page.

## 14. Blocked because cost is unproven
Groq voice and photo reading (the written-work camera check therefore stays off in this mode), Gemini listening and
speaking, Azure, Sarvam, Anthropic. To enable one later, show from the provider's page that it is free, add an entry
to the allowlist with the source, and add a test.

## 15. Remaining risks
1. Groq's Free-plan limits and reset are not published on the pages read; the safe defaults are estimates.
2. A Groq Free account "can never be charged" is **implied** (charges follow an upgrade with a payment method) but
   **not stated as a rule**. It must be checked in the console.
3. The in-memory attempt and minute counters restart with the server; on a multi-copy host each counts separately.
4. Supabase pauses idle Free projects and has no backups.
5. Vercel's Hobby terms about commercial use were not on the pages read.
6. Domain names and any other subscriptions are outside this app.

## 16–17. What is what

| | |
|---|---|
| Code implemented | allowlist, central switch, wiring, reset rule, child message, storage ceiling, dashboard, tests |
| Tests passed | section 12 |
| Provider dashboard verified | **none** |
| Billing disabled and verified | **no** |
| Free-tier eligibility verified from official pages | Groq (partly: Free limits unstated), Gemini (as of 2 Dec), Supabase Free, Vercel Hobby |
| Not accessible or not verified | every account's plan, payment method, billing and quota |

## 18. Unverified account settings (zero-billing blockers)
Groq plan and whether a payment method is on the account; the Google Cloud project behind the Gemini key and
whether billing is on; the Supabase plan; the Vercel plan; any domain or other recurring subscription.

## 19. Do these yourself in the dashboards
1. **Groq console → Billing/Settings:** confirm the plan is **Free** and that **no payment method** is saved. If
   one is saved, remove it or do not rely on this report. Check **Limits** for your real numbers and tell me, so
   the defaults can be set from fact.
2. **Google AI Studio / Cloud:** confirm the project behind the Gemini key has **no billing account linked**
   (or delete the key; Gemini is blocked for children anyway).
3. **Supabase:** confirm the organisation plan is **Free**; consider turning on a manual backup habit.
4. **Vercel:** confirm the plan is **Hobby**.
5. Set `APP_ACCESS_CODE`, `ADMIN_PASSCODE`, `APP_SECRET` on the live server (see the security remediation plan).
6. A billing **alert** is not a cap. Only "no payment method" (Groq), "no billing account" (Google), Supabase Free
   and Vercel Hobby are caps in practice.

## 20. End-to-end result
Full browser suite on a fresh build: 124 passed, 2 skipped, 1 failed. The one failure was a test still expecting
the old child message ("all the questions she can for today"); the app correctly showed the new wording. The test
was updated and the whole Gemini group rerun: 9 of 9 passed. That makes 125 passed and 2 skipped (speech recognition
does not exist in the WebKit and phone browsers), but it was **not one single uninterrupted run**: the one test was
rerun on its own after the fix. The test servers run with `ZERO_BILLING_MODE=false` because they imitate paid
providers; zero-billing behaviour is covered by the unit tests and by the check of your real configuration above.
