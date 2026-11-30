/**
 * TEST DOUBLE: imitates an OpenAI compatible chat server and Sarvam's speech
 * APIs, following their published wire formats. It records how many requests run
 * at once. It is NOT a real provider and proves nothing about real quality,
 * speed, limits or availability.
 * Run on its own: node tests/fakes/providers-fake.mjs 3298
 */
import { createServer } from 'node:http';

const WORDS = { 'ta-IN': 'பனி ஏன் உருகுகிறது?', 'en-IN': 'Why does ice melt?' };

/** How long a 16 kHz recording stays quiet before the first loud sample, in milliseconds. */
function quietLead(samples) {
  for (let at = 0; at + 1 < samples.length; at += 2) if (Math.abs(samples.readInt16LE(at)) > 3_000) return Math.round(at / 32);
  return Math.round(samples.length / 32);
}

/** Half a second of silence as a valid 16 kHz WAV file. */
function silence() {
  const data = Buffer.alloc(16_000);
  const header = Buffer.alloc(44);
  header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8); header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22); header.writeUInt32LE(16_000, 24); header.writeUInt32LE(32_000, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write('data', 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

function lesson(prompt) {
  const question = /<student_question>\n([\s\S]*?)\n<\/student_question>/.exec(prompt)?.[1] ?? 'a question';
  const topic = question.replace(/["\\\n]/g, ' ').trim().slice(0, 60);
  return [
    JSON.stringify({ title: `Fake answer: ${topic}` }),
    JSON.stringify({ say: `Fake teacher. You asked ${topic}.`, actions: [{ do: 'show', id: 'heading', visual: { kind: 'note', text: topic, style: 'heading' } }] }),
    JSON.stringify({ say: 'Here are some stars.', actions: [{ do: 'show', id: 'stars', visual: { kind: 'objects', object: 'star', count: 3 } }] }),
  ].map((line) => `${line}\n`).join('');
}

export function createFakeProviders({ delayMs = 250 } = {}) {
  let log = [];
  const running = { chat: 0, stt: 0, tts: 0 };
  let most = { chat: 0, stt: 0, tts: 0 };

  const server = createServer((req, res) => {
    const url = new URL(req.url, 'http://fake');
    const json = (status, body) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
    if (url.pathname === '/__log') return json(200, { requests: log, most });
    if (url.pathname === '/__reset') { log = []; most = { chat: 0, stt: 0, tts: 0 }; return json(200, {}); }
    const kind = url.pathname.endsWith('/chat/completions') ? 'chat' : url.pathname.endsWith('/speech-to-text') ? 'stt' : url.pathname.endsWith('/text-to-speech') ? 'tts' : null;
    if (kind) most[kind] = Math.max(most[kind], ++running[kind]);
    const parts = [];
    req.on('data', (c) => parts.push(c));
    req.on('end', async () => {
      const raw = Buffer.concat(parts);
      const entry = { path: url.pathname, bytes: raw.length };
      log.push(entry);
      if (!kind) return json(404, { error: { message: 'not found' } });
      await new Promise((r) => setTimeout(r, delayMs));
      running[kind]--;
      if (kind === 'chat') {
        const body = JSON.parse(raw.toString('utf8'));
        entry.prompt = body.messages.at(-1).content;
        res.writeHead(200, { 'content-type': 'text/event-stream' });
        const text = lesson(entry.prompt);
        for (let i = 0; i < text.length; i += 40) res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: text.slice(i, i + 40) } }] })}\n\n`);
        res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 100, completion_tokens: 50 } })}\n\ndata: [DONE]\n\n`);
        return res.end();
      }
      if (kind === 'stt') {
        const text = raw.toString('latin1');
        entry.language = /name="language_code"\r\n\r\n([\w-]+)/.exec(text)?.[1];
        const wav = raw.indexOf('RIFF');
        entry.audio = wav >= 0 ? { format: raw.toString('latin1', wav + 8, wav + 12), channels: raw.readUInt16LE(wav + 22), rate: raw.readUInt32LE(wav + 24), bits: raw.readUInt16LE(wav + 34), dataBytes: raw.readUInt32LE(wav + 40), quietLeadMs: quietLead(raw.subarray(wav + 44, wav + 44 + raw.readUInt32LE(wav + 40))) } : null;
        return json(200, { request_id: 'fake', transcript: WORDS[entry.language] ?? WORDS['en-IN'] });
      }
      const body = JSON.parse(raw.toString('utf8'));
      Object.assign(entry, { text: body.text, language: body.language_code });
      return json(200, { request_id: 'fake', audios: [silence().toString('base64')] });
    });
  });
  return server;
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll(' ', '%20')}`) {
  createFakeProviders().listen(Number(process.argv[2] ?? 3298), '127.0.0.1');
}
