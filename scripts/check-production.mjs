/**
 * Checks the settings, files and build before the app is put on a server.
 * Prints names of settings only, never their values. Sends nothing anywhere.
 * Run: npm run check:production
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const SECRETS = ['GEMINI_API_KEY', 'ANTHROPIC_API_KEY', 'AZURE_SPEECH_KEY', 'SARVAM_API_KEY', 'AI_API_KEY', 'STT_API_KEY', 'TTS_API_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'APP_ACCESS_CODE', 'ADMIN_PASSCODE', 'APP_SECRET', 'GROQ_API_KEY'];
const REDIRECTS = ['GEMINI_BASE_URL', 'ANTHROPIC_BASE_URL', 'GROQ_BASE_URL', 'SARVAM_BASE_URL', 'AZURE_SPEECH_TTS_URL'];
const LIMITS = ['LIMIT_DAILY_USD', 'LIMIT_MONTHLY_USD', 'LIMIT_DAILY_REQUESTS', 'LIMIT_PER_STUDENT_DAILY', 'LIMIT_PER_SESSION', 'LIMIT_PER_MINUTE', 'LIMIT_DAILY_STT_MINUTES', 'LIMIT_DAILY_TTS_CHARS', 'GROQ_MAX_COMPLETION_TOKENS'];
const AI_PROVIDERS = ['groq', 'gemini', 'anthropic', 'openai-compatible', 'none', 'mock'];
const SPEECH_PROVIDERS = ['groq', 'gemini', 'azure', 'sarvam', 'openai-compatible', 'none'];

export function checkSettings(env) {
  const results = [];
  const value = (key) => env[key]?.trim() ?? '';
  const on = (key) => /^(1|true|yes)$/i.test(value(key));
  const check = (ok, message, level = 'fail') => results.push({ level: ok ? 'pass' : level, message });

  check(value('APP_SECRET').length >= 32, 'APP_SECRET is a random value of at least 32 characters.');
  const cloud = value('NEXT_PUBLIC_SUPABASE_URL') && value('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  const code = value('APP_ACCESS_CODE');
  check(code.length >= 12 || (!code && Boolean(cloud)), 'Parents can be told apart: APP_ACCESS_CODE has at least 12 characters, or cloud sign-in is set up.');
  check(value('ADMIN_PASSCODE').length >= 12, 'ADMIN_PASSCODE has at least 12 characters.');
  check(!code || code !== value('ADMIN_PASSCODE'), 'The access code and the administrator passcode differ.');
  check(value('AI_PRIMARY_PROVIDER') !== 'mock' && value('AI_PROVIDER') !== 'mock' && !value('AVT_ALLOW_MOCK'), 'The mock test teacher is not switched on.');
  check(!on('ALLOW_ANONYMOUS_AI'), 'ALLOW_ANONYMOUS_AI is off, so strangers cannot spend money.');
  const redirected = REDIRECTS.filter((k) => value(k));
  check(!redirected.length, redirected.length ? `Remove ${redirected.join(', ')}: provider addresses are redirected.` : 'No provider address is redirected.');
  check(!on('GROQ_CHILD_APP_APPROVED') || value('GROQ_CHILD_USE_REVIEW').length >= 12, 'GROQ_CHILD_APP_APPROVED is only on with a written review in GROQ_CHILD_USE_REVIEW of at least 12 characters.');
  if (on('GROQ_TTS_ENABLED')) results.push({ level: 'warn', message: 'Groq speech is a preview model and English only: check that children hear what the app says before use.' });
  const badLimits = LIMITS.filter((k) => value(k) && !(Number.isFinite(Number(value(k))) && Number(value(k)) >= 0));
  check(!badLimits.length, badLimits.length ? `These limits must be numbers of 0 or more: ${badLimits.join(', ')}.` : 'Every limit is a number of 0 or more.');
  const badProviders = [['AI_PRIMARY_PROVIDER', AI_PROVIDERS], ['STT_PROVIDER', SPEECH_PROVIDERS], ['TTS_PROVIDER', SPEECH_PROVIDERS]]
    .filter(([k, allowed]) => value(k) && !allowed.includes(value(k))).map(([k]) => k);
  check(!badProviders.length, badProviders.length ? `These providers are not supported: ${badProviders.join(', ')}.` : 'Every provider setting names a supported provider.');
  check(!on('GEMINI_CHILD_APP_APPROVED') || value('GEMINI_CHILD_USE_PERMISSION').length >= 12, 'GEMINI_CHILD_APP_APPROVED is only on with a written record in GEMINI_CHILD_USE_PERMISSION.');
  // Records are kept in the database when the host has no durable disk (Vercel), otherwise in a folder.
  const store = value('AVT_STATE_STORE') || (value('VERCEL') === '1' ? 'supabase' : 'file');
  if (store === 'supabase') {
    check(Boolean(value('NEXT_PUBLIC_SUPABASE_URL') && value('NEXT_PUBLIC_SUPABASE_ANON_KEY') && value('SUPABASE_SERVICE_ROLE_KEY')), 'Records are kept in Supabase, so NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are all set (and the migration supabase/migrations/20261206000000_server_state.sql is applied).');
  } else {
    const data = value('AVT_DATA_DIR');
    check(Boolean(data) && !data.startsWith('/tmp'), 'AVT_DATA_DIR names a folder that survives restarts (usage and permission records).');
    check(path.isAbsolute(data), 'AVT_DATA_DIR is a full path, on a disk that is backed up.', 'warn');
  }
  if (on('TRUST_PROXY')) check(false, 'TRUST_PROXY is on: only correct behind a proxy that sets X-Forwarded-For itself.', 'warn');
  results.push({ level: 'note', message: 'The app is not cleared for children, whatever this check says: verifiable parental consent, an age check, a named contact and provider approvals are still needed. See docs/KNOWN-LIMITATIONS.md.' });
  return results;
}

/** Every file under a folder, for the secret scan. */
function files(folder) {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    return entry.isDirectory() ? files(full) : [full];
  });
}

function checkProject(env) {
  const results = [];
  const check = (ok, message, level = 'fail') => results.push({ level: ok ? 'pass' : level, message });
  const [major, minor] = process.versions.node.split('.').map(Number);
  check(major > 22 || (major === 22 && minor >= 12), 'Node.js is 22.12 or newer.');
  try {
    const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n');
    check(!tracked.some((f) => /(^|\/)\.env(\..*)?$/.test(f) && !f.endsWith('.env.example')), 'No settings file with secrets is tracked by git.');
    check(!tracked.some((f) => f.startsWith('.data/')), 'No usage or permission records are tracked by git.');
  } catch {
    check(false, 'Git is not available here, so tracked files were not checked.', 'warn');
  }
  if (existsSync('.env.local')) check((statSync('.env.local').mode & 0o077) === 0, '.env.local can only be read by its owner (chmod 600 .env.local).', 'warn');
  const build = '.next';
  if (!existsSync(path.join(build, 'BUILD_ID'))) check(false, 'There is no production build to scan. Run npm run build.', 'warn');
  else {
    const secrets = SECRETS.map((k) => [k, env[k]?.trim() ?? '']).filter(([, v]) => v.length >= 8);
    const served = [path.join(build, 'static'), 'public'].filter(existsSync).flatMap(files);
    const leaked = secrets.filter(([, v]) => served.some((f) => readFileSync(f).includes(v))).map(([k]) => k);
    check(!leaked.length, leaked.length ? `These secrets appear in files sent to browsers: ${leaked.join(', ')}.` : `No secret appears in the ${served.length} files sent to browsers.`);
  }
  return results;
}

if (process.argv[1]?.endsWith('check-production.mjs')) {
  if (existsSync('.env.local')) process.loadEnvFile('.env.local');
  const results = [...checkProject(process.env), ...checkSettings(process.env)];
  const MARK = { pass: 'PASS', fail: 'FAIL', warn: 'WARN', note: 'NOTE' };
  for (const r of results) console.log(`${MARK[r.level]}  ${r.message}`);
  const failed = results.filter((r) => r.level === 'fail').length;
  console.log(failed ? `\n${failed} check${failed === 1 ? '' : 's'} failed. Fix them before putting this on a server.` : '\nNo check failed.');
  process.exit(failed ? 1 : 0);
}
