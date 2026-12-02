# Security remediation plan

What to do next, most important first. Items marked **you** need a person with access to the real accounts;
nothing here was done to production.

## Done in this audit
| Item | Where |
|---|---|
| HSTS header | `next.config.ts` |
| Proxy address trusted automatically on Vercel | `src/lib/server/config.ts` |
| Redacted security event log | `src/lib/server/security-log.ts`, used by `/api/access` and `/api/admin/session` |
| Regression tests | `tests/unit/security.test.ts`, `tests/e2e/pages.spec.ts` |
| Repeatable attack probe, localhost only | `scripts/security-probe.mjs` |

## Before real students use it
1. **you: Set these on the real server.** `APP_ACCESS_CODE`, `ADMIN_PASSCODE` (long, not reused), `APP_SECRET` (random, 32+ characters), `TRUST_PROXY=1` if not on Vercel and behind a proxy that sets `X-Forwarded-For`. Leave `ALLOW_ANONYMOUS_AI` empty.
2. **you: Test the real Supabase project once**, the way this audit tested the stand-in: two test parents, each with a child, confirm neither can read the other's rows through the project's API with the anon key. Confirm the service role key exists only in server environment variables. Confirm email confirmation and password rules in Auth settings.
3. **you: Check the Vercel project.** Production environment variables are set only for Production, preview deployments are protected, and no secret is a `NEXT_PUBLIC_` variable.
4. **you: Rotate any key that was ever pasted into a chat, screenshot or message**, including the Groq and Gemini keys, as a cheap precaution. This audit did not find a leak; rotation is about unknown exposure.
5. **you: Written review of Groq's terms for children's data**, as the settings already require. Keep Gemini blocked for children.
6. **you: Ask a Tamil and a Telugu speaking teacher to read a sample of lessons and the new screen wording.**

## Soon after
7. Install gitleaks and osv-scanner and run them in the build (`gitleaks detect` and `osv-scanner -r .`); add `npm audit --omit=dev` to `npm run check`.
8. Move the sign-in attempt counter out of memory (for example a table in the existing database) if the app will run on more than one server copy.
9. Add an alert: read the `"event":"security"` lines in the host's log service and notify on, for example, more than 10 `*_failed` or any `*_throttled` in ten minutes.
10. Write down the backup and restore steps for the Supabase database and test one restore.
11. Test an uploaded PDF that carries hidden instructions, against the live model, and add the result to the evidence.

## Later
12. Consider an account-based student login on the server instead of the device PIN, if students will share devices outside the family.
13. Run OWASP ZAP in passive mode against a staging deployment.
14. Review again after any change to uploads, providers or the database schema.
