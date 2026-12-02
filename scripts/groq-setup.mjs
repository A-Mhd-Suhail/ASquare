/**
 * Asks a grown-up the questions only they can answer before Groq may be used, and
 * records the answers in .env.local. Nothing is sent anywhere. It runs only for a
 * person at a keyboard. Start it by double-clicking "Groq Setup.command".
 */
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

export const QUESTIONS = [
  'Are you the holder of the Groq account, and are you 18 or older?\n  (Groq’s agreement does not allow anyone younger.)',
  'Is that Groq account on the FREE plan, with no payment method added?\n  Check at https://console.groq.com/settings/billing',
  'Have you read Groq’s Services Agreement, including that you alone are responsible\n  for the laws that apply when children use this app?\n  https://console.groq.com/docs/legal/services-agreement',
  'Have you yourself looked into your duties for children’s data (in India, the DPDP Act,\n  including parents’ verifiable consent), and do you approve sending a child’s typed and\n  spoken questions and lesson text to Groq in the United States?',
];

/** Asked only after four yeses. Answering no changes nothing else. */
export const PHOTO_QUESTION = 'Optional. May a photo of a child’s written work also be sent to Groq, to read the handwriting?\n  If no, photos are read only on this computer (English letters and digits).';

const TOKEN = 'groq';

/** The new file. Approval is recorded only if every answer is yes and a name is given. */
export function apply(text, answers, name, now = new Date(), photos = false) {
  const who = name.replace(/[\r\n"'`$\\#]/g, ' ').trim().slice(0, 60);
  const approved = answers.length === QUESTIONS.length && answers.every(Boolean) && who.length > 0;
  const current = (key) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1].replace(/^["']|["']$/g, '').trim() ?? '';
  const others = (key) => current(key).split(/[\s,]+/).filter((v) => v && v.toLowerCase() !== TOKEN);
  const changes = {
    // Whatever the answers, nothing may be charged for.
    GROQ_FREE_TIER_ONLY: 'true',
    GROQ_ACCOUNT_HOLDER_ADULT: String(approved),
    GROQ_CHILD_APP_APPROVED: String(approved),
    GROQ_CHILD_USE_REVIEW: approved ? `"${who}, ${now.toISOString().slice(0, 10)}: confirmed age 18+, free plan, Groq agreement and children’s data duties"` : '',
    PRIVACY_APPROVED_PROVIDERS: [...others('PRIVACY_APPROVED_PROVIDERS'), ...(approved ? [TOKEN] : [])].join(','),
    PAID_APPROVED_PROVIDERS: others('PAID_APPROVED_PROVIDERS').join(','),
    GROQ_VISION_ENABLED: String(approved && photos === true),
  };
  let result = text;
  for (const [key, value] of Object.entries(changes)) {
    const line = new RegExp(`^${key}=.*$`, 'gm');
    if (line.test(result)) result = result.replace(line, () => `${key}=${value}`);
    else result = `${result}${result && !result.endsWith('\n') ? '\n' : ''}${key}=${value}\n`;
  }
  return result;
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    console.error('These questions must be answered by a person at a keyboard. Double-click "Groq Setup.command".');
    process.exit(1);
  }
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env.local');
  if (!existsSync(file)) { console.error('The settings file .env.local was not found.'); process.exit(1); }
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  console.log('\nAI Visual Teacher: switching on the Groq AI teacher (free plan only)\n');
  console.log('Answer honestly. If you have not done something, answer no. Never answer yes just');
  console.log('to make the app work: with a "no" the built-in lessons keep working and nothing');
  console.log('is sent to Groq. Run this again with a "no" at any time to switch Groq off.\n');
  const answers = [];
  for (const [index, question] of QUESTIONS.entries()) {
    const reply = await ask.question(`${index + 1}. ${question}\n  Type yes or no: `);
    answers.push(/^\s*yes\s*$/i.test(reply));
    console.log('');
    if (!answers.at(-1)) break;
  }
  const all = answers.length === QUESTIONS.length && answers.every(Boolean);
  const photos = all && /^\s*yes\s*$/i.test(await ask.question(`5. ${PHOTO_QUESTION}\n  Type yes or no: `));
  const name = all ? await ask.question('\nYour name, to record that you answered these: ') : '';
  ask.close();
  const next = apply(readFileSync(file, 'utf8'), answers, name, new Date(), photos);
  writeFileSync(file, next, { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(all && name.trim()
    ? '\nSaved. The AI teacher is approved on this computer. Billing is not enabled.\nNext: in the app, open Parent area > Permission and privacy, and give permission for your child.\n'
    : '\nSaved: Groq stays switched off. Nothing will be sent to it.\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
