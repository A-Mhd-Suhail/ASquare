# Gemini on the free tier: models, safety and capacity for 10 students

Checked 3 December 2026 against Google's pages (ai.google.dev now redirects to aistudio.google.com/docs). Nothing here was measured live: no Gemini request was made while writing it.

## Models (exact IDs, as listed)
| Model ID | Listed | Free tier on pricing page | Use here |
|---|---|---|---|
| `gemini-3.1-flash-lite` | Stable | "Free of charge" (summary of the page, text cut off) | Primary teacher (default) |
| `gemini-3.5-flash-lite` | Stable | "Free of charge" | One standby, and light tasks |
| `gemini-3.8-flash` | Stable | Free until 31 Dec 2026 | Not used by default: its quota was already exhausted; only by choice for hard doubts |
| `gemini-3.6-flash` | Stable | Free until 31 Dec 2026 | Not used |
| `gemini-4-live` | No badge | Free of charge; 65,000 TPM, no RPM or RPD set | Not used: the app speaks with device voices |
| `gemini-3.5-flash` | **Not listed** | Not listed | Removed as the standby (it was the earlier default) |
Google publishes no free-tier RPM or RPD for text models: the numbers are shown only in AI Studio's Rate Limits page for your project. Limits are per project, not per key, and daily limits reset at midnight Pacific time. The Rate Limits page shows peak usage against limits, not a balance.

## Free means "content may be used to improve Google's products"
Google's pricing page says free-tier content is used to improve its products, and its API terms do not allow use by or for under-18s without its written permission. The app therefore keeps Gemini off for children while `GEMINI_FREE_PLAN=true`. This is the owner's decision to change, with Google's permission recorded in `GEMINI_CHILD_USE_PERMISSION`. Groq (free, no content training stated in its terms, but child duties are the owner's) stays the default.

## Zero-charge protection
- `GEMINI_FREE_TIER_ONLY=true` (set): only models in `FREE_TIER_MODELS` (`src/lib/providers/policy.ts`) may teach. An unknown model keeps Gemini off. There is no automatic fallback to a model outside that list; the standby is another free-tier model.
- Billing is never touched by the app. Google Search grounding is not free on the free tier and is not used. Context caching, image generation and Gemini speech are not used. `TTS_PROVIDER` is now empty, so voices come from the device.
- The ledger counts Gemini at the highest rate (1.5 / 7.5 USD per million tokens) so a limit is never understated; on a free project nothing is billed.

## Request design
One teaching request per turn already returns the explanation, strategy, steps, scene and check question. Arithmetic checks, scenes and voices run locally with no further calls. The engine makes at most 3 calls for one turn (retries after overload) and one standby switch; the app's existing limits (`LIMIT_DAILY_REQUESTS`, `LIMIT_PER_STUDENT_DAILY`, per-minute caps) share the quota fairly.

## Capacity for 10 students
Safe daily budget = project RPD x 0.8 (a 20 percent reserve). Per student = that / 10. A question with 1 follow-up and 1 wrong-answer re-teach uses about 3 requests, so questions per student = per-student budget / 3.

| Project RPD for the model | Safe budget | Per student | Whole teaching turns per student (3 requests each) |
|---|---|---|---|
| 20 | 16 | 1.6 | 0 to 1 |
| 250 | 200 | 20 | 6 |
| 500 | 400 | 40 | 13 |
| 1,000 | 800 | 80 | 26 |
Read your real RPD for `gemini-3.1-flash-lite` in AI Studio, and take the matching row. To give each of ten students 5, 10, 20 or 30 plain questions a day (1 request each), the project needs about 63, 125, 250 or 375 requests a day including the reserve. With follow-ups (about 2 requests each) double those.
