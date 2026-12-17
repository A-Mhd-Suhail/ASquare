# Portals: what works and what is a prototype (16 December 2026)

## Home page
**Choose your portal** comes first: four boxes (Institution, My Study Room, Recruiters, Sponsors), each a single link. My Study Room opens the student’s page (`/dashboard`) directly; a new device is asked for a nickname and class first. For the others, login, registering and demos are chosen inside. **Parent portal** and **Admin** are at the very bottom.

## One-click demos (`/demo`)
No password. Everything is made up.

| Demo | What it is |
|---|---|
| Institution (22 people) | Demo Public School (made up): 12 students in 8-A, 9-B and 10-C, 4 teachers, a Head Master, an admin and 3 parents. The hub lists each with a user name; one click on "Enter as …" opens `/institution?demo=<role>&who=<id>`, and the Person box in the demo bar switches to anyone else. It is filled with 12 school days of timetable, topics, notes and attendance, 6 homework tasks with answers, 13 doubts (answered and open), 11 School Media posts with likes, comments and follows, leagues, S-Book marks, good-class-work marks and classroom reports with alerts for the Head Master. Changes stay in the visitor's browser tab. No cookie, no database, no AI. Data: `src/lib/server/institution-demo.ts` and `src/lib/demo-school.ts`. |
| Nebula Network (`/demo/network`) | The real Network screens as Demo Asha, with 11 made-up students, posts, projects, likes, comments, friends, chats, alerts and scores. A small in-browser stand-in (`src/components/campus/demo.ts`) answers every button, so no request leaves the page. Course exams are not part of the demo. |
| Recruiters, Investors | The real screens with 9 (recruiters) or 7 (investors) made-up students with skills, scores, certificates, projects and posts, and 3 demo roles. Students a demo parent did not list (demo_sana, demo_hari) are not shown. Data: `src/lib/demo-people.ts`. |
| My Study Room (`/demo/study`) | Demo Asha: streak, lessons, subject progress, test history with a mistake-by-mistake error analysis, certificates, two playable games, a ready-made animated lesson and ready-made doubt answers. No account, no server, no AI. |
| Site admin | A fixed sample screen. Buttons cannot change anything. |

The institution login page (`/institution`) shows one card per role; registering is a separate link below.

## Institution portal (`/institution`)
| Part | Status |
|---|---|
| Register (name, kind, city, board, registration number, contact, documents ticked) | Works. Documents are **not uploaded**: the owner checks them by email. |
| Owner verifies in Admin, then the ID works (`INS-XXXXXX`) | Works (Admin, **Verify** tab, needs `RECRUITER_APPROVAL_CODE`). |
| Roles: Institution admin (`ADMIN`), Head Master (`HM-01`), Teacher (`T-001`), Student (`S-0001`) | Works. Only the institution gives IDs, with a first password shown once. |
| HM totals and students in each class | Works. |
| Weekly timetable, clash check, syllabus in order, topic for each date | Works. |
| Calendar: tap a date to see classes, topics and notes | Works for HM, teachers, students and parents. |
| Notes by date and class | Works. |
| Attendance (teacher marks, student and parent see %) | Works. |
| Doubt Media: a student posts to the class or asks one teacher; teachers solve and can ask students | Works. Text only. |
| School Media: learnt, activity and event posts inside one institution | Works. Text only, no photos. Writer, teacher or HM can remove. |
| Profiles with Bronze, Silver (50) and Gold (150) leagues | Works. Points come from doubts, posts and days present, never marks. |
| Student and teacher screens | No Attendance tab for students or teachers, and no Notes tab for teachers. Students, teachers, parents and the institution admin have the S-Book (Smart Book, was G-Book); the Head Master has no S-Book tab. |
| Calendar: open a class to see its notes | Works. Notes are AI-made only where the local AI runs; on the live site they are the teacher's words. |
| S-Book: marks, subject averages, attendance | Works. |
| Student assistant from their own records | Works. Uses the local Qwen model when it is running, otherwise rule-based answers. |
| Parent login (child's student ID and password) | Works. Read-only, plus the camera permission. |
| No link to Nebula Campus | Works (tested). |

### SI-Monitor (classroom camera): prototype
* The institution must switch it on after a notice. A parent decides for their own child.
* The camera picture stays in the browser. Only numbers are sent: class minutes and minutes someone moved in view.
* **Not built:** reading board writing from the camera, checking teacher behaviour, face recognition, attendance by camera. The teacher types or pastes the board words.
* The report (time taught, time in view, syllabus match, doubts) shows under each teacher's name for the HM. These are rough measurements, not judgments.
* The parent agreement is a recorded declaration. It is **not** verified parental consent under DPDP Act 2023 s.9.

## Recruiters, companies and sponsors
* Companies and sponsors must give a website, registration number (CIN, LLPIN, GSTIN or trust number), city and a description. The owner checks these and approves them in **Admin, Verify**.
* Recruiters can add roles (title, skills, lowest Nebula Score) and rank students by them.
* Sponsors (`/sponsor`) see students only if a parent switched on **sponsors** separately. Offers go to the parent.

## Local Qwen model
* Your model: `~/Desktop/Rosatom/models/Qwen2.5-0.5B-Instruct`, served by `~/Desktop/Rosatom/start.sh` at `http://127.0.0.1:8000`.
* The app uses it only for institution notes and the student assistant. It is on by itself in `npm run dev`. A live site uses it only if `LOCAL_AI_URL` is a private address. The Groq teacher is unchanged.
* Checked on 16 Dec 2026: it answered in about 11 seconds. It is a very small model: it rambled and gave one wrong fact. The app keeps only the first 10 lines and labels the notes "check with your teacher". A bigger Qwen model would be better.

## The 14 problems
| Problem | Where it is |
|---|---|
| Affordable teaching with animated explanations | AI teacher on the board (existing) |
| Live one-to-one doubts with animations | Ask why in the classroom (existing), plus institution doubts (new) |
| Skill-based learning | Courses and tests (existing) |
| Skill Score, Skill Locker, completed skills | Nebula Score, certificates and projects on Campus (existing) |
| Companies give roles and pick by skill score | Talent Hub roles and ranking (new) |
| Verified companies only | Organisation details, owner approval (new) |
| S-Book and SI-Monitor | Institution portal (new; SI-Monitor is a prototype) |
| Sponsorship | Sponsors portal (new) |
| Teacher performance monitoring | Classroom reports for the HM (new, prototype) |
| Parent portal | Parent area (existing), school parent login (new) |
| Study and game | Games (existing) |
| Distraction-free videos | `/watch`: Nebula's own board lessons, no ads or suggestions (new). No outside videos. |
| Personal AI assistant with records | Student assistant (new) |
| Like-minded students | Nebula Campus (existing) |

## School portals
Every portal opens on **Home**: the person's profile, today's classes (with Now and Next) and the next two school days. The menu is on the left on a computer and scrolls sideways on a phone.

## Nebula Network (the Globe menu item)
| What | State |
|---|---|
| Students' network (was "Campus") | Renamed. |
| Investors (was "Sponsors") | Renamed. The address is still `/sponsor`. |
| Recruiters and investors visit a student profile: score, certificates, projects, posts | Works, view only. Only students a parent has listed. |
| "Show my posts" and "Show my institution posts also" | Works. Off until switched on with a parent's tick. Only the student's own posts; the school's name is not shown. |

## Homework, likes, comments and follow (inside one institution)
| What | State |
|---|---|
| Homework: a teacher or HM posts, students submit, the teacher reads | Works. Text only. |
| School Media: students post projects; anyone but a parent likes and comments | Works. One like each, never your own. Writer, teacher or HM can remove. |
| Follow, and profiles with points, league, followers and following (student, teacher, HM) | Works. Only people whose names you already see. |
| Points | Student: homework 8 once each, doubts asked 5, days present 3, posts 2, project likes 1 (10 people at most), project commenters 2 (5 at most). Teacher and HM: doubts solved 10, posts 2. Doubts and posts count three a day at most. |
| Camera reading the board, or judging behaviour in class | Not built. |

## Classroom camera and class work
| What | State |
|---|---|
| Teacher taps "Read the board" | Works where the free picture reader is on. One still of the board only, after the teacher confirms no student is in it; the teacher checks the words. Not read automatically. |
| Alerts for the Head Master | Class ran short, teacher seen too little, a long stretch with nobody moving, writing does not match the topic, doubts waiting. It does not judge behaviour. |
| "Who took part well today?" | Teacher ticks students on Home; 2 points each, once a day. |

## One login, Learning style and Learning settings (18 December 2026)
| What | State |
|---|---|
| Student logs in once (school ID + student ID + password) and chooses **School** or **My Study Room** | Works. `/institution` shows the chooser after a student logs in. The home "My Study Room" card also accepts "I have a school ID and student ID". A top-bar button switches both ways with no new login. The Study Room profile is made on that device from the school's record; its class always follows the school. Parents, teachers and the Head Master get no chooser. |
| **Learning style** bar above the lesson board: Animation (default), Writing only, Audio / Podcast | Works for lessons, doubts, saved-lesson resume, in English, Tamil and Telugu. Writing only: typed text and equations on the board, no pictures, no sound. Audio: spoken, podcast-style wording, one heading on the board, play/pause/speed work. Remembered per student on the device (and copied to the school record for school students). One short line is added to the per-request prompt; the system prompt is unchanged. Code: `src/lib/teaching/style.ts`. |
| **Learning settings** inside Settings: how I like to learn, favourite subjects, other classes to explore, topics to study | Works. Preferences only. The official class is set by the school administrator (server action `set-class`, admin only); the `learning` action refuses any class field. |
| S-Book (was G-Book) | Student, teacher, parent and institution admin screens. **The Head Master has no S-Book.** |
| Limits | Style and settings are kept per device (and a copy in the school record for school students). A Study Room student with no school keeps them on the device only. New data: `learning` in each institution's record (no new table). |

## Skill Card, quiz, matching, Classroom Bird and Smart Bubble (18 December 2026)
| Feature | Where | Notes |
|---|---|---|
| Skill Card + Skill Bank ID | Network, Certificates; public check at `/skill` | Public only when the student switched it on and a parent listed them. A private card looks the same as a missing ID. |
| S-Book pop-up quiz + Classroom Points | Teacher: S-Book. Student: pop-up on any school screen | Taking part and a right answer earn points. A wrong answer never costs points. Leaders set the points (0 to 20). |
| Recruiter and investor needs | `/talent`, `/sponsor`: "Describe who you need" | Free text. Every match shows reasons and evidence. Only students who agreed to be listed appear. |
| Nebula Global peers | Network: "Find peers" | Matches on interests, skills, goals and projects. Needs "open to collaborate". |
| Classroom Bird | Classroom reports tab | Coverage, engagement, teacher observations. A Head Master or admin reviews each. Alerts are reasons to look, never proof. |
| Audit log | Classroom reports tab (admin, HM) | Who opened or changed monitoring records and linked robots. |
| Smart Bubble robot | Reports tab to link; API in `docs/SMART-BUBBLE.md` | Hardware NOT VERIFIED. |
