import { createClient } from '@supabase/supabase-js';
import { sameOrigin, supabaseUserId } from '@/lib/server/auth';
import { json, runtime, withStorage } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

/** Deletes the signed-in parent's account. The database removes their learners and lessons with it. */
async function handleDELETE(request: Request) {
  if (!sameOrigin(request)) return json({ error: 'Not allowed.' }, 403);
  const { config } = runtime();
  const user = await supabaseUserId(config, request);
  if (!user) return json({ error: 'Sign in first.' }, 401);
  if (!config.supabase?.serviceKey) return json({ error: 'This site cannot delete accounts by itself. Ask the person who runs it.' }, 503);
  const admin = createClient(config.supabase.url, config.supabase.serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await admin.auth.admin.deleteUser(user);
  if (error) {
    console.error(`Account deletion failed: ${error.message.slice(0, 160)}`);
    return json({ error: 'The account could not be deleted. Please try again.' }, 500);
  }
  return json({ ok: true });
}

export const DELETE = withStorage(handleDELETE);
