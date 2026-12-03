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

    const lines = this.script(question, grade, prompt);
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

  private script(question: string, grade: string, prompt = ''): string[] {
    // An adaptive test lesson: it names its method, builds a stage for it, and moves to a method not yet tried.
    if (prompt.includes('mock-adaptive') || prompt.includes('What the child is asking:')) return adaptiveLesson(prompt);
    if (question.includes('mock-invalid')) return ['This is not the format you asked for.', '{"say": 12}'];
    if (question.includes('mock-clarify')) return [JSON.stringify({ clarify: 'Do you mean the plant or the animal?', options: ['The plant', 'The animal'] })];
    const topic = question.replace(/mock-\w+/g, '').trim().slice(0, 60) || 'your question';
    const young = /Pre-KG|LKG|UKG/.test(grade);
    const lines: string[] = [JSON.stringify({ title: `Test lesson: ${topic}` })];
    if (question.includes('mock-wrongmath')) lines.push(JSON.stringify({ say: 'Two plus two equals five.', actions: [] }));
    if (/parts of a plant/i.test(question)) {
      // One part at a time, each narrated while that part is highlighted: roots, stem, then leaves.
      lines.push(
        JSON.stringify({ say: `Test teacher for ${grade}. Here is a plant. Let us meet its parts.`, actions: [{ do: 'show', id: 'plant', visual: { kind: 'plant', sunlight: false, water: false, air: false } }] }),
        JSON.stringify({ say: 'These are the roots. Roots drink water from the soil.', actions: [{ do: 'highlight', target: 'plant', part: 'root' }] }),
        JSON.stringify({ say: 'This is the stem. The stem holds the plant up.', actions: [{ do: 'highlight', target: 'plant', part: 'stem' }] }),
        JSON.stringify({ say: 'These are the leaves. Leaves make food from sunlight.', actions: [{ do: 'highlight', target: 'plant', part: 'leaf' }] }),
        JSON.stringify({ say: 'Roots, stem and leaves work together to help the plant grow.', actions: [] }),
      );
    } else if (/plant|sunlight/i.test(question)) {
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

type Item = Record<string, unknown>;
const icon = (id: string, name: string, x: number, y: number, extra: Item = {}): Item => ({ id, type: 'icon', icon: name, x, y, ...extra });

/** Test double for a teacher that chooses a method, skips the ones already tried, and builds a stage for it. */
const MOCK_METHODS: Record<string, { name: string; first: Item[]; then: Item[]; say: [string, string] }> = {
  objects: {
    name: 'counting real things',
    first: [icon('a1', 'apple', 20, 30, { label: 'one' }), icon('a2', 'apple', 34, 30), icon('a3', 'apple', 48, 30)],
    then: [icon('a1', 'apple', 20, 30), icon('a2', 'apple', 34, 30), icon('a3', 'apple', 48, 30), icon('a4', 'apple', 62, 30), icon('a5', 'apple', 76, 30, { label: 'five in all' })],
    say: ['Here are three apples on the board.', 'Two more apples come in, so now we have five.'],
  },
  parts_and_whole: {
    name: 'a pizza cut into parts',
    first: [{ id: 'p', type: 'pie', parts: 4, filled: 1, x: 50, y: 30, size: 24, label: 'one part of four' }],
    then: [{ id: 'p', type: 'pie', parts: 4, filled: 3, x: 50, y: 30, size: 24, label: 'three parts of four' }],
    say: ['This round pizza is cut into four equal parts, and one part is shaded.', 'Now three of the four parts are shaded.'],
  },
  story: {
    name: 'a sharing story',
    first: [icon('c1', 'child', 20, 28, { label: 'Asha' }), icon('c2', 'child', 70, 28, { label: 'Ravi' }), icon('m1', 'mango', 45, 28)],
    then: [icon('c1', 'child', 20, 28, { label: 'Asha' }), icon('c2', 'child', 70, 28, { label: 'Ravi' }), icon('m1', 'mango', 25, 28), { id: 'ar', type: 'arrow', x: 40, y: 18, toX: 60, toY: 18, label: 'shares' }],
    say: ['Asha has one mango and Ravi has none.', 'Asha shares, and each friend gets a fair turn.'],
  },
  steps: {
    name: 'one small step at a time',
    first: [{ id: 't1', type: 'text', text: 'Step 1: look', x: 50, y: 15, size: 9 }],
    then: [{ id: 't1', type: 'text', text: 'Step 1: look', x: 50, y: 15, size: 9 }, { id: 't2', type: 'text', text: 'Step 2: think', x: 50, y: 30, size: 9 }, { id: 'ar', type: 'arrow', x: 50, y: 18, toX: 50, toY: 26 }],
    say: ['We take it in one small step. First we look.', 'Then we think about what we saw.'],
  },
};

function adaptiveLesson(prompt: string): string[] {
  const tried = [...prompt.matchAll(/^- .*\[(\w+)\], drawn with:/gm)].map((m) => m[1]);
  const method = Object.keys(MOCK_METHODS).find((m) => !tried.includes(m)) ?? 'steps';
  const plan = MOCK_METHODS[method];
  const intent = /What the child is asking: (.*)/.exec(prompt)?.[1] ?? '';
  const chose = /The child chose: (.*) \(wrong\)/.exec(prompt)?.[1];
  const opening = chose ? `You chose ${chose}, which is an easy slip: you may have counted the same one twice. That part did not come across, so let us look at it another way.` : plan.say[0];
  return [
    JSON.stringify({ title: `Adaptive lesson (${method})`, strategy: { name: plan.name, method, why: intent.includes('did not understand') ? 'The first way did not work, so this is a new one.' : 'This suits the question.' } }),
    JSON.stringify({ say: opening, actions: [{ do: 'show', id: 'scene', visual: { kind: 'stage', title: plan.name, objects: plan.first } }] }),
    JSON.stringify({
      say: plan.say[1], actions: [{ do: 'stage', target: 'scene', objects: plan.then, focus: [String(plan.then[plan.then.length - 1].id)] }],
      // A check question; after a wrong answer it is a simpler one.
      check: chose ? { question: 'Is the last picture one more than the one before?', choices: ['Yes', 'No'], answerIndex: 0 } : { question: 'How many are there in all now?', choices: ['four', 'five', 'six'], answerIndex: 1, hint: 'Count them again.' },
    }),
  ];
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
