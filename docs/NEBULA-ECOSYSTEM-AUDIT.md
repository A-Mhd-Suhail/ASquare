# Nebula ecosystem audit (18 December 2026, Phase 1, read-only)

Written before any code was changed. "Checked" means I read the code in the working tree (it still holds the owner's uncommitted work). Nothing here was run against live AI.

## Key findings
1. **Two separate student worlds.** School students live on the server (`src/lib/server/institution.ts`, school ID such as `S-0001` + password). Study Room students live in the browser (local profile + PIN, `StudentLogin.tsx`) and optionally a Campus account (`src/lib/server/club.ts`). Nothing links them. Decision A needs a small bridge, not a rebuild.
2. **No learning-style setting exists.** The teach request (`src/lib/teaching/protocol.ts`) has no style field. Speech and animation always run together.
3. **Official class is stored only in the school record** (`Person` in `src/lib/institution.ts`). Study Room has its own local `grade`. Decision D must keep the two apart and make the school one admin-only.
4. **G-Book appears in 7 files** (Portal, Classwork, institution.ts, two tests, PORTALS.md). HM and admin tab lists both include it.
5. **Skill Card, Skill Bank ID, Classroom Points, Smart Bubble API, Classroom Bird, free-text recruiter matching and interest matching do not exist** as such. Pieces exist: Nebula Score, certificates, projects, role ranking by fixed skill list, class-work points, camera prototype.
6. **No audit log table for sensitive monitoring.** A security log exists (`src/lib/server/security-log.ts`) but nothing records who viewed camera reports.
7. **The tree is dirty** with the owner's other work (demos, engine, prompt, tests). I did not touch it.

## Feature table

| # | Feature | Status | Action |
|---|---|---|---|
| A1 | One login for school student ID + password | missing (two worlds) | Add chooser after login, bridge to a local Study Room profile |
| A2 | Choose "School" or "My Study Room" after login | missing | New chooser screen |
| A3 | Home "My Study Room" card goes straight in | working | Keep; accept school ID + password too |
| A4 | Switch School / Study Room from top bar | missing | Add switch in both top bars |
| B1 | Learning style (Animation / Writing only / Audio) | missing | Add field to protocol, prompt (one short line), engine, playback, speech, doubts, resume |
| B2 | Remember style per student | missing | Store in learner profile |
| C1 | Rename G-Book to S-Book | working as G-Book | Rename everywhere, keep marks data |
| C2 | Remove G-Book from HM portal | wrong (HM has it) | Remove tab and view for HM only |
| D1 | Student Learning Settings (subjects, extra classes, topics, method) | missing | New block in Settings, separate from enrolment |
| D2 | Official class changed only by school admin | partly (school record) | Enforce in backend, add test |
| E | Premium full-width UI across all portals | partial (centred, small) | Redesign by CSS and layout, no new pages |
| F1 | One-click demos for all roles | working (22 people, network, study, talent, admin) | Add chooser and style bar to demos, update hub |
| G1 | Smart Bubble robot API | missing | Authenticated read API plus docs; hardware NOT VERIFIED |
| G2 | Classroom Bird reports | partial (camera prototype, alerts) | Add coverage and engagement report with evidence and human review |
| G3 | S-Book pop-up quiz, Classroom Points | missing (class-work points only) | Quiz + configurable scoring, no punishment |
| G4 | Skill Card, Skill Bank ID, public-safe lookup | missing | New record and lookup route |
| G5 | Recruiter free-text requirement ranking | partial (fixed skills + min score) | Free text, reasons and evidence, consenting students only |
| G6 | Investor posts support requirements | partial (offers only) | Add requirements and consent-aware discovery |
| G7 | Nebula Global interest matching | partial (Network, friends) | Matching on interests, skills, goals, projects, willingness |
| G8 | Parent and school authorised records, roles | working | Keep; add audit log for sensitive views |
| G9 | Audit log for sensitive monitoring | missing | Add record in institution store |

## Honest limits
* A 20-minute poll for the owner's commit is allowed. If the tree is still dirty after it, I stop before editing code and say so.
* Hardware (Smart Bubble robot, Classroom Bird camera quality) cannot be verified here.
* Real AI is never called; tests use fakes.
