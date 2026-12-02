import { supabaseUserId } from './auth';
import { needsConsent, type Purpose } from './consent';
import { runtime } from './runtime';

export const CONSENT_NEEDED = {
  teaching: 'A grown-up needs to give permission for the AI teacher in the Parent area.',
  speech_to_text: 'A grown-up needs to give permission for voice questions in the Parent area. You can type your question.',
  text_to_speech: 'A grown-up needs to give permission for the cloud voice in the Parent area.',
  tests: 'A grown-up needs to give permission for AI tests in the Parent area.',
  materials: 'A grown-up needs to give permission for the AI teacher to use uploaded books in the Parent area.',
  written_work: 'A grown-up needs to give permission for AI reading of written work in the Parent area.',
} satisfies Record<Purpose, string>;

/** Whether this child's data may go to this provider. With `sending`, the use is logged. */
export function permission(request: Request, studentRef: string) {
  return async (purpose: Purpose, vendor: string, baseURL?: string, sending = false): Promise<boolean> => {
    if (!needsConsent(vendor, baseURL)) return true;
    const { config, consents } = runtime();
    const owner = (await supabaseUserId(config, request)) ?? undefined;
    if (!(await consents.allows(studentRef, purpose, vendor, owner))) return false;
    if (sending) await consents.used(studentRef, purpose, vendor);
    return true;
  };
}
