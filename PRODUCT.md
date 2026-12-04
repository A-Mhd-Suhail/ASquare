# Product

<!-- impeccable:product-schema 1 -->

<!-- Written from the repository (README, routes, components) and the owner's redesign brief. No interview round was held: the owner asked for uninterrupted delivery. Facts below are the repository's own; nothing is invented. -->

## Platform

web

## Users
- **Students, Pre-KG to Class 5 (about 3 to 11 years old).** Learning on a family laptop, tablet or Android phone, often sharing the device with a sibling. Many cannot read fluently yet, so every screen needs one obvious action, pictures before sentences and large touch targets.
- **Parents and guardians.** Set up each child, give permissions (microphone, camera), choose language and subjects, read progress, manage privacy and data.
- Languages: English, Tamil and Telugu. CBSE and NCERT curriculum baseline.

## Product Purpose
Nebula is a teacher on a living chalkboard. A child types or speaks a question and Nebula explains it step by step with speech and drawings on the board. The child can interrupt at any moment, ask a doubt, and the lesson resumes where it stopped. Built-in lessons (letters, counting, tracing, the four operations, tables, shapes, fractions) are computed in code; an AI teacher handles science, language, word problems and free questions on school subjects only. Also: subject tests, a written-work check through the camera, progress and history, a parent area.

## Positioning
A teacher who can be stopped mid-sentence. Interruption and exact resume, on a real drawn board with a cartoon teacher who walks to and points at what is being taught, is the mechanism another chatbot-style tutor cannot copy-paste.

## Operating Context
- Next.js app, TypeScript, learner data kept on the device (or Supabase when configured), student PIN to open a child's lessons, parent PIN for grown-up areas.
- Speech: device voices by default; Groq (teaching, Whisper) only after approvals and parental permission. As shipped nothing is sent to any AI service.
- Five original cartoon teachers (Pip, Momo, Astra, Fern, Cosmo), each with a chosen-teacher theme.
- Camera sources for Check My Written Work: MacBook camera, desk-view camera, and a phone paired by QR code over WebRTC (an in-app source, not a system webcam).

## Capabilities and Constraints
- Preserve every route, API, data model, permission gate, speech/animation pipeline and test id. UI-only transformation.
- Never show invented statistics or fake progress. No paid services, no new backends.
- Not ready for children to use any AI in production (README, docs/KNOWN-LIMITATIONS.md): copy must not overclaim.
- The teaching board stays a green chalkboard.

## Brand Commitments
- Name: Nebula. The board is green with chalk drawings; the five original teacher characters and their persistence are kept; no copyrighted characters.

## Evidence on Hand
- Real working lessons, board, characters, tests and camera flow in the repository. No testimonials, customers, ratings or usage numbers exist and none may be shown.
- Before screenshots of every route in `docs/redesign/before/`.

## Product Principles
1. One obvious next action per child-facing screen.
2. The lesson is the interface: board, teacher and the one control that interrupts come before any chrome.
3. Grown-up controls are reachable and quiet; they are never the first thing a child taps.
4. Honest about state: connected, listening, thinking, offline and failed are always said in words.
5. Restraint reads as quality: earn every effect.

## Accessibility & Inclusion
- Tamil and Telugu must render correctly (real fonts, not fallbacks), 48px minimum touch targets, strong contrast, visible focus, reduced-motion respected, screen-reader labels, works on low-end Android over slow connections.
