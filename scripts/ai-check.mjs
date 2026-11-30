/**
 * Checks a Gemini key and model without generating any text. Prints no secret.
 * It runs only when Google's permission for use with children is recorded.
 * Other providers are checked with: npm run test:live:providers
 * Run: npm run ai:check
 */
import { existsSync } from 'node:fs';
import { GoogleGenAI } from '@google/genai';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const setting = (name) => process.env[name]?.trim() ?? '';
const provider = setting('AI_PRIMARY_PROVIDER') || 'none';
const model = setting('GEMINI_MODEL') || 'gemini-3.8-flash';

console.log(`Main AI: ${provider}.`);
if (provider !== 'gemini') {
  console.log('Nothing to check here. This script is for Gemini only. The Setup tab in the Parent area shows what is on, and npm run test:live:providers tests approved providers.');
  process.exit(0);
}
const approved = (list) => setting(list).toLowerCase().split(/[\s,]+/).includes('gemini');
if (setting('GEMINI_CHILD_USE_PERMISSION').length < 12 || !approved('PRIVACY_APPROVED_PROVIDERS') || !approved('PAID_APPROVED_PROVIDERS')) {
  console.error('Gemini is switched off: Google’s terms do not allow use in services for under-18s. Nothing was sent. See docs/AI-PROVIDERS.md.');
  process.exit(1);
}
const key = setting('GEMINI_API_KEY');
if (!key) { console.error('GEMINI_API_KEY is empty. Add it to .env.local.'); process.exit(1); }

try {
  const ai = new GoogleGenAI({ vertexai: false, apiVersion: 'v1beta', apiKey: key, ...(setting('GEMINI_BASE_URL') ? { httpOptions: { baseUrl: setting('GEMINI_BASE_URL') } } : {}) });
  await ai.models.get({ model, config: { abortSignal: AbortSignal.timeout(15_000) } });
  console.log(`OK: the key works and ${model} is available to it. Nothing was generated.`);
} catch (error) {
  const status = error?.status;
  const reason = status === 404 ? `${model} is not available to this Google AI Studio project. Choose a model the project lists and set GEMINI_MODEL.`
    : status === 400 || status === 401 || status === 403 ? 'Google rejected the key. Check GEMINI_API_KEY in Google AI Studio.'
    : status === 429 ? 'Google is limiting requests for this project. Wait and try again.'
    : 'Google could not be reached. Check the internet connection.';
  console.error(`FAILED${status ? ` (HTTP ${status})` : ''}: ${reason}`);
  process.exit(1);
}
