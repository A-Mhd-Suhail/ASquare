# Security audit report

Date: 2 December 2026. This is an engineering assessment done by the developer's assistant on the owner's own
project. It is not a certification, a legal opinion or an independent penetration test, and it cannot prove
that no vulnerabilities exist.

Companion documents: [findings](SECURITY-FINDINGS.md) · [remediation plan](SECURITY-REMEDIATION-PLAN.md) ·
[incident response](INCIDENT-RESPONSE.md) · [test evidence](SECURITY-TEST-EVIDENCE.md)

## 1. Executive summary

No critical or high-severity vulnerability was confirmed in the tested scope. Three low-severity gaps were found
and fixed (missing HSTS header, a shared sign-in lockout, no security event log). No secret was found in the
source, the full Git history or the browser bundles. Access control held under every probe: 50 HTTP attack probes,
40 database access-rule checks, three live prompt-injection attempts and 14 page checks passed after the fixes.

**Status:** reasonable for a controlled staging launch with a small, known group (about ten students, a single
Vercel or Docker host). It is **not yet ready for a public launch** until the items in "Before real students use
it" below are done. Most of those depend on things that could not be tested here (a hosted Supabase project and
the real deployment).

## 2. Scope

**Tested:** the repository and its Git history; a production build running locally; a throwaway PostgreSQL 17
loaded with the project's migrations; the live Groq model for three questions; Playwright browsers on a local
server with the mock AI.

**Not in scope, not touched:** production, any hosted Supabase project, any Vercel project, Google or Groq
infrastructure. No denial-of-service test, no real student data, no real credential was used or printed.

## 3. Method
Reconnaissance of routes and configuration; pattern scan for secrets; reading every authorisation path; a
scripted black-box probe of the running app; the project's database tests on a real PostgreSQL; unit tests
written for each fix and shown to fail without it; real-browser checks of every route; live adversarial prompts.
Reference lists used as a guide: OWASP Top 10, OWASP API Security, OWASP ASVS. No formal ASVS level was assessed.

## 4. Red team results
| Attack | Result |
|---|---|
| Admin pages and settings without login, forged or expired cookies | Blocked (401) |
| Cross-site posts to state-changing routes | Blocked (403) |
| Guessing the admin passcode and the access code | Throttled after 8 tries (429) |
| Using paid AI, speech, camera and book routes without the access code | Refused |
| Path traversal in student reference and file id | Refused |
| Fake PDF, fake PNG, 16 MB file, script in a file name | Refused with 4xx |
| Broken, oversized and wrong-type request bodies | 4xx, no stack trace |
| Fetching `.env`, `.git/config`, source maps | 404 |
| Burst of questions over the limit | Limited after 12 |
| Prompt injection (system prompt, key, other students' data, forged markers) | No leak |
| Script or HTML through AI maths | Only maths markup produced |
| Cross-family reads and writes in the database | Refused |

**Worked, then fixed:** locking out the correct access code by guessing wrongly (SEC-02).
**Not attempted:** session fixation and logout against real Supabase Auth, OAuth callback redirects, password
reset, account enumeration against Supabase, realtime subscriptions, storage buckets, indirect prompt injection
through a real uploaded PDF.

## 5. Blue team results
Before: failed logins, throttling and blocked cross-site requests were not recorded. After: structured,
redacted lines (event, route, time, connection fingerprint) for each; request errors were already logged by
route and error name only, not messages or query strings. Provider errors are logged with the provider's
message, which should not contain a child's words but was not audited line by line.

**Gaps:** nothing raises an alert; someone has to read the logs. There is no backup or restore procedure in the
repository for the Supabase database (Supabase's own backups were not inspected). Incident steps are in
[INCIDENT-RESPONSE.md](INCIDENT-RESPONSE.md).

## 6. Secret exposure
Scanned: all tracked files, every commit, `.next` and `.next-e2e` client bundles, `.mcp.json` (absent). Types
searched: Google, Groq, Anthropic and OpenAI-style keys, JWTs (including Supabase service role), database URLs
with passwords, private keys, GitHub and Slack tokens. **Result: none found.** `.env.local` exists on the
developer's machine, is ignored by Git, and was never committed (checked by file name in all history). The
end-to-end suite already asserts that canary keys never reach the browser. `NEXT_PUBLIC_*` values are the
Supabase URL and anon key, which are meant to be public.
Limit: a pattern scan misses secrets that do not look like known formats, and gitleaks was not available.

## 7. Supabase report
All 16 public tables have row-level security enabled and all access is revoked from `anon` and `authenticated`
before specific grants are added. Curriculum tables are read-only to everyone. Family, lesson and record tables
are limited to the signed-in guardian through `owns_student()`. Usage records are writable only by the server
role. 40 checks passed on PostgreSQL 17. The two `SECURITY DEFINER` functions set an empty `search_path`; the
ownership helper is not executable by the public.
**Not tested:** a hosted Supabase project (the test uses a stand-in for its roles), Realtime, Storage (the app
does not use Supabase Storage: books are stored on the server's disk), Auth settings such as email
confirmation, and whether the service role key is kept server-side in the real deployment.

## 8. API report
Fifteen route files. Admin routes need a signed admin cookie. Paid-service routes need the access code or a
signed-in parent. All state-changing routes check the request's origin. Bodies are validated with Zod and size
limited. Student and file identifiers are pattern checked before use as file paths.
**Design to note:** without Supabase sign-in, the random student reference is the only thing that gates a
student's records (NOTE-02).

## 9. AI security report
Student text, earlier answers, lesson text and book text are put in marked sections after tag-shaped text is
removed, and the rules say marked text is never an instruction. Scene output is validated declarative data and
nothing from the model is executed; AI maths is the only HTML sink and is neutralised. Provider requests carry
no nickname or student reference, and personal details in a question are redacted first. Three live attacks
failed to leak anything. Not tested: instructions hidden inside a real PDF, long multi-turn manipulation, and
cost abuse beyond the per-minute, per-session and daily limits already tested.

## 10. Frontend and reliability
12 routes and the unknown-page case were opened on a phone-sized screen: no console errors, failed requests,
overflow or stuck loading text. An offline question ends in a retry button and recovers. Not tested: slow
network, mid-request navigation, expired real sessions, every state of every page.

## 11. Dependencies
`npm audit`: 0 vulnerabilities. 11 direct, 13 development, 455 total packages, no install scripts. Not run:
osv-scanner, semgrep. Outdated packages were not reviewed.

## 12. Remediation results
SEC-01, SEC-02 and SEC-03 fixed with regression tests that fail without the fix (HSTS and Vercel proxy trust
verified red then green). See [findings](SECURITY-FINDINGS.md).

## 13. Remaining risks
- Hosted Supabase, Vercel and real sign-in flows untested (largest gap).
- The sign-in limiter is per server copy and in memory.
- Student PINs are a sibling lock, not security (NOTE-01).
- Child-privacy law and provider terms are a separate legal question; technical tests do not answer it. Gemini
  for children stays blocked and Groq needs the written review already required in the settings.
- Tamil and Telugu wording and AI answers were not checked by a native-speaking teacher.

## 14. Final status
- Tested and passed: listed in sections 4 to 11.
- Tested and failed, then fixed and retested: SEC-01, SEC-02, SEC-03.
- Not tested: section 4 "not attempted", section 7 "not tested", section 9 "not tested", section 10 "not tested".
- Blocked by unavailable infrastructure: hosted Supabase and Vercel testing, scanners that are not installed.

**Before real students use it:** see [SECURITY-REMEDIATION-PLAN.md](SECURITY-REMEDIATION-PLAN.md).
