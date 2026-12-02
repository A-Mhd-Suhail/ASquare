import { ADMIN_COOKIE, cookieValue, verifyToken } from '@/lib/server/auth';
import { zeroBillingStatus } from '@/lib/providers/zero-billing';
import { json, runtime } from '@/lib/server/runtime';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { config, ledger } = runtime();
  if (!verifyToken(config, 'admin', cookieValue(request, ADMIN_COOKIE))) return json({ error: 'Sign in as administrator.' }, 401);
  try {
    return json({ ...(await ledger.report()), zeroBilling: zeroBillingStatus(config) });
  } catch (error) {
    console.error(error);
    return json({ error: 'The usage records could not be read.' }, 500);
  }
}
