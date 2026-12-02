# Incident response guide

For the owner of AI Visual Teacher. Keep calm, write down times, and change only what each step says. Do not
delete accounts, data or logs while investigating: you will need them. Rotating a key breaks the app until the
new key is set, so do it deliberately, not by reflex.

Where the evidence is: the server's log (look for lines containing `"event":"security"` and `request_error`), the
hosting provider's deployment log, the Supabase dashboard logs, and the usage report in the Admin area.

## 1. A key may have been exposed (Groq, Gemini, Supabase, anything)
1. Find where: a public repository, a screenshot, a chat, a shared screen.
2. In the provider's dashboard, create a new key, put it in the server's environment, redeploy, then delete the old key. Order matters: new first, so the app keeps working.
3. Check the provider's usage page for calls you did not make.
4. If it was in Git history, rotating is what fixes it; rewriting history does not undo exposure.
5. Supabase service role key: rotate it and also check recent rows for changes you did not make.

## 2. A child's information may have been seen by the wrong person
1. Stop the spread: in Supabase, sign out that account's sessions; change the access code (`APP_ACCESS_CODE`), which signs everyone out.
2. Work out what: which child, which records (lessons, questions, test results, uploaded books, PIN hash).
3. Tell the child's parent plainly what happened and what you are doing. Check with a lawyer about any duty to report under India's data protection law; this guide cannot answer that.
4. Fix the cause before restoring access.

## 3. Suspicious sign-in activity
Look for repeated `access_code_failed`, `admin_login_failed` or any `*_throttled` events from the same `who` value.
Throttling already slows guessing. If the admin passcode may be known: change `ADMIN_PASSCODE`, redeploy. If the
access code may be known: change `APP_ACCESS_CODE` and tell families the new one.

## 4. Database compromise suspected
1. Change the Supabase database password and rotate the service role key.
2. Review recent rows and the Supabase logs.
3. Restore from a backup only after you know what changed. Keep a copy of the damaged state first.

## 5. AI provider account compromised
Rotate that provider's key (section 1). In the app, the parent can switch a child to the other teacher; or leave
the AI keys empty to switch the AI off: lessons that are built in keep working.

## 6. A parent or child reaches another family's data
Treat as section 2. Then reproduce with two test parents (see `docs/SECURITY-REMEDIATION-PLAN.md` item 2),
run `bash scripts/test-db.sh`, and add a test for the case before fixing.

## 7. A malicious file was uploaded
Files are read as text only and never run. Delete the book from the Books page or remove its file under
`<data folder>/materials/<student>/`. Look at what the file said if it tried to instruct the AI, and add that
text as a test in `tests/unit/security.test.ts`.

## 8. The app is down or very slow
Check the host's status page and the Admin usage report: a daily limit reached or a provider pause looks like an
outage. Use "Resume" in Admin only after fixing the cause. For an attack, use the host's own protection; do not
test it yourself.

## After any incident
Write what happened, when, what you did and what you changed. Add a regression test. Update this guide.
