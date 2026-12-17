# Smart Bubble robot API

**Status: software done and unit-tested. The robot hardware itself is NOT VERIFIED** (no robot was available; nothing here was run on a real device).

## Linking
The institution admin or Head Master opens **Reports** in the school portal, then **Smart Bubble robots**, gives the robot a name and picks one student. A key is shown **once**. Only a keyed hash is stored (`bubbles` in the institution record). Linking and removing are written to the audit log.

## Calls
Send the key as `Authorization: Bearer <key>` to `/api/bubble`. The robot acts as that one student, never as staff or a parent.

| Call | What it does |
|---|---|
| `GET /api/bubble` | The student's name and class, class timetable, homework, Classroom Points, open pop-up quizzes, teacher list, own doubts, learning choices. Nothing about other students. |
| `POST {"action":"doubt","to":"<teacher id or all>","text":"..."}` | Asks a teacher a doubt (same rules as the portal). |
| `POST {"action":"answer-quiz","id":"...","choice":0}` | Answers an open quiz once. Points follow the school scoring. |

Wrong keys are limited to 10 per 10 minutes per connection. Responses are `no-store`.

## Not done
* AI answers on the robot (would use the free-tier AI and its daily limits; not added).
* Voice, camera or motor control: hardware side.
