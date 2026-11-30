# Known limitations and blockers

**Ready for:** adults trying the built-in lessons and the interface. **Not ready for:** any child using an outside AI or speech service, or production use with children.

## Approval blockers

| Blocker | What would clear it |
|---|---|
| **Google bars Gemini in apps for under-18s** (terms of 23 March 2026) | Written permission from Google, or changed terms. Until then Gemini teaching, listening and speaking stay off, including for testing this app |
| Verifiable parental consent (DPDP Rules, Rule 10, from about 13 May 2027) | A way to check that the person consenting is an identifiable adult. The app records a declaration only |
| Age verification, which Anthropic also asks for | Same |
| Privacy notice and contact | The operator's published notice, a named contact, and legal review |
| Breach and security obligations (Rules 6 and 7) | Encryption at rest, access monitoring, backups, and a breach notification process |
| Azure, Claude or Sarvam instead of Gemini | Each needs its terms accepted, keys, both approvals and the safeguards above. Sarvam also needs written confirmation |

## Never tested with a real service

- No request has reached Gemini, Claude, Azure, Sarvam or OpenAI for teaching, listening or speaking. (In an earlier session only a deliberately invalid key reached Google.)
- Teaching quality, accuracy, safety refusals, off-topic judgement, Indian-language quality, voice quality, transcription accuracy, latency, rate limits and cost are all unknown.
- **Tamil speech to text:** Tamil was not in Google's published transcription language list. See [AI-PROVIDERS.md](AI-PROVIDERS.md).
- Real microphones, real children's speech, real classroom noise, and real phones and tablets have not been tried.
- Supabase, Docker and any deployment have never run.

## Subject limits

- The local screen for unrelated questions is a short English word list. In other languages, and for anything it does not list, the model's judgement decides, and that is untested.
- It can be wrong both ways: a school question mentioning a film or a game without a sum or a word like "spell" would be turned away.
- The Tamil, Telugu and Hindi wording of "That's not related to our subject" has not been checked by a native speaker. Other languages get the English sentence.
- Approved subjects are four: early literacy, English, mathematics, and EVS and science. Other school subjects (a second language, computers, general knowledge) cannot be switched on separately; the model is asked to judge them.
- The approved-subject list is sent by the browser. It guides the teacher; it is not a security control.

## Teaching quality

- Only arithmetic is checked automatically. Science and language answers can be wrong.
- The safety screen, the check of text from the model, the spoken-sum check and the local drawing planner are pattern lists, mostly English. They will miss things. A grown-up should supervise.
- Built-in lessons cover letters, counting, operations, tables, shapes and fractions, in English only. Their question understanding is deliberately narrow.
- No teacher has reviewed lessons or the curriculum outline.
- The AI is given 25 visual types. A topic without a fitting picture gets a generic flow diagram.

## Voice

- Listening is not live: one recording of up to 20 seconds is sent after the child stops. `gemini-3.5-transcribe-live` is not used.
- Speech is fetched one sentence at a time, not streamed within a sentence.
- "Stop when I speak" keeps the first word only with server recognition. With on-device or browser recognition the first word can be clipped.
- It reacts to loudness, so a television or a sibling can trigger it.
- Device voices resume from the word reached only where the voice reports words; otherwise the sentence is repeated. Server audio resumes exactly where it stopped.
- Speaking speed for Gemini voices is requested in words, so it may not be followed precisely.
- On the Mac used for testing there was no device voice for Malayalam, Marathi, Gujarati, Punjabi or Odia.

## Permission, privacy and safety

- Permission is recorded by anyone who knows the family code, is signed in, or (development only, no code set) anyone at all.
- Where one family code is shared by many families, any of them could give or withdraw permission for a learner whose identifier they know. Use cloud sign-in for several families.
- Redaction covers common phone, email, ID and "my address is" formats. Names are not detected. A voice recording cannot be cleaned before it is sent.
- A reported answer stays in that browser for the parent. Nothing reaches an operator.
- Lessons are removed after the chosen time only for children shown on that device, when the app is opened.
- The server's permission and usage records are plain files on disk.
- The parent PIN can be bypassed by someone who can use browser developer tools.

## Product

- Screens, built-in lessons and the teacher's connecting phrases are English only.
- Practice is limited to questions inside lessons. Tracing is shown, not checked.
- Pictures are system emoji and differ between devices.
- After a reload the current step is replayed from its start.
- An animation in a hidden tab waits until the tab is visible. The offline case is not supported.

## Scale and cost

- One server process. Usage and permission records are local files.
- Per child and per lesson limits trust an identifier from the browser.
- The default spending limits (US$1 a day, US$15 a month) are below the estimate for ten children with any paid setup using cloud voices. The AI stops when a limit is reached.
- Ten sessions were tested only against an imitation. Real provider speed and limits under load are unknown, and no free tier is claimed to be enough.
- Cost figures are estimates; the provider invoice is authoritative.
- No error monitoring or backups.

## Verification gaps

- Browser coverage is Playwright's engines on macOS, not real iPhones, Android tablets or Windows.
- Accessibility was checked with automated rules only.
