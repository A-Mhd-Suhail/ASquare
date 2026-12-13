'use client';

import type { ServerStatus } from '@/lib/client/status';

/** What is done and what is left before the Groq AI teacher can answer, in the order to do it. */
export function GroqSteps({ status, refresh }: { status: ServerStatus; refresh: () => Promise<void> }) {
  const { setup } = status.groq;
  const approved = setup.adult && setup.childUse && setup.privacy;
  const ready = status.ai.configured;
  const steps: { name: string; done: boolean; how: React.ReactNode }[] = [
    { name: 'Groq key saved', done: setup.key, how: 'The person who runs this app saves the key in the settings file.' },
    {
      name: 'Free plan only', done: setup.freeTierOnly,
      how: setup.freeTierOnly ? 'The app asks for nothing that Groq charges for. Keep the Groq account free of any payment method: the app cannot see your plan.' : 'Step 3 switches this on.',
    },
    {
      name: 'A grown-up’s answers', done: setup.freeTierOnly ? approved : setup.childUse && setup.privacy && setup.spending,
      how: <>On the computer that runs this app, open the project folder and double-click <strong>Groq Setup.command</strong>. It asks the account holder, who must be 18 or older, four yes or no questions. Then press <strong>Check again</strong>.</>,
    },
  ];
  return (
    <section className="panel space-y-3" aria-labelledby="groq-steps" data-testid="groq-steps">
      <h2 id="groq-steps" className="text-xl font-bold">{ready ? 'The AI teacher is switched on' : 'The AI teacher is switched off'}</h2>
      {!ready && <p>Questions that need AI are not answered yet, and nothing is sent to Groq. Built-in lessons work.</p>}
      <ol className="space-y-2">
        {steps.map((step, index) => (
          <li key={step.name} className="rounded-xl bg-paper p-3">
            <p className="font-bold">{index + 1}. {step.name}: <span className={step.done ? 'text-leaf' : 'text-danger'}>{step.done ? 'Done' : 'Not done'}</span></p>
            {(!step.done || (step.name === 'Free plan only')) && <p className="text-sm">{step.how}</p>}
          </li>
        ))}
        <li className="rounded-xl bg-paper p-3">
          <p className="font-bold">4. Permission for each child</p>
          <p className="text-sm">{ready ? <>In the Parent area, under <strong>Permission</strong>, tick what may be sent, tick “I am 18 or older”, and press <strong>Give permission</strong>.</> : 'This appears in the Parent area, under Permission, after steps 1 to 3.'}</p>
        </li>
      </ol>
      <button type="button" className="btn btn-quiet" onClick={() => void refresh()}>Check again</button>
    </section>
  );
}
