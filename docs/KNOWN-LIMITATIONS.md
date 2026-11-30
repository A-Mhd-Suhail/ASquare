# Known limitations and blockers

## Before children use any outside service

All AI and speech services are off. Providers and Indian law require safeguards this app does not yet have: age verification, verifiable parental consent, monitoring and a reporting channel, guidance for children, and a published compliance statement. Google's terms bar Gemini outright. Details in [AI-PROVIDERS.md](AI-PROVIDERS.md).

## External blockers (need something only you can provide)

| Blocker | Needed | Until then |
|---|---|---|
| No live teaching model | A provider decision, key and approvals | Only built-in topics are taught. Answer quality, safety, speed and cost are unknown |
| No live speech service | Azure or Sarvam key and approvals | Voice questions work only where the device recognises speech itself (not in most Indian languages) |
| Cloud accounts never run | Supabase project URL, anon key, service role key | Data stays in the browser |
| Not deployed | A host with a persistent disk and HTTPS | Runs locally |
| Real microphone and speakers | A person to try it on the real devices | Recognition is tested with stand-ins |

## Teaching quality

- Only arithmetic is checked automatically. Science and language answers from the AI can be wrong.
- Answers in other Indian languages are untested. The safety screen, the spoken-sum check and the local drawing planner understand English words only.
- Built-in lessons cover letters, counting, operations, tables, shapes and fractions. Words like "why do plants need sunlight" need the AI.
- Built-in question understanding is deliberately narrow and English only. Unusual wording, and every question in another language, goes to the AI.
- Built-in division draws sharing only up to 60 objects and 10 groups.
- The AI is given 25 visual types. A topic without a fitting picture gets a generic flow diagram.
- Phonics sounds rely on a speech engine reading spellings like "buh".
- No teacher has reviewed lessons or the curriculum outline.

## Product

- The teacher’s connecting phrases ("let us go back to our lesson", praise and hints after practice questions) are spoken in English even when the learner’s language is not.
- Screens and built-in lessons are English only. Speech recognition is not streamed, and speech is fetched one sentence at a time.
- Practice is limited to questions inside lessons. There are no separate exercises, handwriting input or scoring of a child's tracing: tracing is demonstrated, not checked.
- Pictures are system emoji, so they look different on different devices.
- After a reload the current step is replayed from its start.
- Browser speech resumes at the start of the interrupted sentence.
- An animation in a hidden browser tab waits until the tab is visible.
- Browsers keep limited data; clearing it removes device-mode records.
- The offline case is not supported.

## Safety, privacy and legal

- The safety filter is a short pattern list in English plus the model's own safety behaviour. It will miss things. A grown-up should supervise.
- Redaction of personal details covers common phone, email, ID and "my address is" formats only. Names are not detected.
- The consent tick box is **not verifiable parental consent** under India's DPDP Act 2023 and Rules 2025. Secondary sources put the children's provisions in force on 13 May 2027. The official text was not read. Get legal advice.
- The approval settings record your decision. The app cannot check that a provider's terms are met.
- A recording sent for recognition cannot have personal details removed first; only the resulting text is cleaned.
- The parent PIN can be bypassed by someone who can use browser developer tools.

## Scale and operations

- One server instance. Usage records are a local file.
- Per child and per lesson limits trust an identifier from the browser.
- Counts are this server's own; the app cannot read your remaining provider quota. Turns, call caps and caches work within one server process.
- Built-in lessons are free and not rate limited.
- Cost figures are estimates; the provider invoice is authoritative.
- No error monitoring service or backups are configured.

## Verification gaps

- Browser coverage is Playwright's engines on macOS, not real iPhones, Android tablets or Windows.
- Accessibility was checked with automated rules only, not with screen reader users.
- Concurrency was tested with ten simulated sessions against an imitation provider. Real provider speed under load is unknown.

## Future

Translated screens and lessons, state boards, handwriting and tracing practice, recorded phonics audio, teacher review tools, a database usage ledger for several instances, verifiable consent, streaming speech recognition.
