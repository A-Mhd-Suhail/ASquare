import type { Metadata } from 'next';
import { SiteHeader } from '@/components/ui/SiteHeader';

export const metadata: Metadata = { title: 'How information is handled' };

const SECTIONS: [string, string[]][] = [
  ['What is asked for', ['A nickname, a class, subjects, a picture and a voice permission. No full name, address, phone number, school, photograph or date of birth is requested.']],
  ['Where learning data is kept', ['Without a cloud account, profiles, lessons and progress are stored only in this browser. Clearing the browser data removes them.', 'If this site has cloud accounts and a parent signs in, the same information is stored in that database, protected so each family can only read its own records.', 'This browser keeps the last 30 lessons per child and deletes older ones. A cloud account shows the last 30; older records stay in it until a parent deletes the lesson history or the learner.']],
  ['What is sent away', ['Built-in lessons send the question to this site’s server only.', 'No outside AI or speech service is used unless the person running this site has chosen it and recorded their approval of how it handles children’s data. The Setup tab in the Parent area names every service that is switched on.', 'When an AI teacher is switched on, questions that need it are sent to it with the class level, language and current lesson text. The nickname is not sent. Phone numbers, email addresses and ID numbers in a question or in the text sent with it are removed first. This catches common formats only, so children should not type or say personal details.', 'The server keeps counts of requests, token use and cost against a random learner number. It does not keep question text or answers in its usage records. An outside service may keep what it receives under its own terms.']],
  ['Voice', ['This app does not save voice recordings. Recently spoken teacher sentences are held in the server’s memory so they can be replayed.', 'Speech is recognised on the device where the browser can do that. Browser services that send audio to the browser maker are used only if the person running this site has approved them. If a speech service is set up, one short recording is sent to it to be turned into text, and the teacher’s words are sent to it to be spoken. A recording cannot have personal details removed before it is sent.', '“Stop when I speak” measures loudness inside the browser. Nothing is sent until speech starts a question.']],
  ['No advertising or tracking', ['There are no advertisements, analytics trackers or behavioural profiling. A parent can export or delete all data from the Parent area.']],
  ['A note for operators', ['India’s Digital Personal Data Protection Act 2023 and Rules 2025 require verifiable parental consent for processing a child’s data, with the children’s provisions scheduled to take effect in 2027. The tick box in this app records a declaration; it is not verifiable consent. Whoever offers this service publicly must add a verification method and obtain legal advice.']],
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
