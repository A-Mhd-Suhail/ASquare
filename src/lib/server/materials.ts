/**
 * Uploaded books and syllabuses: only the words read from them, one file per book
 * in the app's data folder, filed under the student. The original is not kept.
 */
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SupabaseDocuments } from './documents';
import { runtime } from './runtime';

export interface MaterialPage { n: number; text: string; method: 'text' | 'ocr' }
export interface Material {
  id: string;
  title: string;
  fileName: string;
  kind: 'pdf' | 'image';
  at: string;
  /** Pages in the file, readable or not. */
  totalPages: number;
  pages: MaterialPage[];
  owner?: string;
}
export type MaterialSummary = Omit<Material, 'pages' | 'owner'> & { readablePages: number[]; ocrPages: number };

export const MAX_MATERIALS = 20;
const BROKEN_INDIC = /(?:^|\s)[\u0BBE-\u0BCD\u0BD7\u0C00-\u0C03\u0C3E-\u0C56]|[\u0BBE-\u0BCC\u0C3E-\u0C4C][\u0BBE-\u0BCC\u0BD7\u0C3E-\u0C4C]|[\u0C02\u0C03]{2}/g;
const SAFE = /^[A-Za-z0-9_-]{8,64}$/;

/** What the app needs from wherever books are kept: a folder on disk, or the database. */
export interface Materials {
  get(studentRef: string, id: string, owner?: string): Promise<Material | null>;
  list(studentRef: string, owner?: string): Promise<MaterialSummary[]>;
  add(studentRef: string, material: Material): Promise<void>;
  totalBytes(): Promise<number>;
  remove(studentRef: string, id: string, owner?: string): Promise<boolean>;
  removeAll(studentRef: string, owner?: string): Promise<void>;
}

const summary = ({ pages, owner: _owner, ...rest }: Material): MaterialSummary => {
  void _owner;
  return { ...rest, readablePages: pages.filter((p) => p.text.trim()).map((p) => p.n), ocrPages: pages.filter((p) => p.method === 'ocr').length };
};

export class MaterialStore implements Materials {
  constructor(private readonly directory: string) {}

  private folder(studentRef: string) {
    if (!SAFE.test(studentRef)) throw new Error('Bad student reference.');
    return path.join(this.directory, studentRef);
  }

  async get(studentRef: string, id: string, owner?: string): Promise<Material | null> {
    if (!SAFE.test(id)) return null;
    try {
      const found = JSON.parse(await readFile(/* turbopackIgnore: true */ path.join(this.folder(studentRef), `${id}.json`), 'utf8')) as Material;
      // A signed-in parent's upload is theirs alone.
      return found.owner && found.owner !== owner ? null : found;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  async list(studentRef: string, owner?: string): Promise<MaterialSummary[]> {
    const names = await readdir(/* turbopackIgnore: true */ this.folder(studentRef)).catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return [] as string[]; throw error; });
    const found = await Promise.all(names.filter((n) => n.endsWith('.json')).map((n) => this.get(studentRef, n.slice(0, -5), owner)));
    return found.filter((m): m is Material => m !== null).sort((a, b) => b.at.localeCompare(a.at)).map(summary);
  }

  async add(studentRef: string, material: Material): Promise<void> {
    const folder = this.folder(studentRef);
    await mkdir(/* turbopackIgnore: true */ folder, { recursive: true, mode: 0o700 });
    const file = path.join(folder, `${material.id}.json`);
    await writeFile(/* turbopackIgnore: true */ `${file}.tmp`, JSON.stringify(material), { encoding: 'utf8', mode: 0o600 });
    await rename(/* turbopackIgnore: true */ `${file}.tmp`, file);
  }

  /** Everything stored for every student, in bytes. Used to stop uploads before a free allowance or a disk is used up. */
  async totalBytes(): Promise<number> {
    let total = 0;
    const folders = await readdir(/* turbopackIgnore: true */ this.directory).catch(() => [] as string[]);
    for (const folder of folders) {
      if (!SAFE.test(folder)) continue;
      const files = await readdir(/* turbopackIgnore: true */ path.join(this.directory, folder)).catch(() => [] as string[]);
      for (const file of files) total += (await stat(/* turbopackIgnore: true */ path.join(this.directory, folder, file)).catch(() => null))?.size ?? 0;
    }
    return total;
  }

  async remove(studentRef: string, id: string, owner?: string): Promise<boolean> {
    if (!(await this.get(studentRef, id, owner))) return false;
    await rm(/* turbopackIgnore: true */ path.join(this.folder(studentRef), `${id}.json`), { force: true });
    return true;
  }

  async removeAll(studentRef: string, owner?: string): Promise<void> {
    for (const material of await this.list(studentRef, owner)) await this.remove(studentRef, material.id, owner);
  }
}

/** Books kept in the database, so they survive restarts and are the same on every server instance. */
export class SupabaseMaterialStore implements Materials {
  constructor(private readonly documents: SupabaseDocuments) {}

  private key(studentRef: string, id: string) {
    if (!SAFE.test(studentRef) || !SAFE.test(id)) throw new Error('Bad reference.');
    return `${studentRef}/${id}`;
  }

  async get(studentRef: string, id: string, owner?: string): Promise<Material | null> {
    if (!SAFE.test(id) || !SAFE.test(studentRef)) return null;
    const found = (await this.documents.read<Material>('materials', this.key(studentRef, id)))?.doc ?? null;
    // A signed-in parent's upload is theirs alone.
    return found && (!found.owner || found.owner === owner) ? found : null;
  }

  async list(studentRef: string, owner?: string): Promise<MaterialSummary[]> {
    if (!SAFE.test(studentRef)) throw new Error('Bad student reference.');
    const keys = await this.documents.keys('materials', `${studentRef}/`);
    const found = await Promise.all(keys.map((k) => this.get(studentRef, k.slice(studentRef.length + 1), owner)));
    return found.filter((m): m is Material => m !== null).sort((a, b) => b.at.localeCompare(a.at)).map(summary);
  }

  async add(studentRef: string, material: Material): Promise<void> {
    const key = this.key(studentRef, material.id);
    // A new book gets a fresh random id, so a first write is the only case; an existing one is replaced.
    const row = await this.documents.read<Material>('materials', key);
    if (!(await this.documents.write('materials', key, material, row ? row.version : null))) throw new Error('That book was changed at the same time. Try again.');
  }

  totalBytes(): Promise<number> { return this.documents.totalBytes('materials'); }

  async remove(studentRef: string, id: string, owner?: string): Promise<boolean> {
    if (!(await this.get(studentRef, id, owner))) return false;
    await this.documents.remove('materials', this.key(studentRef, id));
    return true;
  }

  async removeAll(studentRef: string, owner?: string): Promise<void> {
    for (const material of await this.list(studentRef, owner)) await this.remove(studentRef, material.id, owner);
  }
}

/** Refuses every use when the database is meant to hold the books but is not set up. */
class UnavailableMaterials implements Materials {
  constructor(private readonly reason: string) {}
  private fail(): never { throw new Error(this.reason); }
  get(): never { return this.fail(); }
  list(): never { return this.fail(); }
  add(): never { return this.fail(); }
  totalBytes(): never { return this.fail(); }
  remove(): never { return this.fail(); }
  removeAll(): never { return this.fail(); }
}

export function materialStore(): Materials {
  const { config, documents } = runtime();
  if (config.stateStore === 'supabase') return documents ? new SupabaseMaterialStore(documents) : new UnavailableMaterials('Server storage is not set up (SUPABASE_SERVICE_ROLE_KEY).');
  return new MaterialStore(path.join(config.dataDir, 'materials'));
}

/**
 * Fonts that do not say which letters they hold give boxes and symbols instead of
 * words. Tamil and Telugu text is often pulled from a PDF in the wrong order, which
 * shows as vowel signs that no real word could contain.
 */
export function garbled(text: string): boolean {
  if (!text) return false;
  const composed = text.normalize('NFC');
  // A vowel sign with no letter before it, or two in a row.
  const broken = composed.match(BROKEN_INDIC)?.length ?? 0;
  if (broken && broken / composed.length > 0.005) return true;
  const odd = text.match(/[\uFFFD\uE000-\uF8FF\u0000-\u0008\u000e-\u001f]/g)?.length ?? 0;
  return odd / text.length > 0.2;
}
