import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { LAYOUTS, SceneCard } from '@/components/board/scenes/SceneCard';
import { STYLES, styleById } from '@/lib/animation/catalog';
import { questionType, selectStyle, storyboard } from '@/lib/animation/storyboard';
import type { Card } from '@/lib/animation/types';
import { ALL_TOPICS } from '@/lib/curriculum';
import { GRADE_IDS, type GradeId, isUpperSchool } from '@/lib/grades';
import type { Step } from '@/lib/scene/schema';
import { alphabetLesson } from '@/lib/teaching/builtin/literacy';
import { FIXTURES, stepsOf } from '../fixtures/lessons';

const chosen = (request: string, grade: GradeId = 'c2') => selectStyle({ request, grade }).style?.id;
const say = (...lines: string[]): Step[] => lines.map((line) => ({ say: line, actions: [{ do: 'show', id: 'n', visual: { kind: 'note', text: 'x', style: 'note' } }] }));
const board = (request: string, steps: Step[], cursor = steps.length - 1, grade: GradeId = 'c2') => storyboard({ request, grade, steps, cursor, source: 'ai' });
const parts = (cards: Card[]) => cards.map((c) => `${c.styleId}:${c.shown.length}`);

describe('choosing an animation locally', () => {
  it.each([
    ['What is 5 + 3?', 'add'], ['How does a plant grow?', 'plant-growth'], ['Why does rain happen?', 'rain'], ['What is a noun?', 'nouns'], ['What is multiplication?', 'multiply'],
    ['What is 9 - 4?', 'subtract'], ['What is 45 + 38?', 'column-add'], ['What is 3 × 4?', 'multiply'], ['Share 12 mangoes among 3 children', 'divide'], ['What is 3/4?', 'fraction'], ['What is the area of a 4 by 6 rectangle?', 'area'], ['Teach me the table of 2', 'multiply'], ['Teach me the table of 9', undefined], ['What shape is the Earth?', undefined],
    ['Why do we sleep at night time?', undefined], ['Does that make sense?', undefined], ['What colour is a butterfly?', undefined], ['What is the life cycle of a plant?', 'plant-growth'], ['Tell me a story about rain', 'story'], ['What is 1/2 + 1/4?', undefined], ['Teach me how to add money in rupees', 'money'], ['Teach me adding fractions', 'fraction'], ['Teach me day, night and the phases of the moon', 'day-night'],
    ['Why do plants need sunlight?', 'photosynthesis'], ['What are the parts of a plant?', 'plant-parts'], ['Why do we have day and night?', 'day-night'], ['What is the solar system?', 'solar'],
    ['What is the life cycle of a frog?', 'frog'], ['What is a food chain?', 'food-chain'], ['Where do animals live?', 'habitat'], ['How is a shadow formed?', 'shadow'],
    ['What does a magnet attract?', 'magnet'], ['What are the states of matter?', 'matter'], ['What is force?', 'force'], ['How do we recycle waste?', 'recycle'], ['Who are community helpers?', 'helpers'],
    ['How to read a map?', 'map'], ['What is a verb?', 'verbs'], ['What is an adverb?', 'adverbs'], ['What is an adjective?', 'adjectives'], ['What is a pronoun?', 'pronouns'],
    ['Teach me the letter B sound', 'phonics'], ['How do I make a sentence?', 'sentence'], ['Teach me letter A', 'letters'], ['Tell me a short story', 'story'], ['Draw a triangle', 'shapes'],
    ['மழை ஏன் பெய்கிறது?', 'rain'], ['மொக்க', undefined], ['మొక్క ఎలా పెరుగుతుంది?', 'plant-growth'], ['పెయర్ నామవాచకం అంటే ఏమిటి?', 'nouns'], ['பெருக்கல் என்றால் என்ன?', 'multiply'], ['వర్షం ఎందుకు పడుతుంది?', 'rain'],
  ])('%s → %s', (question, style) => { expect(chosen(question as string)).toBe(style); });

  it('gives unrelated questions different pictures, and nothing rather than a generic one', () => {
    const ids = FIXTURES.filter((f) => !/tamil|telugu/.test(f.id)).map((f) => chosen(f.question, f.grade));
    expect(ids.every(Boolean)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(chosen('Why is the sky blue?')).toBeUndefined();
    expect(board('Why is the sky blue?', say('Sunlight is scattered by the air.'))).toEqual([]);
  });

  it('uses the class, the subject of the topic and the numbers', () => {
    expect(chosen('What is 8 + 7?', 'c1')).toBe('add');
    expect(chosen('What is 18 + 7?', 'c3')).toBe('column-add');
    expect(chosen('What is 123456 × 3?')).toBeUndefined();
    expect(selectStyle({ request: 'Teach me patterns', topicId: ALL_TOPICS.find((t) => t.title === 'Patterns')!.id }).grade).toBe('lkg');
    expect(selectStyle({ request: 'Teach me this', topicId: 'c3.maths.maths-mela-skills.fractions' }).style?.id).toBe('fraction');
    expect(questionType('Why does rain happen?')).toBe('why');
    expect(questionType('What is 5 + 3?')).toBe('calculate');
  });

  it('finds a picture for every curriculum topic, in the right subject, up to Class 5', () => {
    const early = ALL_TOPICS.filter((t) => !isUpperSchool(t.grade));
    const missing = early.filter((t) => !selectStyle({ request: t.prompt, topicId: t.id }).style).map((t) => `${t.grade} ${t.subject} ${t.title}`);
    expect(missing).toEqual([]);
    expect(new Set(early.map((t) => t.grade))).toEqual(new Set(GRADE_IDS.filter((g) => !isUpperSchool(g))));
    for (const topic of early) {
      const area = selectStyle({ request: topic.prompt, topicId: topic.id }).style!.area;
      const fits = topic.subject === 'maths' ? ['maths'] : topic.subject === 'evs' ? ['science', 'evs'] : ['english'];
      expect(fits, topic.id).toContain(area);
    }
  });
});

describe('pacing a picture with the teacher’s words', () => {
  const rain = FIXTURES.find((f) => f.id === 'rain')!;

  it('adds the parts as they are mentioned: evaporation, cloud, rain', () => {
    const steps = stepsOf(rain);
    expect(steps.map((_, i) => board(rain.question, steps, i)[0].shown.length)).toEqual([1, 2, 3, 4, 5]);
  });

  it('is the same on every replay, and never takes a part away', () => {
    for (const fixture of FIXTURES) {
      const steps = stepsOf(fixture);
      let before: Card[] = [];
      for (let i = 0; i < steps.length; i++) {
        const now = board(fixture.question, steps, i, fixture.grade);
        expect(board(fixture.question, steps, i, fixture.grade)).toEqual(now);
        before.forEach((card, c) => { expect(now[c].key).toBe(card.key); expect(now[c].shown.slice(0, card.shown.length)).toEqual(card.shown); });
        expect(now.length).toBeLessThanOrEqual(3);
        before = now;
      }
    }
  });

  it('times each part to its place in the sentence', () => {
    const [card] = board('How does a plant grow?', say('First the seed gets water, then a root, and at last a sprout.'));
    expect(card.shown).toHaveLength(3);
    expect(card.shown[0].at).toBeLessThan(card.shown[1].at);
    expect(card.shown[1].at).toBeLessThan(card.shown[2].at);
  });

  it('points back at a part without drawing ahead', () => {
    const [card] = board('How does a plant grow?', say('Here is a seed.', 'Then comes a root.', 'Remember the seed?'));
    expect(card.shown).toHaveLength(2);
    expect(card.focus).toEqual({ beat: 0, step: 2 });
  });

  it('completes the picture when no words are recognised', () => {
    expect(parts(board('How does a plant grow?', say('Look.', 'Watch.', 'See.')))).toEqual(['plant-growth:5']);
  });

  it('can use several styles in one lesson', () => {
    expect(parts(board('Why do we have day and night?', say('The Sun shines.', 'The Earth spins.', 'The Moon also changes: a full moon.'))).map((p) => p.split(':')[0])).toEqual(['day-night', 'moon']);
    expect(board('What is multiplication?', say('Groups can be equal.', 'Here are 2 groups of 5.')).map((c) => c.params.numbers)).toEqual([[3, 4], [2, 5]]);
  });

  it('never shows stock numbers when the question or the teacher gives others', () => {
    expect(selectStyle({ request: 'What is the perimeter of a 6 by 4 garden?' }).params?.numbers).toEqual([6, 4]);
    expect(selectStyle({ request: 'What is the perimeter of a 60 by 40 field?' }).style).toBeUndefined();
    expect(selectStyle({ request: 'Teach me numbers from 1 to 10', grade: 'c1' }).params?.numbers).toEqual([10]);
    const line = board('What is 5 + 3?', say('Five apples.', 'Now look at the number line.'));
    expect(line.map((c) => [c.styleId, c.params.numbers])).toEqual([['add', [5, 3]], ['number-line', [5, 3]]]);
  });

  it('shows five objects, three arriving, and a count of eight for 5 + 3', () => {
    const [card] = board('What is 5 + 3?', say('We have five apples.', 'Three more come.', 'Count them all together.'));
    expect(card).toMatchObject({ styleId: 'add', params: { numbers: [5, 3] } });
    expect(card.shown.map((s) => s.step)).toEqual([0, 1, 2]);
  });

  it('adds nothing when the teacher has drawn the idea already', () => {
    const drawn: Step[] = [{ say: 'Five apples.', actions: [{ do: 'show', id: 'set', visual: { kind: 'objects', object: 'apple', count: 5 } }] }];
    expect(board('What is 5 + 3?', drawn)).toEqual([]);
  });

  it('leaves built-in lessons and safety messages exactly as they are', () => {
    const steps = say('Count the apples.');
    expect(storyboard({ request: 'What is 5 + 3?', steps, cursor: 0, source: 'builtin' })).toEqual([]);
    expect(storyboard({ request: 'My family hits me', steps, cursor: 0, source: 'safety' })).toEqual([]);
    expect(board('My family hurts me', say('It is not your fault. Tell a trusted grown-up. Call Childline on 1098.'))).toEqual([]);
    expect(board('Why does my family do this?', [{ say: 'Let us talk about school.', actions: [] }])).toEqual([]);
    expect(alphabetLesson(['A'], { grade: 'c1' }).steps.length).toBeGreaterThan(0);
  });

  it('draws nothing before the first step', () => {
    expect(board('How does a plant grow?', say('A seed.'), -1)).toEqual([]);
  });
});

describe('every picture', () => {
  it('has unique ids and a drawing for each of its parts', () => {
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length);
    expect(STYLES.every(Boolean)).toBe(true);
    for (const style of STYLES) {
      for (const next of style.then ?? []) expect(styleById(next), `${style.id} then ${next}`).toBeDefined();
      const params = style.example ?? style.params?.('What is 45 + 38 or 45 - 8?', 'c2') ?? {};
      if (style.layout === 'board') { expect(style.visual!(params).visual.kind).toBeTruthy(); continue; }
      const drawing = LAYOUTS[style.layout]({ beats: style.beats, params, en: true, shown: style.beats.length, styleId: style.id });
      expect(drawing.parts, style.id).toHaveLength(style.beats.length);
    }
  });

  it.each(['en', 'ta', 'te'] as const)('renders in %s without broken values, scripts or links', (language) => {
    for (const style of STYLES) {
      const params = style.example ?? style.params?.('What is 45 + 38 or 45 - 8?', 'c2') ?? {};
      const card: Card = { key: style.id, styleId: style.id, params, bornAt: 0, shown: style.beats.map(() => ({ step: 0, at: 0 })) };
      const html = renderToStaticMarkup(createElement(SceneCard, { card, cursor: 0, language }));
      expect(html, style.id).not.toMatch(/NaN|undefined|\[object|<script|<foreignObject|href=/);
      expect(html).toContain('aria-label');
      expect(html).not.toContain('data-element');
    }
  });

  it('keeps English headings off a Tamil or Telugu board', () => {
    const card: Card = { key: 'rain', styleId: 'rain', params: {}, bornAt: 0, shown: [{ step: 0, at: 0 }] };
    const text = renderToStaticMarkup(createElement(SceneCard, { card, cursor: 0, language: 'ta' })).replace(/aria-label="[^"]*"/g, '');
    expect(text).not.toMatch(/journey of water|sun and sea/i);
  });
});
