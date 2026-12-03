/**
 * TEST DOUBLE: imitates the parts of Groq's API this app uses (model list, chat
 * completions, transcriptions, speech), following the published wire formats. It
 * lets the real adapters and the whole app be tested without a key. It is NOT
 * Groq and proves nothing about the quality, speed, limits or availability of
 * the real service.
 *
 * Teaching behaviour is chosen by words in the question: fake-quota, fake-429,
 * fake-503-once, fake-404, fake-413, fake-denied, fake-offtopic, fake-cut,
 * fake-error-midway, fake-slow. Speech behaviour is chosen with `queue`.
 * Run on its own: node tests/fakes/groq-fake.mjs 3296
 */
import { createServer } from 'node:http';

const PREFIX = '/openai/v1';
export const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b', 'whisper-large-v3', 'whisper-large-v3-turbo', 'canopylabs/orpheus-v1-english'];

export const FAILURES = {
  quota: [429, 'Rate limit reached for model `x` on tokens per day (TPD): Limit 200000, Used 200000.', 'tokens'],
  rate: [429, 'Rate limit reached for model `x` on requests per minute (RPM): Limit 30, Used 30.', 'requests'],
  overloaded: [503, 'Service Unavailable', 'internal_server_error'],
  capacity: [498, 'Flex tier capacity exceeded', 'capacity'],
  missingModel: [404, 'The model `x` does not exist or you do not have access to it.', 'invalid_request_error'],
  tooLarge: [413, 'Request too large for model `x` on tokens per minute (TPM).', 'tokens'],
  denied: [401, 'Invalid API Key', 'invalid_request_error'],
  invalid: [400, 'property `x` is unsupported', 'invalid_request_error'],
};

/** What the imitation "hears" for each language code. */
export const HEARD = { en: 'Why does ice melt?', ta: 'பனி ஏன் உருகுகிறது?', hi: 'बर्फ क्यों पिघलती है?', te: 'మంచు ఎందుకు కరుగుతుంది?', auto: 'Why does ice melt?' };

const step = (say, actions = []) => JSON.stringify({ say, actions });

/** A small but valid teaching reply, built from the question so tests can tell answers apart. */
export function lessonFor(question, grade) {
  const topic = question.replace(/fake-[\w-]+/g, '').replace(/["\\\n]/g, ' ').trim().slice(0, 60);
  return [
    JSON.stringify({ title: `Fake Groq: ${topic}` }),
    step(`Fake Groq for ${grade}. Let us look at ${topic}.`, [{ do: 'show', id: 'heading', visual: { kind: 'note', text: topic, style: 'heading' } }]),
    step('Here are some stars to count.', [{ do: 'show', id: 'stars', visual: { kind: 'objects', object: 'star', count: 3 } }]),
    step('Two more stars arrive.', [{ do: 'add', target: 'stars', count: 2 }]),
    step('Three plus two equals five.', [{ do: 'show', id: 'sum', visual: { kind: 'equation', expression: '3 + 2 = 5' } }]),
  ].map((line) => `${line}\n`).join('');
}

/** A short, quiet but valid mono 16 bit WAV file. */
export function wav(samples = 2_400, rate = 24_000) {
  const data = Buffer.alloc(samples * 2);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** The text fields of a multipart upload, and the size of its file. */
function multipart(raw, type) {
  const boundary = /boundary=("?)([^";]+)\1/.exec(type ?? '')?.[2];
  const fields = {};
  if (!boundary) return fields;
  for (const part of raw.toString('latin1').split(`--${boundary}`)) {
    const head = part.indexOf('\r\n\r\n');
    const name = /name="([^"]+)"/.exec(part)?.[1];
    if (head < 0 || !name) continue;
    const value = part.slice(head + 4, -2);
    const filename = /filename="([^"]*)"/.exec(part)?.[1];
    if (filename === undefined) fields[name] = Buffer.from(value, 'latin1').toString('utf8');
    else fields[name] = { filename, bytes: value.length, type: /content-type:\s*([^\r\n]+)/i.exec(part)?.[1] };
  }
  return fields;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export function createFakeGroq({ delays: given = {} } = {}) {
  const delays = { firstToken: 40, chunk: 10, stt: 40, tts: 40, ...given };
  const log = [];
  /** Responses to use next, whatever is asked: a FAILURES entry or an object. */
  const queue = [];
  const seenOnce = new Set();
  /** `onRequest` lets a test act the moment a request has arrived in full. */
  const hooks = { onRequest: null };

  const server = createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const raw = Buffer.concat(parts);
      const url = new URL(req.url, 'http://fake');
      const json = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
      if (url.pathname === '/__log') return json(200, log);
      if (url.pathname === '/__reset') { log.length = 0; queue.length = 0; seenOnce.clear(); return json(200, {}); }
      // Plans the next reply from a test in another process: {"failure":"overloaded"} or {"heard":"..."}.
      if (url.pathname === '/__queue') { const planned = JSON.parse(raw.toString('utf8')); queue.push(planned.failure ? FAILURES[planned.failure] : planned); return json(200, {}); }

      const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : url.pathname;
      const upload = path === '/audio/transcriptions' || path === '/audio/translations';
      let body = null;
      if (upload) body = multipart(raw, req.headers['content-type']);
      else try { body = raw.length ? JSON.parse(raw.toString('utf8')) : null; } catch { /* not JSON */ }
      const entry = { method: req.method, path, headers: req.headers, body, abandoned: false };
      log.push(entry);
      res.on('close', () => { if (!res.writableFinished) entry.abandoned = true; });
      hooks.onRequest?.(entry);

      const fail = ([status, message, type]) => json(status, { error: { message, type } }, status === 429 ? { 'retry-after': '1' } : {});
      if (!req.headers.authorization?.startsWith('Bearer ')) return fail(FAILURES.denied);
      if (req.method === 'GET' && path === '/models') return json(200, { object: 'list', data: GROQ_MODELS.map((id) => ({ id, object: 'model' })) });
      if (req.method !== 'POST' || !['/chat/completions', '/audio/transcriptions', '/audio/speech'].includes(path)) {
        return json(404, { error: { message: 'unknown path', type: 'invalid_request_error' } });
      }

      if (upload) {
        const planned = queue.shift();
        if (Array.isArray(planned)) return fail(planned);
        await wait(delays.stt);
        if (planned?.raw !== undefined) return json(200, planned.raw);
        // Without a forced language the imitation "hears" the learner's own language, which the spelling hint's script reveals.
        const guessed = body.language ?? (/[\u0B80-\u0BFF]/.test(body.prompt ?? '') ? 'ta' : /[\u0C00-\u0C7F]/.test(body.prompt ?? '') ? 'te' : undefined);
        const text = planned?.heard ?? HEARD[guessed ?? 'auto'] ?? HEARD.en;
        const NAMES = { ta: 'Tamil', te: 'Telugu', en: 'english', hi: 'Hindi' };
        return json(200, { task: 'transcribe', language: NAMES[guessed] ?? guessed ?? 'english', duration: 2, text, segments: [{ id: 0, text, avg_logprob: -0.2, no_speech_prob: 0.02, compression_ratio: 1.1 }], x_groq: { id: 'req_fake' } });
      }
      if (path === '/audio/speech') {
        const planned = queue.shift();
        if (Array.isArray(planned)) return fail(planned);
        if (typeof body?.input !== 'string' || body.input.length > 200) return fail([400, 'input must be at most 200 characters', 'invalid_request_error']);
        if (body.response_format !== 'wav') return fail(FAILURES.invalid);
        await wait(delays.tts);
        res.writeHead(200, { 'content-type': 'audio/wav' });
        return res.end(wav(body.input.length * 100));
      }

      const prompt = String(body?.messages?.at(-1)?.content ?? '');
      const question = /<student_question>\n([\s\S]*?)\n<\/student_question>/.exec(prompt)?.[1] ?? prompt;
      const grade = /Class: ([^(]+) \(/.exec(prompt)?.[1] ?? 'unknown';
      let planned = queue.shift();
      if (!planned) {
        if (question.includes('fake-quota')) planned = FAILURES.quota;
        else if (question.includes('fake-429')) planned = FAILURES.rate;
        else if (question.includes('fake-404')) planned = FAILURES.missingModel;
        else if (question.includes('fake-413')) planned = FAILURES.tooLarge;
        else if (question.includes('fake-denied')) planned = FAILURES.denied;
        else if (question.includes('fake-503-once') && !seenOnce.has(question)) { seenOnce.add(question); planned = FAILURES.overloaded; }
        else if (question.includes('fake-offtopic')) planned = { text: '{"offTopic":true}\n' };
        else planned = { text: lessonFor(question, grade), error: question.includes('fake-error-midway') ? 'over capacity' : undefined, cut: question.includes('fake-cut') };
      }
      if (Array.isArray(planned)) return fail(planned);

      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const chunk = (delta, extra = {}) => res.write(`data: ${JSON.stringify({ id: 'chatcmpl-fake', object: 'chat.completion.chunk', model: body.model, choices: [{ index: 0, delta, finish_reason: null }], ...extra })}\n\n`);
      if (planned.chunks) {
        for (const c of planned.chunks) res.write(`data: ${typeof c === 'string' ? c : JSON.stringify(c)}\n\n`);
        return res.end();
      }
      chunk({ role: 'assistant' }, { x_groq: { id: 'req_fake' } });
      await wait(delays.firstToken);
      const delay = question.includes('fake-slow') ? 250 : delays.chunk;
      const text = planned.error || planned.cut ? planned.text.slice(0, Math.floor(planned.text.length / 2)) : planned.text;
      for (let i = 0; i < text.length; i += 40) {
        await wait(delay);
        if (res.destroyed) return;
        chunk({ content: text.slice(i, i + 40) });
      }
      // A connection that simply stops.
      if (planned.cut) return res.end();
      if (planned.error) { chunk({}, { x_groq: { error: planned.error } }); res.write('data: [DONE]\n\n'); return res.end(); }
      res.write(`data: ${JSON.stringify({ id: 'chatcmpl-fake', object: 'chat.completion.chunk', model: body.model, choices: [{ index: 0, delta: {}, finish_reason: planned.finish ?? 'stop' }], x_groq: { id: 'req_fake', usage: { prompt_tokens: 2000, completion_tokens: 500, total_tokens: 2500 } } })}\n\n`);
      res.write('data: [DONE]\n\n');
      res.end();
    });
  });
  return { server, log, queue, hooks };
}

if (process.argv[1]?.endsWith('groq-fake.mjs')) {
  createFakeGroq().server.listen(Number(process.argv[2] ?? 3296), '127.0.0.1', () => console.log('Fake Groq ready'));
}
