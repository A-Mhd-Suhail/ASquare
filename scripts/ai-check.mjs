/**
 * Checks the key and models of the chosen provider without generating anything. Prints no
 * secret. Groq and Gemini are checked; each runs only when its own switch and approvals are recorded.
 * Other providers are checked with: npm run test:live:providers
 * Run: npm run ai:check
 */
import { existsSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const setting = (name) => process.env[name]?.trim() ?? '';
const on = (name) => /^(1|true|yes)$/i.test(setting(name));
const approved = (list, provider = 'gemini') => setting(list).toLowerCase().split(/[\s,]+/).includes(provider);

async function checkGemini() {
  // What is filled in, without showing it.
  for (const name of ['GEMINI_API_KEY', 'GEMINI_CHILD_USE_PERMISSION']) console.log(`${name}: ${setting(name) ? 'filled in' : 'empty'}`);
  console.log(`GEMINI_CHILD_APP_APPROVED: ${on('GEMINI_CHILD_APP_APPROVED') ? 'true' : 'false'}`);
  console.log(`Privacy approval for gemini: ${approved('PRIVACY_APPROVED_PROVIDERS') ? 'yes' : 'no'}`);
  console.log(`Spending approval for gemini: ${approved('PAID_APPROVED_PROVIDERS') ? 'yes' : 'no'}`);

  if (!on('GEMINI_CHILD_APP_APPROVED') || setting('GEMINI_CHILD_USE_PERMISSION').length < 12 || !approved('PRIVACY_APPROVED_PROVIDERS') || !approved('PAID_APPROVED_PROVIDERS')) {
    console.error('\nGemini is switched off: Google’s terms do not allow use in services for under-18s. Nothing was sent. See docs/AI-PROVIDERS.md.');
    process.exit(1);
  }
  const key = setting('GEMINI_API_KEY');
  if (!key) { console.error('\nGEMINI_API_KEY is empty. Add it to .env.local.'); process.exit(1); }

  const models = [
    ['Teaching', setting('GEMINI_TEACHING_MODEL') || setting('GEMINI_MODEL') || 'gemini-3.8-flash', 'GEMINI_TEACHING_MODEL'],
    ['Speech to text', setting('GEMINI_STT_MODEL') || 'gemini-3.5-transcribe', 'GEMINI_STT_MODEL'],
    ['Text to speech', setting('GEMINI_TTS_MODEL') || 'gemini-3.8-flash-lite-tts', 'GEMINI_TTS_MODEL'],
  ];
  const ai = new GoogleGenAI({ vertexai: false, apiVersion: 'v1beta', apiKey: key, ...(setting('GEMINI_BASE_URL') ? { httpOptions: { baseUrl: setting('GEMINI_BASE_URL') } } : {}) });
  console.log('');
  for (const [task, model, name] of models) {
    try {
      await ai.models.get({ model, config: { abortSignal: AbortSignal.timeout(15_000) } });
      console.log(`OK  ${task}: ${model} is available to this key.`);
    } catch (error) {
      const status = error?.status;
      const reason = status === 404 ? `${model} is not available to this project. Choose a model the project lists and set ${name}.`
        : status === 400 || status === 401 || status === 403 ? 'Google rejected the key. Check GEMINI_API_KEY in Google AI Studio.'
        : status === 429 ? 'Google is limiting requests for this project. Wait and try again.'
        : 'Google could not be reached. Check the internet connection.';
      console.error(`FAILED  ${task}${status ? ` (HTTP ${status})` : ''}: ${reason}`);
      process.exitCode = 1;
    }
  }
  console.log('\nNothing was generated.');
}

async function checkGroq() {
  const key = setting('GROQ_API_KEY');
  const review = setting('GROQ_CHILD_USE_REVIEW');
  const groqOn = on('GROQ_CHILD_APP_APPROVED');
  const privacy = approved('PRIVACY_APPROVED_PROVIDERS', 'groq');
  const paid = approved('PAID_APPROVED_PROVIDERS', 'groq');

  // What is filled in, without showing it.
  console.log(`GROQ_API_KEY: ${key ? 'filled in' : 'empty'}`);
  console.log(`GROQ_CHILD_USE_REVIEW: ${review ? 'filled in' : 'empty'}`);
  console.log(`GROQ_CHILD_APP_APPROVED: ${groqOn ? 'true' : 'false'}`);
  console.log(`Privacy approval for groq: ${privacy ? 'yes' : 'no'}`);
  const free = on('GROQ_FREE_TIER_ONLY');
  const adult = on('GROQ_ACCOUNT_HOLDER_ADULT');
  console.log(free ? 'Free-tier-only mode: on. No approval to be charged is needed or used.' : `Spending approval for groq: ${paid ? 'yes' : 'no'}`);
  if (free) console.log(`Account holder confirmed 18 or older: ${adult ? 'yes' : 'no'}`);

  if (!groqOn || review.length < 12 || !privacy || (free ? !adult : !paid)) {
    console.error('\nGroq is switched off. Nothing was sent. Double-click "Groq Setup.command", or see docs/API-KEY-SETUP.md.');
    console.error('\nNothing was generated.');
    process.exit(1);
  }
  if (!key) { console.error('\nGROQ_API_KEY is empty. Add GROQ_API_KEY to .env.local.'); process.exit(1); }

  const baseUrl = (setting('GROQ_BASE_URL') || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  let listed;
  try {
    const response = await fetch(`${baseUrl}/models`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
    if (response.status === 401 || response.status === 403) {
      console.error(`\nFAILED  Groq rejected the key (HTTP ${response.status}). Check GROQ_API_KEY in the Groq console.\n\nNothing was generated.`);
      process.exit(1);
    }
    if (response.status === 429) {
      console.error('\nFAILED  Groq is limiting requests for this key (HTTP 429). Wait and try again.\n\nNothing was generated.');
      process.exit(1);
    }
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = await response.json();
    listed = new Set((body?.data ?? []).map((model) => model?.id));
  } catch {
    // No connection, a timeout, or an unreadable reply.
    console.error('\nFAILED  Groq could not be reached. Check the internet connection.\n\nNothing was generated.');
    process.exit(1);
  }

  const models = [
    ['Teaching', setting('GROQ_CHAT_MODEL') || 'openai/gpt-oss-120b', 'GROQ_CHAT_MODEL'],
    ['Speech to text', setting('GROQ_STT_MODEL') || 'whisper-large-v3-turbo', 'GROQ_STT_MODEL'],
  ];
  if (setting('GROQ_STT_ACCURACY_LANGUAGES')) models.push(['Accurate speech to text', setting('GROQ_STT_ACCURACY_MODEL') || 'whisper-large-v3', 'GROQ_STT_ACCURACY_MODEL']);
  if (on('GROQ_TTS_ENABLED')) models.push(['English speech', setting('GROQ_TTS_MODEL') || 'canopylabs/orpheus-v1-english', 'GROQ_TTS_MODEL']);

  console.log('');
  for (const [task, model, name] of models) {
    if (listed.has(model)) console.log(`OK  ${task}: ${model} is listed for this key.`);
    else {
      console.error(`FAILED  ${task}: ${model} is not listed. Set ${name} to a listed model.`);
      process.exitCode = 1;
    }
  }
  console.log('\nNothing was generated.');
}

const provider = (setting('AI_PRIMARY_PROVIDER') || setting('AI_PROVIDER') || 'groq').toLowerCase();
if (provider === 'groq') await checkGroq();
else if (provider === 'gemini') await checkGemini();
else console.log(`This check covers groq and gemini only. For ${provider}, use: npm run test:live:providers`);
