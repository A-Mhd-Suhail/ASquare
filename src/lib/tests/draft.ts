import type { Answer, Paper } from './types';

/** A test in progress, kept so a refresh does not lose it. */
export interface TestDraft {
  version: 1;
  attemptId: string;
  profileId: string;
  paper: Paper;
  retryOf?: string;
  index: number;
  /** In question order, one per answered question. */
  answers: Answer[];
  savedAt: string;
}

export const draftKey = (profileId: string) => `avt:v1:test-draft:${profileId}`;

const defaultStorage = (): Storage | undefined => {
  try {
    return globalThis.sessionStorage;
  } catch {
    return undefined;
  }
};

/** Saves the draft. Storage errors (private mode, quota) are swallowed: the test still works, it just is not kept. */
export function saveDraft(draft: TestDraft, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.setItem(draftKey(draft.profileId), JSON.stringify(draft));
  } catch {
    // Not kept. Nothing else to do.
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function isValidDraft(value: unknown, profileId: string): value is TestDraft {
  if (!isRecord(value)) return false;
  if (value.version !== 1 || value.profileId !== profileId) return false;
  if (typeof value.attemptId !== 'string' || typeof value.savedAt !== 'string') return false;
  if (value.retryOf !== undefined && typeof value.retryOf !== 'string') return false;

  const paper = value.paper;
  if (!isRecord(paper) || !Array.isArray(paper.questions)) return false;
  const questions = paper.questions as unknown[];

  const { index, answers } = value;
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > questions.length) return false;
  if (!Array.isArray(answers) || answers.length !== index) return false;

  return answers.every((answer, i) => isRecord(answer) && isRecord(questions[i]) && answer.questionId === questions[i].id);
}

/** Returns the saved draft for this profile, or null if there is none or it does not match. */
export function loadDraft(profileId: string, storage: Storage | undefined = defaultStorage()): TestDraft | null {
  let raw: string | null;
  try {
    raw = storage?.getItem(draftKey(profileId)) ?? null;
  } catch {
    return null;
  }
  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  return isValidDraft(parsed, profileId) ? parsed : null;
}

export function clearDraft(profileId: string, storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(draftKey(profileId));
  } catch {
    // Nothing to clear.
  }
}
