import Link from 'next/link';
import { SiteHeader } from '@/components/ui/SiteHeader';
import { DEMO_STUDENTS } from '@/lib/demo-people';
import { DEMO_PEOPLE } from '@/lib/demo-school';
import { DEMO_ROLES } from '@/lib/institution';

export const metadata = { title: 'Demos' };

const ROLE_ORDER = ['admin', 'hm', 'teacher', 'student', 'parent'] as const;

function Card({ name, detail, user, href, label, deep }: { name: string; detail: string; user: string; href: string; label: string; deep?: boolean }) {
  const Title = deep ? 'h4' : 'h3';
  return (
    <li className="panel flex flex-col gap-2 !p-4">
      <Title className="text-lg font-bold">{name}</Title>
      <p className="text-soft">{detail}</p>
      <p className="text-sm">User name: <code>{user}</code></p>
      <Link href={href} className="btn btn-primary mt-auto" aria-label={label}>Enter as {name}</Link>
    </li>
  );
}

export default function DemoPage() {
  return (
    <>
      <SiteHeader plain title="Demos" />
      <main id="main" className="page space-y-8">
        <div><h1 className="text-3xl font-bold">Try any portal</h1><p className="mt-1 text-soft">One click, no sign-in, no password. Every person, post and number here is made up and marked Demo. Nothing you do is saved or sent.</p></div>

        <section aria-label="Inside a school or college" className="space-y-5">
          <h2 className="text-2xl font-bold">Demo Public School (institution portal)</h2>
          {ROLE_ORDER.map((role) => (
            <div key={role} className="space-y-3">
              <h3 className="text-xl font-bold">{DEMO_ROLES[role]}s</h3>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {DEMO_PEOPLE.filter((p) => p.role === role).map((p) => <Card key={`${role}-${p.id}`} name={p.name} detail={p.detail} user={p.user} href={`/institution?demo=${role}&who=${p.id}`} deep label={`Enter as ${p.name}, ${p.detail}, in the school`} />)}
              </ul>
            </div>
          ))}
        </section>

        <section aria-label="Login chooser" className="space-y-3">
          <h2 className="text-2xl font-bold">One login, two places</h2>
          <p className="text-soft">What a student sees right after logging in: School or My Study Room. Each choice opens its own demo.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card name="Student login chooser" detail="Pick School or My Study Room, then switch from the top bar" user="demo_asha" href="/institution?demo=student&chooser=1" label="Enter as Student login chooser" />
          </ul>
        </section>

        <section aria-label="Nebula Network" className="space-y-3">
          <h2 className="text-2xl font-bold">Nebula Network (the Globe)</h2>
          <p className="text-soft">A made-up student network with {DEMO_STUDENTS.length + 1} students, posts, projects, certificates, friends, chats and Nebula Scores.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card name="Demo Asha" detail="Class 7 student with friends, posts and a score" user="demo_asha" href="/demo/network" label="Enter as Demo Asha in Nebula Network" />
          </ul>
        </section>

        <section aria-label="My Study Room" className="space-y-3">
          <h2 className="text-2xl font-bold">My Study Room</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card name="Demo Asha" detail="Streak, lessons, test history, certificates, games, a lesson and a doubt answer" user="demo_asha" href="/demo/study" label="Enter as Demo Asha in My Study Room" />
          </ul>
        </section>

        <section aria-label="Recruiters and investors" className="space-y-3">
          <h2 className="text-2xl font-bold">Recruiters and Investors</h2>
          <p className="text-soft">Both see the made-up students whose demo parents listed them. Students a demo parent hid are not shown.</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card name="Demo Software Company" detail="Recruiter with three open roles" user="demo.recruiter" href="/talent?demo=1" label="Enter as Demo Software Company in Recruiters" />
            <Card name="Demo Education Trust" detail="Investor who can offer support" user="demo.investor" href="/sponsor?demo=1" label="Enter as Demo Education Trust in Investors" />
          </ul>
        </section>

        <section aria-label="Site admin" className="space-y-3">
          <h2 className="text-2xl font-bold">Site admin</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Card name="Demo Owner" detail="A sample of the owner’s checking screen. It cannot change anything." user="demo.owner" href="/demo/admin" label="Enter as Demo Owner in Site admin" />
          </ul>
        </section>
      </main>
    </>
  );
}
