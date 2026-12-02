/**
 * Reads uploaded books and photos of written work on the computer running the app,
 * using a small program built from scripts/reader. It needs a Mac with Apple's
 * command line tools. Files are written to a temporary folder and removed at once.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { access, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface ReadLine { text: string; confidence: number; box: [number, number, number, number] }
export interface ReadPage { n: number; text: string; method: 'text' | 'ocr'; lines?: ReadLine[] }
export interface ReadResult { totalPages: number; pages: ReadPage[]; paper: [number, number][] | null }

export class ReaderError extends Error {
  constructor(readonly reason: 'unavailable' | 'locked' | 'unreadable' | 'timeout', message: string) { super(message); this.name = 'ReaderError'; }
}

const UNAVAILABLE = 'Reading files needs this app to run on a Mac with Apple’s command line tools (run: xcode-select --install).';

const building = new Map<string, Promise<string>>();

async function program(dataDir: string): Promise<string> {
  if (process.platform !== 'darwin' || process.env.AVT_READER === 'off') throw new ReaderError('unavailable', UNAVAILABLE);
  const source = path.join(/* turbopackIgnore: true */ process.cwd(), 'scripts', 'reader', 'avt-read.swift');
  const code = await readFile(/* turbopackIgnore: true */ source).catch(() => { throw new ReaderError('unavailable', 'The file reader’s source is missing.'); });
  const built = path.resolve(/* turbopackIgnore: true */ dataDir, 'bin', `avt-read-${createHash('sha256').update(code).digest('hex').slice(0, 12)}`);
  if (await access(/* turbopackIgnore: true */ built).then(() => true, () => false)) return built;
  let work = building.get(built);
  if (!work) {
    // Built once, the first time it is needed. This takes up to a minute.
    work = (async () => {
      await mkdir(/* turbopackIgnore: true */ path.dirname(built), { recursive: true });
      const partial = `${built}.${process.pid}.partial`;
      try { await run('swiftc', ['-O', source, '-o', partial], { timeout: 180_000, maxBuffer: 4_000_000 }); }
      catch (error) { console.error('The file reader could not be built:', error); throw new ReaderError('unavailable', UNAVAILABLE); }
      await rename(partial, built);
      return built;
    })().finally(() => building.delete(built));
    building.set(built, work);
  }
  return work;
}

export async function readDocument(kind: 'pdf' | 'image', bytes: Uint8Array, dataDir: string): Promise<ReadResult> {
  const reader = await program(dataDir);
  const folder = await mkdtemp(path.join(os.tmpdir(), 'avt-read-'));
  try {
    const file = path.join(folder, kind === 'pdf' ? 'input.pdf' : 'input.img');
    await writeFile(file, bytes, { mode: 0o600 });
    const { stdout } = await run(reader, [kind, file], { timeout: 120_000, maxBuffer: 30_000_000 });
    return JSON.parse(stdout) as ReadResult;
  } catch (error) {
    const failed = error as { stderr?: string; killed?: boolean };
    if (failed.killed) throw new ReaderError('timeout', 'Reading the file took too long. Try a smaller file.');
    if (failed.stderr?.includes('locked')) throw new ReaderError('locked', 'This PDF is protected by a password, so it cannot be read.');
    console.error('Reading a file failed:', failed.stderr ?? error);
    throw new ReaderError('unreadable', 'This file could not be read. It may be damaged.');
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export type FileKind = 'pdf' | 'jpeg' | 'png';

/** Judged from the first bytes, whatever the file is called. */
export function fileKind(bytes: Uint8Array): FileKind | null {
  const starts = (...values: number[]) => values.every((v, i) => bytes[i] === v);
  if (starts(0x25, 0x50, 0x44, 0x46)) return 'pdf';
  if (starts(0xff, 0xd8, 0xff)) return 'jpeg';
  if (starts(0x89, 0x50, 0x4e, 0x47)) return 'png';
  return null;
}
