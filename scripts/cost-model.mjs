/**
 * What the testing plan would cost: 10 students, about 30 minutes each a day.
 * An ESTIMATE. Prices are published list prices checked on 1 December 2026;
 * sizes marked "measured" come from this app's own prompts and built-in lessons;
 * everything else is an assumption to be replaced with real usage.
 * Run: npm run cost:estimate  (optionally: -- --students 20 --usd-inr 90)
 */
export const PRICES = {
  /** Per million tokens. */
  teaching: {
    'openai/gpt-oss-120b': { currency: 'USD', input: 0.15, output: 0.6 },
    'openai/gpt-oss-20b': { currency: 'USD', input: 0.075, output: 0.3 },
    // The rate from 1 January 2027. Until then Google charges half.
    'gemini-3.8-flash': { currency: 'USD', input: 1.5, output: 7.5 },
    'claude-haiku-5-5': { currency: 'USD', input: 0.1, output: 0.5 },
    'claude-sonnet-5-5': { currency: 'USD', input: 2, output: 10 },
    'claude-opus-5-5': { currency: 'USD', input: 4, output: 20 },
    'sarvam-105b': { currency: 'INR', input: 10, output: 25 },
  },
  /** Per minute of audio. */
  stt: {
    // $0.04 and $0.111 an hour. Each recording is billed as at least ten seconds.
    'whisper-large-v3-turbo': { currency: 'USD', perMinute: 0.04 / 60, minSeconds: 10 },
    'whisper-large-v3': { currency: 'USD', perMinute: 0.111 / 60, minSeconds: 10 },
    // Google's blended estimate for audio in and text out.
    'gemini-3.5-transcribe': { currency: 'USD', perMinute: 0.005 },
    'gemini-3.5-transcribe-live (not used)': { currency: 'USD', perMinute: 0.009 },
    azure: { currency: 'USD', perMinute: 1 / 60 },
    sarvam: { currency: 'INR', perMinute: 0.49 },
  },
  /** Per million characters. */
  tts: {
    'device voices': { currency: 'USD', perMChar: 0 },
    'groq orpheus (English only, preview)': { currency: 'USD', perMChar: 22 },
    // Charged by audio token: these are the 2027 rates at about 590 characters a minute.
    'gemini-3.8-flash-lite-tts': { currency: 'USD', perMChar: 31 },
    'gemini-3.8-flash-tts': { currency: 'USD', perMChar: 47 },
    azure: { currency: 'USD', perMChar: 15 },
    'sarvam bulbul:v4-flash': { currency: 'INR', perMChar: 2000 },
    'sarvam bulbul:v3': { currency: 'INR', perMChar: 3000 },
  },
};

/** Measured on 1 December 2026 from the six built-in lessons at each class's speaking rate. */
export const MEASURED = { systemPromptChars: 7018, doubtPromptChars: 1889, spokenCharsPerMinute: 590, sentencesPerMinute: 21.3, replyCharsPerStep: 228 };

/**
 * One student's 30 minute session. The token figures allow for a system prompt
 * of about 2,100 tokens (measured characters at 4 per token, plus a margin),
 * Indian scripts costing more tokens than English, and some model reasoning.
 * None of this has been measured against a real model.
 */
export const SCENARIOS = {
  light: { aiCalls: 6, sttRequests: 6, inputTokens: 2200, outputTokens: 500, sttMinutes: 1, ttsChars: 4500, speakingShare: 0.25 },
  typical: { aiCalls: 12, sttRequests: 12, inputTokens: 2800, outputTokens: 1200, sttMinutes: 2, ttsChars: 8850, speakingShare: 0.5 },
  heavy: { aiCalls: 25, sttRequests: 25, inputTokens: 3800, outputTokens: 2500, sttMinutes: 5, ttsChars: 13_300, speakingShare: 0.75 },
};

/** Whole setups: one teaching model, one listener and one voice. */
export const SETUPS = [
  ['Groq, device voices (planned)', 'openai/gpt-oss-120b', 'whisper-large-v3-turbo', 'device voices'],
  ['Groq, accuracy listening, device voices', 'openai/gpt-oss-120b', 'whisper-large-v3', 'device voices'],
  ['Groq, smaller model, device voices', 'openai/gpt-oss-20b', 'whisper-large-v3-turbo', 'device voices'],
  ['Groq, Groq English voice (all speech in English)', 'openai/gpt-oss-120b', 'whisper-large-v3-turbo', 'groq orpheus (English only, preview)'],
  ['Gemini, lite voice', 'gemini-3.8-flash', 'gemini-3.5-transcribe', 'gemini-3.8-flash-lite-tts'],
  ['Gemini, higher quality voice', 'gemini-3.8-flash', 'gemini-3.5-transcribe', 'gemini-3.8-flash-tts'],
  ['Gemini, device voices', 'gemini-3.8-flash', 'gemini-3.5-transcribe', 'device voices'],
  ['Claude Sonnet, Azure listening, device voices', 'claude-sonnet-5-5', 'azure', 'device voices'],
];

const SESSION_MINUTES = 30;

export function estimate({ students, days, scenario, usdInr }) {
  const usd = (amount, currency) => (currency === 'INR' ? amount / usdInr : amount);
  const volume = {
    aiCallsPerDay: students * scenario.aiCalls,
    inputTokensPerDay: students * scenario.aiCalls * scenario.inputTokens,
    outputTokensPerDay: students * scenario.aiCalls * scenario.outputTokens,
    sttMinutesPerDay: students * scenario.sttMinutes,
    sttRequestsPerDay: students * (scenario.sttRequests ?? 0),
    ttsCharsPerDay: students * scenario.ttsChars,
    // Everyone in session together, questions spread evenly through it.
    peakAiPerMinute: (students * scenario.aiCalls) / SESSION_MINUTES,
    peakSttPerMinute: (students * scenario.aiCalls) / SESSION_MINUTES,
    // A server voice is asked once per sentence, less whatever is already in memory.
    peakTtsPerMinute: students * scenario.speakingShare * MEASURED.sentencesPerMinute,
  };
  const costs = (table, perDayFor) => Object.fromEntries(Object.entries(table).map(([name, price]) => {
    const perDay = usd(perDayFor(price), price.currency);
    return [name, { perDay, perMonth: perDay * days }];
  }));
  const byRole = {
    teaching: costs(PRICES.teaching, (p) => (volume.inputTokensPerDay * p.input + volume.outputTokensPerDay * p.output) / 1e6),
    stt: costs(PRICES.stt, (p) => Math.max(volume.sttMinutesPerDay, (volume.sttRequestsPerDay * (p.minSeconds ?? 0)) / 60) * p.perMinute),
    tts: costs(PRICES.tts, (p) => (volume.ttsCharsPerDay * p.perMChar) / 1e6),
  };
  const setups = SETUPS.map(([name, teaching, stt, tts]) => {
    const perDay = byRole.teaching[teaching].perDay + byRole.stt[stt].perDay + byRole.tts[tts].perDay;
    return { name, perDay, perMonth: perDay * days };
  });
  return { volume, setups, ...byRole };
}

export function report({ students = 10, days = 30, usdInr = 88 } = {}) {
  const lines = [`${students} ${students === 1 ? 'student' : 'students'}, ${SESSION_MINUTES} minutes each a day, ${days} days. US dollars; rupee prices are converted at ${usdInr} to the dollar (an assumption).`, ''];
  const names = Object.keys(SCENARIOS);
  const all = names.map((n) => estimate({ students, days, usdInr, scenario: SCENARIOS[n] }));
  const row = (cells) => `| ${cells.join(' | ')} |`;
  const table = (title, rows) => lines.push(`### ${title}`, '', row(['', ...names]), row(Array(names.length + 1).fill('---')), ...rows.map(([label, pick]) => row([label, ...all.map(pick)])), '');
  const whole = (v) => Math.round(v).toLocaleString('en-US');
  table('Volume per day', [
    ['AI questions', (e) => whole(e.volume.aiCallsPerDay)],
    ['AI input tokens', (e) => whole(e.volume.inputTokensPerDay)],
    ['AI output tokens', (e) => whole(e.volume.outputTokensPerDay)],
    ['Minutes of speech heard', (e) => whole(e.volume.sttMinutesPerDay)],
    ['Recordings', (e) => whole(e.volume.sttRequestsPerDay)],
    ['Characters spoken', (e) => whole(e.volume.ttsCharsPerDay)],
  ]);
  table('Peak requests per minute, everyone at once', [
    ['Teaching model', (e) => whole(e.volume.peakAiPerMinute)],
    ['Speech to text', (e) => whole(e.volume.peakSttPerMinute)],
    ['Text to speech, if a server voice is used', (e) => whole(e.volume.peakTtsPerMinute)],
  ]);
  for (const [role, title] of [['teaching', 'Teaching model'], ['stt', 'Speech to text'], ['tts', 'Text to speech']]) {
    table(`${title}: cost per day / per month`, Object.keys(PRICES[role]).map((name) => [name, (e) => `$${e[role][name].perDay.toFixed(2)} / $${e[role][name].perMonth.toFixed(2)}`]));
  }
  table('Whole setup: cost per day / per month', SETUPS.map(([name], i) => [name, (e) => `$${e.setups[i].perDay.toFixed(2)} / $${e.setups[i].perMonth.toFixed(2)}`]));
  return lines.join('\n');
}

if (process.argv[1]?.endsWith('cost-model.mjs')) {
  const option = (name, fallback) => {
    const i = process.argv.indexOf(`--${name}`);
    return i > 0 ? Number(process.argv[i + 1]) : fallback;
  };
  console.log(report({ students: option('students', 10), days: option('days', 30), usdInr: option('usd-inr', 88) }));
}
