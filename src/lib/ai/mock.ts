import { AIError, type AIChunk, type AIProvider, type AIRequest } from './types';

/**
 * TEST DOUBLE. Not a teacher: it exists so automated tests can drive the real
 * pipeline (streaming, validation, board, interruption) without a paid API. It
 * is refused in production unless AVT_ALLOW_MOCK=1, and the app shows a banner
 * whenever it is active.
 *
 * Words in the question select failure modes: mock-invalid, mock-down,
 * mock-slow, mock-partial, mock-clarify, mock-wrongmath.
 */
export class MockProvider implements AIProvider {
  readonly id = 'mock' as const;
  readonly model = 'mock-teacher';

  constructor(private readonly delayMs = 60) {}

  async *stream({ prompt, signal }: AIRequest): AsyncIterable<AIChunk> {
    const question = /<student_question>\n([\s\S]*?)\n<\/student_question>/.exec(prompt)?.[1] ?? '';
    const grade = /Class: ([^(]+) \(/.exec(prompt)?.[1] ?? 'unknown class';
    yield { type: 'usage', inputTokens: Math.ceil(prompt.length / 4), outputTokens: 0 };
    if (question.includes('mock-down')) throw new AIError('unavailable', 'The AI service returned an error (503).');
    if (prompt.startsWith('<test_request>') || prompt.startsWith('<mark_request>')) {
      await wait(this.delayMs, signal);
      yield { type: 'text', text: (prompt.startsWith('<test_request>') ? mockPaper(prompt) : mockMarks(prompt)).join('\n') };
      yield { type: 'usage', inputTokens: Math.ceil(prompt.length / 4), outputTokens: 100 };
      return;
    }

    const lines = this.script(question, grade);
    const delay = question.includes('mock-slow') ? 1500 : this.delayMs;
    let output = 0;
    for (const line of lines) {
      // Split each line in two to exercise incremental parsing.
      const middle = Math.floor(line.length / 2);
      for (const piece of [line.slice(0, middle), `${line.slice(middle)}\n`]) {
        await wait(delay / 2, signal);
        output += piece.length;
        yield { type: 'text', text: piece };
      }
    }
    if (question.includes('mock-partial')) throw new AIError('unavailable', 'The connection to the AI service dropped.');
    yield { type: 'usage', inputTokens: Math.ceil(prompt.length / 4), outputTokens: Math.ceil(output / 4) };
  }

  private script(question: string, grade: string): string[] {
    if (question.includes('mock-invalid')) return ['This is not the format you asked for.', '{"say": 12}'];
    if (question.includes('mock-clarify')) return [JSON.stringify({ clarify: 'Do you mean the plant or the animal?', options: ['The plant', 'The animal'] })];
    const topic = question.replace(/mock-\w+/g, '').trim().slice(0, 60) || 'your question';
    const young = /Pre-KG|LKG|UKG/.test(grade);
    const lines: string[] = [JSON.stringify({ title: `Test lesson: ${topic}` })];
    if (question.includes('mock-wrongmath')) lines.push(JSON.stringify({ say: 'Two plus two equals five.', actions: [] }));
    if (/plant|sunlight/i.test(question)) {
      lines.push(
        JSON.stringify({ say: `Test teacher for ${grade}. A plant makes its food in its leaves.`, actions: [{ do: 'show', id: 'plant', visual: { kind: 'plant', sunlight: true, water: true, air: !young } }] }),
        JSON.stringify({ say: 'Sunlight gives the leaf the energy to make that food.', actions: [{ do: 'highlight', target: 'plant', part: 'sunlight' }] }),
        JSON.stringify({ say: 'Roots bring water up to the leaf.', actions: [{ do: 'highlight', target: 'plant', part: 'root' }] }),
      );
    } else {
      lines.push(
        JSON.stringify({ say: `Test teacher for ${grade}. Let us think about ${topic}.`, actions: [{ do: 'show', id: 'heading', visual: { kind: 'note', text: `About: ${topic}`, style: 'heading' } }] }),
        JSON.stringify({ say: 'Here is a picture to help.', actions: [{ do: 'show', id: 'flow', visual: young ? { kind: 'objects', object: 'star', count: 3 } : { kind: 'flow', layout: 'cycle', nodes: [{ id: 'a', label: 'observe' }, { id: 'b', label: 'ask why' }, { id: 'c', label: 'check' }], arrows: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }, { from: 'c', to: 'a' }] } }] }),
        JSON.stringify({ say: 'Now you try to say it in your own words.', actions: [{ do: 'highlight', target: 'flow' }] }),
      );
    }
    return lines;
  }
}

/** Five obviously made-up questions on the topics asked for. */
function mockPaper(prompt: string): string[] {
  const topics = /^Topics: (.+)$/m.exec(prompt)?.[1].split('; ') ?? ['topic'];
  const pages = [...prompt.matchAll(/^\[page (\d+)\]$/gm)].map((m) => Number(m[1]));
  return [0, 1, 2, 3, 4].map((i) => {
    const base = { topic: topics[i % topics.length], prompt: `Test question ${i + 1} about ${topics[i % topics.length]}`, explanation: `Test explanation ${i + 1}.`, ...(pages.length ? { page: pages[i % pages.length] } : {}) };
    return JSON.stringify(i < 4 ? { ...base, type: 'choice', choices: [`Right ${i + 1}`, `Other ${i + 1}`, `Third ${i + 1}`], answerIndex: 0 } : { ...base, type: 'written', answer: 'a green leaf' });
  });
}

/** Marks an answer right when it mentions the expected last word. */
function mockMarks(prompt: string): string[] {
  return prompt.split('\n').filter((l) => l.startsWith('{')).map((l) => {
    const item = JSON.parse(l) as { id: string; expected: string; childWrote: string };
    const right = item.childWrote.toLowerCase().includes(item.expected.split(' ').at(-1)!.toLowerCase());
    return JSON.stringify({ id: item.id, verdict: right ? 'correct' : 'wrong', feedback: right ? 'Test feedback: well done.' : 'Test feedback: look again.' });
  });
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const onAbort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => { signal.removeEventListener('abort', onAbort); resolve(); }, ms);
    signal.addEventListener('abort', onAbort, { once: true });
  });
}
