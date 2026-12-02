import type { Metadata } from 'next';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata: Metadata = { title: 'How information is handled' };

const SECTIONS: [string, string[]][] = [
  ['What is asked for', ['A nickname, a class, subjects, a picture, a five-digit PIN, and whether the microphone and camera may be used. No full name, address, phone number, school or date of birth is requested.', 'Only a scrambled copy (a hash) of the PIN is kept. The PIN keeps brothers and sisters out of each other’s lessons; it is not strong protection against someone who can use the browser’s developer tools.']],
  ['Tests, written work and books', ['Test questions, answers, marks and the lines read from written work are kept with the student’s lessons.', 'A camera picture or photo of written work is sent to this app’s own computer to be read, and is not saved. It goes to an outside service only if the owner switched on the AI reader, a parent allowed it, and the student ticks it for that picture.', 'For an uploaded book, the words read from it are saved on the computer running this app, under the student’s random number. The file itself is not kept. A parent or student can remove it under My books.', 'With permission for AI tests, the class, subject, topics and any written answers that need marking are sent to the AI service. With permission for uploaded books, the text of the chosen pages is sent.']],
  ['Where learning data is kept', ['Without a cloud account, profiles, lessons and progress are stored only in this browser. Clearing the browser data removes them.', 'If this site has cloud accounts and a parent signs in, the same information is stored in that database, protected so each family can only read its own records.', 'This browser keeps the last 30 lessons per child and deletes older ones. A cloud account shows the last 30; older records stay in it until a parent deletes the lesson history or the learner.']],
  ['What is sent away', ['Built-in lessons send the question to this site’s server only.', 'No outside AI or speech service is used unless the person running this site has chosen it, recorded their approval of how it handles children’s data, and a parent or guardian has given permission for that child. The Setup tab in the Parent area names every service that is switched on.', 'When an AI teacher is switched on and allowed, questions that need it are sent to it with the class level, language, approved subjects and current lesson text. The nickname is not sent. Phone numbers, email addresses and ID numbers in a question or in the text sent with it are removed first. This catches common formats only, so children should not type or say personal details.', 'An outside service may keep what it receives under its own terms.']],
  ['Permission', ['Permission is given for one child, for each purpose and provider, in the Parent area under “Permission and privacy”. It can be withdrawn there at any time, and it is asked again if the provider or this description changes. Deleting a learner withdraws it.', 'The app records the statement of someone who is signed in or knows the family code. It does not check their identity or age.']],
  ['What the server records', ['Counts of requests, token use and cost against a random learner number, and a log of permissions given, withdrawn and used, by day. Neither holds question text, answers or recordings.', 'The permission log is kept for at least a year, as the 2025 data protection rules ask for processing logs, and is then removed as new entries are written.']],
  ['Voice', ['This app does not save voice recordings. Recently spoken teacher sentences are held in the server’s memory so they can be replayed.', 'Speech is recognised on the device where the browser can do that. Browser services that send audio to the browser maker are used only if the person running this site has approved them. If a speech service is set up and allowed, one short recording is sent to it to be turned into text, and the teacher’s words are sent to it to be spoken. A recording cannot have personal details removed before it is sent. If it does not get through, it stays in the page’s memory only, so it can be sent again, until the next question or leaving the page.', '“Stop when I speak” listens inside the browser and keeps only the last second of sound in memory. Nothing is sent until speech starts a question; that last second is then included, so the first word is not lost.']],
  ['Your choices', ['Deleting a learner also deletes their test results, written-work checks and uploaded books.', 'A parent can export all learning data, delete lesson history or a learner, choose how long lessons are kept, withdraw permission, and read answers a child reported.', 'To ask about this information or to complain, contact the person running this site. Complaints may also be made to the Data Protection Board of India.']],
  ['No advertising or tracking', ['There are no advertisements, analytics trackers or behavioural profiling.']],
  ['A note for operators', ['India’s Digital Personal Data Protection Act 2023 treats anyone under 18 as a child. The 2025 Rules require verifiable consent of a parent, checked against reliable identity and age details, from 13 May 2027. This app does not do that check. Whoever offers it publicly must add one, name a contact person, plan for reporting data breaches, and obtain legal advice.']],
];

export default function Privacy() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="page max-w-3xl">
        <h1 className="text-3xl font-bold">How information is handled</h1>
        {SECTIONS.map(([title, lines]) => (
          <section key={title} className="mt-6"><h2 className="text-xl font-bold">{title}</h2>{lines.map((l) => <p key={l} className="mt-2">{l}</p>)}</section>
        ))}
      </main>
    </>
  );
}
