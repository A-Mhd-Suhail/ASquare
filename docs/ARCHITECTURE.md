# Architecture

## Responsibilities

Each box on the server that reaches outside is **off** until the operator approves that vendor.

```mermaid
flowchart LR
  subgraph Device["Child's device (browser)"]
    Mic["Microphone and voice detection"]
    DeviceSTT["Recognition on the device"]
    Director["Interruption manager (Director)"]
    Board["Board: SVG and GSAP"]
    DeviceTTS["Voices on the device"]
  end
  subgraph Server["App server"]
    Guard["Access, limits, turns, approvals"]
    STT["Speech to text adapter"]
    Teach["Teaching engine and safety screen"]
    Builtin["Built-in lessons"]
    Plan["Animation planner and validator"]
    TTS["Text to speech adapter and cache"]
  end
  subgraph Outside["Outside services (optional)"]
    STTP["Azure, Sarvam or own server"]
    LLM["Claude, own server, or Gemini (blocked)"]
    TTSP["Azure, Sarvam or own server"]
  end
  Mic -->|"pause at once"| Director
  Mic --> DeviceSTT -->|"text"| Director
  Mic -->|"16 kHz WAV"| Guard --> STT --> STTP
  STT -->|"text, personal details removed"| Director
  Director -->|"question and lesson context"| Guard --> Teach
  Teach --> Builtin
  Teach --> LLM
  Builtin --> Plan
  LLM -->|"words and drawing suggestions"| Plan
  Plan -->|"validated steps only"| Director
  Director --> Board
  Director --> DeviceTTS
  Director -->|"one sentence"| Guard --> TTS --> TTSP
```

| Responsibility | Where | Chosen by |
|---|---|---|
| Teaching | `lib/teaching/`, `lib/ai/` | `AI_PRIMARY_PROVIDER` |
| Speech to text | `lib/speech/recognizer.ts`, `lib/voice/` | `STT_PROVIDER`, Sound and voice settings |
| Text to speech | `lib/speech/narrators.ts`, `lib/voice/` | `TTS_PROVIDER`, Sound and voice settings |
| Animation planning | `lib/animation/planner.ts`, `lib/scene/` | `ANIMATION_PLANNER` |
| Interruption | `lib/classroom/director.ts` | no setting |
| Vendor approval | `lib/providers/policy.ts` | `PRIVACY_APPROVED_PROVIDERS`, `PAID_APPROVED_PROVIDERS` |

## One question

```
Browser                                    Server (/api/teach)
Director ── question + lesson context ───► validate request, check origin
                                           safety screen, redact personal details
                                           covered by a built-in lesson?
                                             yes ─► computed steps
                                             no  ─► approved provider? ─► access ─► turn ─► limits ─► adapter
                                           parse each JSON object as it arrives
                                           plan drawing, validate schema and arithmetic
Director ◄── one JSON line per step ─────── stream
   ├─► BoardAnimator (GSAP) draws the step
   └─► Narrator speaks it
```

The server keeps no lesson state. The browser sends the context it needs with each question, so one child's lesson cannot leak into another's through the server.

## Interruption

`src/lib/classroom/director.ts` owns the lesson. It has no DOM, audio or network code; those are injected, which makes interruption testable with fake time.

- Each board **section** is a track: the lesson, or the answer to one doubt.
- A **stack** says which track is being taught. Earlier ones are suspended.
- Each track keeps its live **run**: the GSAP timeline and the speech handle of the current step.

On interrupt the Director pauses both handles synchronously and records step, animation progress and speech position. A doubt pushes a new track. When it ends the track is popped, the teacher says a short return line, and the suspended handles are resumed. The animation continues from the same frame. Speech restarts from the interrupted **sentence** (browser speech cannot resume mid sentence reliably); server audio resumes at the exact position.

Board contents are derived from `steps[0..cursor]` (`scene/reduce.ts`), never mutated, so replaying and resuming cannot duplicate anything. Streams for suspended tracks keep arriving in the background.

Edge cases handled and tested: doubt inside a doubt, interrupting the return line, interrupting while waiting for the next step, replacing a question that produced nothing, failed or dropped answers, unanswered practice questions, restore after reload.

A lesson restored after a reload replays the current step from its start, because a live animation cannot be saved to disk.

## The scene format

`src/lib/scene/schema.ts` is the only thing the board understands: `show`, `add`, `remove`, `highlight`, `jump`, `label`, and 25 visual types. The AI cannot send HTML, SVG or code. Text is rendered by React; equations go through KaTeX with `trust: false`.

`validate.ts` rejects a step with wrong arithmetic (on the board, in narration, or in a practice answer) or a link, and drops actions that point at nothing. Arithmetic uses exact fractions (`math.ts`). This checks sums, **not** science or language facts.

Adding a visual: add a variant to `VisualSchema`, a component to the registry in `components/board/ElementView.tsx`, and a line in `teaching/prompt.ts`. A unit test fails if the prompt does not document every visual.

## Provider independence

`AIProvider.stream()` is the only teaching interface: Anthropic and Gemini use their official SDKs, other vendors the OpenAI compatible adapter. `SpeechToText` and `TextToSpeech` (`lib/voice/types.ts`) are the speech interfaces, with Azure, Sarvam and OpenAI compatible adapters chosen separately. `readConfig` returns no provider at all while one is unapproved, so nothing downstream can call it. Adapters make one request per call; the engine alone decides about retries (at most 3 calls per question), pauses and the optional backup. `server/slots.ts` limits calls running at once. `teaching/replies.ts` and `voice/cache.ts` avoid paying twice.

A drawing the model got wrong (a known type with a bad field) is replaced by one planned locally from the step's words, and the child is told. Unknown drawing types, links and wrong sums reject the step.

## Data

`LearnerStore` has two implementations: `LocalStore` (browser storage, default) and `SupabaseStore` (signed-in parent). Each tab remembers its own active child. The server's usage ledger is a JSON file with serialised writes, suitable for **one server process**. Quota pauses are stored there; the reply cache is in memory.

## Security

- Provider keys exist only on the server.
- Production refuses paid calls from anonymous callers unless explicitly allowed.
- Signed, HTTP-only, same-site cookies for the access code and administrator; attempt limiting.
- Origin checks, request size limits and schema validation on every route.
- Content Security Policy, no framing, microphone limited to this origin.
- Row Level Security on every table.
- The parent PIN is a device convenience lock, not a security boundary.

## Technology choices

| Need | Choice | Note |
|---|---|---|
| App | Next.js 16, React 19, TypeScript 5.9 | TypeScript 7 was not used because tooling still needs the 5.x compiler API |
| Style | Tailwind CSS 4, Andika and Lexend self hosted | Andika is designed for early literacy |
| Board | SVG + GSAP + KaTeX | PixiJS was not needed |
| Validation | Zod 4 | |
| Database | Supabase PostgreSQL and Auth | optional |
| Tests | Vitest, Playwright, axe | |
