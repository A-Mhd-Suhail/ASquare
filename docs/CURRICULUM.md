# Curriculum notes

`src/lib/curriculum/data.ts` holds the outline: class, subject, chapter, topic, the request sent to the teacher and learning goals. Edit it, then run `npm run db:seed:generate`.

## Organised around

- National Curriculum Framework for the Foundational Stage, 2022 (Pre-KG to Class 2 span)
- NCERT Learning Outcomes for the Foundational Stage
- National Curriculum Framework for School Education, 2023 (Classes 3 to 5)
- NCERT Learning Outcomes at the Elementary Stage, adopted by CBSE in circular 05/2019
- NCERT textbook series: Mridang, Joyful Mathematics, Santoor, Maths Mela, Our Wondrous World

Links are in `curriculum/sources.ts` and shown on the Lessons page.

## How far to trust it

- Sources were identified through web search summaries. **The official documents could not be read in full**: the NCERT site failed certificate verification from the build tool, and verification was not bypassed.
- Topic names and goals were written for this app. They are **not** textbook chapter lists and are not mapped one to one to numbered competencies or learning outcomes.
- No educator or board has reviewed them.
- State boards are not represented. A new board needs its own data set and a `curriculum` value.

Before relying on it, have a primary teacher compare each class with the current official documents.
