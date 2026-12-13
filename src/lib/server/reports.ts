import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { redactPersonal } from '../teaching/safety';
import { StorageUnavailable } from './documents';
import { AttemptLimiter } from './auth';
import { runtime } from './runtime';

/** An AI answer someone marked as wrong or worrying, sent to the person running the app. No name or learner number is kept. */
export interface SentReport { id: string; at: string; title: string; question: string; answer: string }

/** Only the newest are kept, so the inbox cannot grow without limit. */
const MAX = 200;
interface Inbox { reports: SentReport[] }
const empty = (): Inbox => ({ reports: [] });

export const reportLimit = new AttemptLimiter(20, 10 * 60_000);

let queue: Promise<unknown> = Promise.resolve();

async function inbox<R>(work: (data: Inbox) => R, write: boolean): Promise<R> {
  const { config, documents } = runtime();
  if (config.stateStore === 'supabase') {
    if (!documents) throw new StorageUnavailable();
    return documents.transact('reports', 'inbox', empty, work, write);
  }
  const run = queue.then(async () => {
    const file = path.join(config.dataDir, 'reports.json');
    const data = await readFile(file, 'utf8').then((text) => JSON.parse(text) as Inbox, empty);
    const result = work(data);
    if (write) {
      await mkdir(config.dataDir, { recursive: true });
      await writeFile(`${file}.tmp`, JSON.stringify(data));
      await rename(`${file}.tmp`, file);
    }
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function saveReport(report: { title: string; question: string; answer: string }): Promise<void> {
  const entry: SentReport = {
    id: crypto.randomUUID(), at: new Date().toISOString(), title: redactPersonal(report.title).slice(0, 120),
    question: redactPersonal(report.question).slice(0, 500), answer: redactPersonal(report.answer).slice(0, 1500),
  };
  await inbox((data) => { data.reports = [entry, ...data.reports].slice(0, MAX); }, true);
}

export const listReports = () => inbox((data) => data.reports, false);
