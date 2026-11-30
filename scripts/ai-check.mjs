/**
 * Checks a Gemini key and its three models without generating anything. Prints no
 * secret. It runs only when Gemini's use for children is recorded as permitted.
 * Other providers are checked with: npm run test:live:providers
 * Run: npm run ai:check
 */
import { existsSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const setting = (name) => process.env[name]?.trim() ?? '';
const on = (name) => /^(1|true|yes)$/i.test(setting(name));
const approved = (list) => setting(list).toLowerCase().split(/[\s,]+/).includes('gemini');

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
