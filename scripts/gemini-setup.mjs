/**
 * Asks a grown-up the questions only they can answer before Google Gemini may speak
 * for the teacher, and records the answers in .env.local. Nothing is sent anywhere.
 * It runs only for a person at a keyboard. Start it by double-clicking "Gemini Setup.command".
 * The Gemini key itself is never asked for here: it goes into .env.local by hand.
 */
import { chmodSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';

export const QUESTIONS = [
  'Is your Gemini key from a Google project with BILLING switched on (a paid project)?\n  On Google’s unpaid tier, Google may use what is sent to improve its products and\n  people may read it. Check at https://aistudio.google.com/usage',
  'Do you accept that Gemini may charge you? This app stops at its own daily limit\n  but cannot see your Google bill.',
  'Google’s Gemini API terms (effective 23 March 2026) say the API must not be used in an\n  app directed to, or likely to be accessed by, anyone under 18. Do you have Google’s\n  WRITTEN permission for this app, or do the terms now allow it?',
  'Have you yourself looked into your duties for children’s data (in India, the DPDP Act,\n  including parents’ verifiable consent), and do you approve sending the teacher’s\n  sentences to Google to be spoken?',
];

const TOKEN = 'gemini';

/** Where the permission is written: a link or document and a date, typed by the person. */
export function validReference(text) {
  const t = text.trim();
  return t.length >= 12 && t.length <= 200 && /[a-z]/i.test(t) && /\d/.test(t) && !/[<>]/.test(t) && !/^(yes|no|none|n\/a|ok|test)\b/i.test(t);
}

/** True when the Gemini key line holds something. Its value is never read out. */
export const hasKey = (text) => /^GEMINI_API_KEY=\s*\S+/m.test(text);

/** The new file. Approval is recorded only if every answer is yes and a reference and name are given. */
export function apply(text, answers, reference, name, now = new Date()) {
  const who = name.replace(/[\r\n"'`$\\#]/g, ' ').trim().slice(0, 60);
  const note = reference.replace(/[\r\n"'`$\\#]/g, ' ').trim().slice(0, 200);
  const approved = answers.length === QUESTIONS.length && answers.every(Boolean) && validReference(reference) && who.length > 0;
  const current = (key) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1].replace(/^["']|["']$/g, '').trim() ?? '';
  const others = (key) => current(key).split(/[\s,]+/).filter((v) => v && v.toLowerCase() !== TOKEN);
  const changes = {
    GEMINI_CHILD_APP_APPROVED: String(approved),
    GEMINI_CHILD_USE_PERMISSION: approved ? `"${who}, ${now.toISOString().slice(0, 10)}: ${note}"` : '',
    PRIVACY_APPROVED_PROVIDERS: [...others('PRIVACY_APPROVED_PROVIDERS'), ...(approved ? [TOKEN] : [])].join(','),
    PAID_APPROVED_PROVIDERS: [...others('PAID_APPROVED_PROVIDERS'), ...(approved ? [TOKEN] : [])].join(','),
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
    console.error('These questions must be answered by a person at a keyboard. Double-click "Gemini Setup.command".');
    process.exit(1);
  }
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.env.local');
  if (!existsSync(file)) { console.error('The settings file .env.local was not found.'); process.exit(1); }
  const text = readFileSync(file, 'utf8');
  if (!hasKey(text)) {
    console.error('There is no Gemini key in .env.local yet. Open .env.local, put your key after GEMINI_API_KEY= (no quotes, no spaces), save, and run this again.');
    process.exit(1);
  }
  const ask = createInterface({ input: process.stdin, output: process.stdout });
  console.log('\nAI Visual Teacher: letting Google Gemini speak for the teacher (Groq stays the teacher)\n');
  console.log('Answer honestly. If you have not done something, answer no. Never answer yes just');
  console.log('to make the app work: with a "no" nothing is sent to Google and the Mac’s own voice is used.');
  console.log('Run this again with a "no" at any time to switch Gemini off.\n');
  const answers = [];
  let reference = '';
  for (const [index, question] of QUESTIONS.entries()) {
    const reply = await ask.question(`${index + 1}. ${question}\n  Type yes or no: `);
    answers.push(/^\s*yes\s*$/i.test(reply));
    console.log('');
    if (!answers.at(-1)) break;
    if (index === 2) {
      reference = await ask.question('  Type where Google’s permission is written: a link or document name AND its date.\n  Type it yourself: ');
      console.log('');
      if (!validReference(reference)) { console.log('  That does not look like a link or document with a date, so it is not accepted.\n'); answers[answers.length - 1] = false; break; }
    }
  }
  const all = answers.length === QUESTIONS.length && answers.every(Boolean);
  const name = all ? await ask.question('Your name, to record that you answered these: ') : '';
  ask.close();
  writeFileSync(file, apply(text, answers, reference, name), { mode: 0o600 });
  chmodSync(file, 0o600);
  console.log(all && name.trim()
    ? '\nSaved. Gemini is approved on this computer. It may charge your Google project.\nNext: in the app, open Parent area > Permission and privacy, and give permission for the cloud voice for each child.\n'
    : '\nSaved: Gemini stays switched off. Nothing will be sent to Google.\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
