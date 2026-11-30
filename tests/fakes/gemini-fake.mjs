/**
 * TEST DOUBLE: imitates the parts of Google's Interactions API this app uses,
 * following the published wire format. It lets the real adapter and the whole
 * app be tested without a key. It is NOT Gemini and proves nothing about the
 * quality, speed or availability of the real service.
 *
 * Behaviour is chosen by words in the question (fake-quota, fake-429,
 * fake-503-once, fake-404, fake-safety, fake-slow) or by `queue`.
 * Run on its own: node tests/fakes/gemini-fake.mjs 3299
 */
import { createServer } from 'node:http';

export const FAILURES = {
  quota: [429, 'quota_exceeded', 'You have exceeded your daily quota.'],
  rate: [429, 'rate_limit_exceeded', 'You have exceeded the per-minute request limit.'],
  overloaded: [503, 'service_unavailable', 'The model is overloaded.'],
  missingModel: [404, 'model_not_found', 'models/x is not found.'],
  denied: [403, 'permission_denied', 'API key not valid.'],
  invalid: [400, 'invalid_request', 'Invalid request.'],
  safety: [400, 'safety', 'Request blocked due to safety violations.'],
};

const step = (say, actions = []) => JSON.stringify({ say, actions });

/** A small but valid teaching reply, built from the question so tests can tell answers apart. */
export function lessonFor(question, grade) {
  const topic = question.replace(/fake-[\w-]+/g, '').replace(/["\\]/g, '').trim().slice(0, 60);
  return [
    JSON.stringify({ title: `Fake Gemini: ${topic}` }),
    step(`Fake Gemini for ${grade}. Let us look at ${topic}.`, [{ do: 'show', id: 'heading', visual: { kind: 'note', text: topic, style: 'heading' } }]),
    step('Here are some stars to count.', [{ do: 'show', id: 'stars', visual: { kind: 'objects', object: 'star', count: 3 } }]),
    step('Two more stars arrive.', [{ do: 'add', target: 'stars', count: 2 }]),
    step('Three plus two equals five.', [{ do: 'show', id: 'sum', visual: { kind: 'equation', expression: '3 + 2 = 5' } }]),
  ].map((line) => `${line}\n`).join('');
}

/** A tenth of a second of silence as a 24 kHz WAV file. */
function silence() {
  const data = Buffer.alloc(4800);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(24000, 24); header.writeUInt32LE(48000, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]).toString('base64');
}
const SILENCE = silence();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * `delays` are made-up response times in milliseconds, for load runs. They are
 * not measurements of Google.
 */
export function createFakeGemini({ delays = { firstToken: 0, chunk: 5, stt: 5, tts: 5 }, heard = 'why does ice melt' } = {}) {
  const log = [];
  /** Responses to give before the default behaviour: a FAILURES entry, or {events} or {text}. */
  const queue = [];
  const seenOnce = new Set();

  const server = createServer((req, res) => {
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const raw = Buffer.concat(parts).toString('utf8');
      const url = new URL(req.url, 'http://fake');
      const json = (status, body, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
      if (url.pathname === '/__log') return json(200, log);
      if (url.pathname === '/__reset') { log.length = 0; queue.length = 0; seenOnce.clear(); return json(200, {}); }

      let body = null;
      try { body = raw ? JSON.parse(raw) : null; } catch { /* not JSON */ }
      log.push({ method: req.method, path: url.pathname, headers: req.headers, body });
      const fail = ([status, code, message], headers) => json(status, { error: { code, message } }, headers);

      const model = /\/models\/([^/]+)$/.exec(url.pathname);
      if (req.method === 'GET' && model) {
        return model[1].startsWith('gemini-3') ? json(200, { name: `models/${model[1]}`, displayName: model[1] }) : json(404, { error: { code: 404, status: 'NOT_FOUND', message: `models/${model[1]} is not found.` } });
      }
      if (!url.pathname.endsWith('/interactions') || req.method !== 'POST') return json(404, { error: { code: 'not_found', message: 'unknown path' } });

      // Speech: one recording in and text out, or one sentence in and audio out.
      const speaking = body?.response_format?.type === 'audio';
      if (speaking || (Array.isArray(body?.input) && body.input[0]?.type === 'audio')) {
        const planned = queue.shift();
        if (Array.isArray(planned)) return fail(planned, planned[1] === 'rate_limit_exceeded' ? { 'retry-after': '1' } : {});
        await wait(speaking ? delays.tts : delays.stt);
        const content = speaking ? { type: 'audio', mime_type: 'audio/wav', data: SILENCE } : { type: 'text', text: planned?.heard ?? heard };
        return json(200, {
          id: 'int_fake', object: 'interaction', model: body.model, status: 'completed', steps: [{ type: 'model_output', content: [content] }],
          usage: speaking ? { total_input_tokens: 25, total_output_tokens: 200 } : { total_input_tokens: 150, total_output_tokens: 15 },
        });
      }

      const input = String(body?.input ?? '');
      const question = /<student_question>\n([\s\S]*?)\n<\/student_question>/.exec(input)?.[1] ?? input;
      const grade = /Class: ([^(]+) \(/.exec(input)?.[1] ?? 'unknown';
      let planned = queue.shift();
      if (!planned) {
        if (question.includes('fake-quota')) planned = FAILURES.quota;
        else if (question.includes('fake-429')) planned = FAILURES.rate;
        else if (question.includes('fake-404')) planned = FAILURES.missingModel;
        else if (question.includes('fake-safety')) planned = FAILURES.safety;
        else if (question.includes('fake-503-once') && !seenOnce.has(question)) { seenOnce.add(question); planned = FAILURES.overloaded; }
        else planned = { text: lessonFor(question, grade) + (question.includes('mangoes') ? `${step('Twelve minus five equals seven. Ravi has 7 mangoes left.')}\n` : '') };
      }
      if (Array.isArray(planned)) return fail(planned, planned[1] === 'rate_limit_exceeded' ? { 'retry-after': '1' } : {});
      if (planned.raw !== undefined) return json(planned.status, planned.raw);

      res.writeHead(200, { 'content-type': 'text/event-stream' });
      const send = (name, data) => res.write(`event: ${name}\ndata: ${typeof data === 'string' ? data : JSON.stringify(data)}\n\n`);
      const interaction = { id: 'int_fake', object: 'interaction', model: body?.model };
      if (planned.events) {
        for (const [name, data] of planned.events) send(name, data);
        return res.end();
      }
      send('interaction.created', { event_type: 'interaction.created', interaction: { ...interaction, status: 'in_progress' } });
      send('step.start', { event_type: 'step.start', index: 0, step: { type: 'thought' } });
      send('step.delta', { event_type: 'step.delta', index: 0, delta: { type: 'thought_signature', signature: 'c2ln' } });
      send('step.stop', { event_type: 'step.stop', index: 0 });
      send('step.start', { event_type: 'step.start', index: 1, step: { type: 'model_output' } });
      await wait(delays.firstToken);
      const delay = question.includes('fake-slow') ? 250 : delays.chunk;
      for (let i = 0; i < planned.text.length; i += 40) {
        await new Promise((r) => setTimeout(r, delay));
        if (res.destroyed) return;
        send('step.delta', { event_type: 'step.delta', index: 1, delta: { type: 'text', text: planned.text.slice(i, i + 40) } });
      }
      send('step.stop', { event_type: 'step.stop', index: 1 });
      send('interaction.completed', { event_type: 'interaction.completed', interaction: { ...interaction, status: 'completed', usage: { total_input_tokens: 1800, total_output_tokens: 300, total_thought_tokens: 200, total_tokens: 2300 } } });
      send('done', '[DONE]');
      res.end();
    });
  });
  return { server, log, queue };
}

if (process.argv[1]?.endsWith('gemini-fake.mjs')) {
  createFakeGemini().server.listen(Number(process.argv[2] ?? 3299), '127.0.0.1', () => console.log('Fake Gemini ready'));
}
