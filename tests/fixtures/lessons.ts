/**
 * MOCKED teacher explanations for animation tests and screenshots. These are
 * written by hand, not answers from any AI service.
 */
import { localStep } from '../../src/lib/animation/planner';
import type { SectionIndex } from '../../src/lib/scene/validate';
import type { Step } from '../../src/lib/scene/schema';
import type { GradeId } from '../../src/lib/grades';

export interface Fixture { id: string; grade: GradeId; question: string; says: string[] }

const f = (id: string, grade: GradeId, question: string, ...says: string[]): Fixture => ({ id, grade, question, says });

export const FIXTURES: Fixture[] = [
  f('plant-growth', 'c2', 'How does a plant grow?',
    'It all starts with a tiny seed in the soil.', 'The seed drinks water and sends roots down.', 'Next a little sprout pushes up.',
    'The stem grows taller towards the light.', 'Then green leaves open and make food.'),
  f('rain', 'c3', 'Why does rain happen?',
    'The sun warms the water in seas and rivers.', 'The water turns into vapour and rises. This is evaporation.',
    'High up it cools and forms a cloud.', 'The drops grow heavy and fall as rain.', 'The water flows back to the river and sea.'),
  f('noun', 'c1', 'What is a noun?',
    'A noun is a naming word.', 'Names of people are nouns, like teacher and doctor.', 'Names of places are nouns, like school and park.',
    'Names of things are nouns, like ball and book.'),
  f('multiplication', 'c2', 'What is multiplication?',
    'Look at one group. It has four mangoes.', 'Now we make three equal groups.', 'We can add them: four and four and four.',
    'Multiplication is a short way to say it: 3 groups of 4 makes 12.'),
  f('solar', 'c4', 'What is the solar system?',
    'The Sun sits in the middle.', 'Mercury and Venus are closest to the Sun.', 'Our Earth is third, and Mars comes next.', 'Far away are Jupiter, Saturn, Uranus and Neptune.'),
  f('butterfly', 'c3', 'What is the life cycle of a butterfly?',
    'A butterfly lays a tiny egg on a leaf.', 'A caterpillar comes out and eats leaves.', 'It rests inside a pupa.', 'Then a butterfly flies out.'),
  f('shadow', 'c4', 'How is a shadow formed?',
    'Light travels in straight lines from the torch.', 'The ball blocks the light.', 'A dark shadow appears on the wall.', 'Bring the ball closer to the torch and the shadow grows bigger.'),
  f('magnet', 'c4', 'What does a magnet attract?',
    'Here is a magnet with two poles.', 'It pulls iron pins towards it.', 'It does not pull wood or paper.', 'Unlike poles attract and like poles repel.'),
  f('matter', 'c4', 'What are the states of matter?',
    'In a solid like ice the tiny parts are packed tightly.', 'Warm it and it melts into a liquid.', 'Heat it more and it becomes a gas called steam.'),
  f('food-chain', 'c4', 'What is a food chain?',
    'Grass makes food using sunlight.', 'A grasshopper eats the grass.', 'A frog eats the grasshopper.', 'A snake eats the frog.', 'An eagle eats the snake.'),
  f('habitat', 'c2', 'Where do animals live?',
    'Tigers and monkeys live in the forest.', 'Fish and turtles live in water.', 'Camels live in the desert.', 'Birds build nests in trees.'),
  f('day-night', 'c5', 'Why do we have day and night?',
    'The Sun shines on one side of the Earth.', 'That side has day.', 'The other side is dark, so it has night.', 'The Earth spins, so day turns into night.'),
  f('recycle', 'c3', 'How do we recycle waste?',
    'Food peels go in the wet waste bin.', 'Paper and cardboard go in the paper bin.', 'Plastic and metal go in another bin.', 'Recycled things become new things.'),
  f('transport', 'c1', 'What are the kinds of transport?',
    'Buses and cars travel on the road.', 'Trains run on rails.', 'Boats and ships move on water.', 'Aeroplanes fly in the sky.'),
  f('verb', 'c2', 'What is a verb?',
    'A verb is an action word.', 'Ravi can run.', 'Meena can jump.', 'We eat and we read.'),
  f('adjective', 'c2', 'What is an adjective?',
    'An adjective describes a noun.', 'The ball is big.', 'The ball is red.', 'The ball is round and new.'),
  f('sentence', 'c1', 'How do I make a sentence?',
    'Put the words in order.', 'Begin with a capital letter.', 'End with a full stop.'),
  f('story', 'c1', 'Tell me a short story',
    'Once, two friends met in a garden.', 'Then they had a problem: the ball was stuck in a tree.', 'In the end they solved it together.'),
  f('subtract', 'c2', 'Teach me to take away with mangoes',
    'We start with seven mangoes: 7 - 2 is our sum.', 'Two mangoes go away.', 'Count the ones that are left.', 'So 7 - 2 = 5.'),
  f('division', 'c3', 'How do we divide 12 mangoes among 3 children?',
    'We have 12 mangoes.', 'There are 3 plates.', 'Give one to each plate again and again.', 'Each child gets 4.'),
  f('angles', 'c5', 'Teach me about angles',
    'Two rays meet at a point to make an angle.', 'A small angle is acute.', 'A square corner is a right angle.', 'A wide angle is obtuse.'),
  f('rain-tamil', 'c3', 'மழை ஏன் பெய்கிறது?',
    'சூரியன் கடல் நீரைச் சூடாக்குகிறது.', 'நீர் ஆவியாகி மேலே செல்கிறது.', 'குளிர்ந்து மேகம் உருவாகிறது.', 'பிறகு மழை பெய்கிறது.'),
  f('plant-telugu', 'c2', 'మొక్క ఎలా పెరుగుతుంది?',
    'మట్టిలో ఒక విత్తనం ఉంది.', 'విత్తనం నుండి వేర్లు వస్తాయి.', 'తర్వాత మొలక పైకి వస్తుంది.', 'కాండం, ఆకులు పెరుగుతాయి.'),
];

/** The steps as the app's own local planner would draw them, with no AI. */
export function stepsOf(fixture: Fixture): Step[] {
  const section: SectionIndex = new Map();
  return fixture.says.map((say) => {
    const result = localStep({ say }, section);
    if (!result.ok) throw new Error(`${fixture.id}: ${result.reason}`);
    return result.step;
  });
}
