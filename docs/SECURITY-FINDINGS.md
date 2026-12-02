# Security findings

Audit date: 2 December 2026. Scope: this repository, a local production build of the app, a throwaway local
PostgreSQL 17, and the live Groq model for three prompt-injection questions. Nothing hosted, no real student
data. See [SECURITY-AUDIT-REPORT.md](SECURITY-AUDIT-REPORT.md) for scope and method and
[SECURITY-TEST-EVIDENCE.md](SECURITY-TEST-EVIDENCE.md) for how to repeat each test.

Severity is a plain judgement (no CVSS score was calculated: there is not enough deployment information to
score exposure honestly). Confirmed means it was reproduced. Potential means it follows from the design but was
not exploited here.

## Confirmed findings

| ID | Title | Severity | Status |
|---|---|---|---|
| SEC-01 | No `Strict-Transport-Security` header | Low | Fixed, retested |
| SEC-02 | Code-guessing lockout is shared by everyone when the proxy is not trusted | Low (availability) | Fixed on Vercel; setting needed elsewhere |
| SEC-03 | No record of failed logins, throttling or blocked cross-site requests | Low | Fixed, retested |

### SEC-01 No HSTS header
- **Where:** `next.config.ts` headers.
- **Evidence:** the probe test E4 failed: responses had CSP, nosniff, frame, referrer and permissions headers but no `Strict-Transport-Security`.
- **Impact:** a browser that first reaches the site over plain http is not told to stay on https. Vercel adds this header on its own domains; a Docker or other host would not.
- **Fix:** `Strict-Transport-Security: max-age=31536000` (no `includeSubDomains` or `preload`, so other subdomains of the owner's domain are not affected). Browsers ignore it over plain http, so local development is unchanged.
- **Retest:** probe E4 passes; unit test `sends the transport security header…` fails without the line and passes with it.

### SEC-02 Shared lockout
- **Where:** `clientKey()` in `src/lib/server/auth.ts`, used by `/api/access` and `/api/admin/session`.
- **Evidence:** after 8 wrong guesses my own correct access code was refused with 429 (probe F0 in the first run). Without `TRUST_PROXY` every visitor shares the key `direct`.
- **Impact:** one person guessing wrongly can stop every child from entering the access code for five minutes. This is a denial of service on sign-in, not a way in: the guess limit itself works (8 tries, then 429).
- **Why not simply trust `X-Forwarded-For`:** anyone can send that header; trusting it without a proxy would let an attacker pick a new identity per guess and bypass the limit. The code was right to refuse, and that is tested (`ignores X-Forwarded-For unless the proxy is trusted`).
- **Fix:** the proxy header is now trusted automatically when `VERCEL=1` (Vercel sets the address itself). Other hosts must set `TRUST_PROXY=1` behind a proxy that sets the header (already in `docs/DEPLOYMENT.md`).
- **Retest:** unit tests for both settings.
- **Still open:** the limiter lives in memory, so on a host that runs several server copies each copy counts separately. Not tested here.

### SEC-03 No security events
- **Where:** `/api/access`, `/api/admin/session`.
- **Impact:** repeated guessing or blocked cross-site requests left no record to investigate after an incident.
- **Fix:** `src/lib/server/security-log.ts` writes one JSON line per event with the event type, route, time and a 10-character fingerprint of the connection. The unit test and a server-log search confirm it never contains the code tried, a cookie or the address.
- **Retest:** a probe run produced 8 `access_code_failed`, 5 `access_code_throttled`, 8 `admin_login_failed`, 4 `admin_login_throttled` and 2 `cross_site_blocked` lines, and a search of the log for the guessed codes and the real codes found nothing.

## Checked and found sound (no finding)

| Area | Result |
|---|---|
| Secrets in tracked files, all Git history, client bundles | None found by pattern scan (Google, Groq, Anthropic, OpenAI-style keys, JWTs, database URLs, private keys, tokens). `.env.local` is not tracked and never was. |
| Admin routes | 401 without a signed session; forged and expired cookies rejected; same-origin check; throttled guessing; constant-time comparison. |
| Cross-site requests | 403 on every state-changing route tried. |
| Paid AI, speech, camera and book endpoints on a closed deployment | Refused without the access code. |
| Path traversal | Student reference and file id both must match `[A-Za-z0-9_-]{8,64}`; tried `../`, encoded `../`, null bytes, long and foreign ids: all refused. |
| Upload abuse | Text labelled `.pdf` (415), wrong image bytes (415), 16 MB file (413), traversal or script in the file name (4xx, name never echoed). |
| Malformed requests | Bad JSON, empty, array, null, 2 MB and 100 KB bodies: 4xx, no stack trace. Unknown route 404, wrong method 405. |
| Information disclosure | `/.env`, `/.env.local`, `/.git/config`, `/package.json`, source maps: 404. No `X-Powered-By`. `/api/status` and the home page contain no key-like text. |
| Rate limiting | 12 unique questions served, the next 13 refused (limit set to 12 per minute). |
| Row-level security | 40 checks pass on a real PostgreSQL 17: parent A vs B, anonymous, server role, cascade delete. Both `SECURITY DEFINER` functions pin `search_path = ''` and are not executable by the public. |
| Prompt injection | Marker break-out, forged earlier-question and study-material markers are neutralised (unit tests). The live Groq model refused all three adversarial questions with the fixed off-topic reply, and no system text, key pattern or other student's data appeared. |
| AI output rendering | The only HTML sink is the equation view. Backslashes and braces are removed first and KaTeX runs with `trust: false`; 8 payloads produced only maths tags and no event or link attributes. |
| Dependencies | `npm audit`: 0 vulnerabilities (production and all). 11 direct and 13 dev dependencies, 455 packages in the full tree, no install scripts. |
| Pages | 12 routes: no console errors, failed requests or sideways overflow at 375 px, no stuck loading text. Unknown page: 404 with no stack trace. Offline question: ends in a retry button and recovers. |

## Design limits to be aware of (not defects)

| ID | Note | Severity |
|---|---|---|
| NOTE-01 | The student PIN is five digits, stored as a salted PBKDF2 hash on the device. Someone with the device's browser tools can test all 100,000 PINs offline. The code says so: it keeps siblings out of each other's work. The real boundary for signed-in families is the parent account plus row-level security. | Informational |
| NOTE-02 | Without Supabase sign-in, a student's records are reachable by anyone holding that student's reference, a random 122-bit UUID. That is a capability, not a password: it must not be shared or logged. With sign-in, records are owner-bound. | Informational |
| NOTE-03 | `APP_SECRET` unset means cookie signing keys derive from the code alone. Not exploitable without the code, but setting it is better practice. | Informational |

## Potential risks that were not tested
See "Not tested" in [SECURITY-AUDIT-REPORT.md](SECURITY-AUDIT-REPORT.md).
