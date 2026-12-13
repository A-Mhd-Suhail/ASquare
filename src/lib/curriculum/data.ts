import type { GradeId } from '../grades';
import type { SubjectId } from './types';
import { MIDDLE_DATA } from './data-middle';
import { SENIOR_DATA } from './data-senior';

/**
 * Compact curriculum definition. Each topic line is
 *   "Title | request to the teacher | goal; goal"
 * Order within a grade goes from simpler to harder.
 */
export type ChapterSpec = [subject: SubjectId, chapter: string, topics: string[]];

export const CURRICULUM_DATA: Record<GradeId, ChapterSpec[]> = {
  ...MIDDLE_DATA,
  ...SENIOR_DATA,
  prek: [
    ['literacy', 'Meet the letters', [
      'Letters A, B, C | Teach me A, B, C | recognise A, B and C; hear the sound each letter makes',
      'Letters D, E, F | Teach me D, E, F | recognise D, E and F; hear the sound each letter makes',
      'Letters G, H, I | Teach me G, H, I | recognise G, H and I; hear the sound each letter makes',
      'Pictures and words | Teach me to name things around my house | name familiar objects from pictures',
    ]],
    ['maths', 'First numbers', [
      'Counting 1 to 5 | Teach me numbers from 1 to 5 | count up to five objects',
      'Counting 1 to 10 | Teach me numbers from 1 to 10 | say numbers to ten in order',
      'Circle, square, triangle | Teach me shapes | name three basic shapes',
      'Colours | Teach me colours | name common colours',
      'Big and small | Teach me big and small | compare sizes of two things',
    ]],
    ['evs', 'My world', [
      'My body | Teach me the parts of my body | name main body parts',
      'Animals we know | Teach me about animals we see | name common animals and their sounds',
    ]],
  ],
  lkg: [
    ['literacy', 'Letters and sounds', [
      'Letters A, B, C | Teach me A, B, C | recognise and trace A, B and C; link each to a beginning sound',
      'Letters A to E | Teach me letters A to E | recognise capital and small letters',
      'Letters F to J | Teach me letters F to J | recognise capital and small letters',
      'Letters K to O | Teach me letters K to O | recognise capital and small letters',
      'Letters P to T | Teach me letters P to T | recognise capital and small letters',
      'Letters U to Z | Teach me letters U to Z | recognise capital and small letters',
      'Beginning sounds | Teach me beginning sounds of words | hear the first sound in a word',
    ]],
    ['maths', 'Numbers and shapes', [
      'Numbers 1 to 10 | Teach me numbers from 1 to 10 | count, recognise and trace 1 to 10',
      'Numbers 11 to 20 | Teach me numbers from 11 to 20 | count and recognise 11 to 20',
      'Shapes | Teach me shapes | recognise circle, square and triangle',
      'Patterns | Teach me patterns | continue a simple repeating pattern',
      'More and less | Teach me more and less | compare two groups of objects',
      'First addition | Teach me addition | join two small groups and count the total',
    ]],
    ['evs', 'Around me', [
      'Parts of a plant | Teach me the parts of a plant | name root, stem, leaf and flower',
      'Fruits and vegetables | Teach me fruits and vegetables | name common foods',
      'Day and night | Teach me day and night | tell what we see in the day and at night',
    ]],
  ],
  ukg: [
    ['literacy', 'Reading begins', [
      'Letter sounds | Teach me letters A to E | say the sound of each letter',
      'Three letter words | Teach me to read three letter words | blend sounds to read words like cat',
      'Rhyming words | Teach me rhyming words | hear and make rhymes',
      'Picture reading | Teach me to match pictures with words | match a word to its picture',
    ]],
    ['maths', 'Number sense', [
      'Numbers 1 to 20 | Teach me numbers from 1 to 20 | count, read and write to 20',
      'Addition | Teach me addition | add numbers with a total up to 10',
      'Subtraction | Teach me subtraction | take away from numbers up to 10',
      'Shapes around us | Teach me shapes | find shapes in everyday things',
      'Comparing numbers | Teach me how to compare numbers | say which number is bigger',
      'Sharing a roti | Teach me half and quarter | share a whole into equal parts',
    ]],
    ['evs', 'Living things', [
      'Living and non-living | Teach me living and non-living things | tell living from non-living',
      'Weather | Teach me about weather | describe sunny, rainy and cold days',
      'Keeping clean | Teach me healthy habits | name daily hygiene habits',
    ]],
  ],
  c1: [
    ['english', 'Words and sentences', [
      'The alphabet | Teach me the whole alphabet A to Z | read all letters in order',
      'Naming words | Teach me naming words | find nouns in simple sentences',
      'Making sentences | Teach me how to make a sentence | build a sentence with a capital letter and full stop',
      'A short story | Read me a very short story and ask me questions | understand a short story',
    ]],
    ['maths', 'Joyful numbers', [
      'Numbers 1 to 20 | Teach me numbers from 1 to 20 | read, write and order numbers to 20',
      'Addition | Teach me addition | add within 20 using objects',
      'Subtraction | Teach me subtraction | subtract within 20 using objects',
      'Shapes | Teach me shapes | name and sort flat shapes',
      'Rupees and coins | Teach me Indian coins and notes | recognise common coins and notes',
      'Measuring length | Teach me how to measure length | compare longer and shorter',
      'Reading a clock | Teach me to read the clock by the hour | read time to the hour',
    ]],
    ['evs', 'Myself and nature', [
      'My family | Teach me about families | talk about people in a family',
      'Plants around us | Teach me about plants | name parts of a plant and what they need',
      'Water | Teach me why water is important | say how we use and save water',
      'My senses | Teach me the five senses | link each sense to a body part',
    ]],
  ],
  c2: [
    ['english', 'Language', [
      'Action words | Teach me action words | find and use verbs',
      'Describing words | Teach me describing words | use adjectives in sentences',
      'One and many | Teach me singular and plural | form simple plurals',
      'Reading for meaning | Read me a short passage and ask me questions | answer questions about a passage',
    ]],
    ['maths', 'Numbers and operations', [
      'Place value | Teach me tens and ones | break two digit numbers into tens and ones',
      'Addition | Teach me addition | add two digit numbers',
      'Subtraction | Teach me subtraction | subtract two digit numbers',
      'Multiplication | Teach me multiplication | understand equal groups',
      'Table of 2 | Teach me the table of 2 | recall the table of 2',
      'Table of 5 | Teach me the table of 5 | recall the table of 5',
      'Money | Teach me how to add money in rupees | make an amount with coins and notes',
      'Time | Teach me to read the clock | read time to the half hour',
    ]],
    ['evs', 'Around us', [
      'Food we eat | Teach me where food comes from | trace food to plants and animals',
      'Animals and homes | Teach me where animals live | match animals to their homes',
      'Seasons | Teach me the seasons in India | describe summer, monsoon and winter',
      'Air | Teach me about air around us | notice that air is everywhere',
    ]],
  ],
  c3: [
    ['english', 'Reading and writing', [
      'Nouns and pronouns | Teach me nouns and pronouns | replace nouns with pronouns',
      'Tenses | Teach me past, present and future | use simple tenses',
      'Punctuation | Teach me punctuation marks | use full stop, comma and question mark',
      'Writing a paragraph | Teach me how to write a short paragraph | write connected sentences on one idea',
    ]],
    ['maths', 'Maths Mela skills', [
      'Numbers to 1000 | Teach me three digit numbers and place value | read and expand three digit numbers',
      'Addition with carrying | Teach me addition | add three digit numbers',
      'Subtraction with borrowing | Teach me subtraction | subtract three digit numbers',
      'Multiplication | Teach me multiplication | use arrays and tables',
      'Division | Teach me division | share equally and find remainders',
      'Fractions | Teach me fractions | name halves and quarters',
      'Shapes | Teach me shapes | count sides and corners',
      'Length, weight, capacity | Teach me measurement units | choose sensible units',
      'Pictographs | Teach me how to read a pictograph | read simple data shown with pictures; use the key that says how many one picture stands for',
    ]],
    ['evs', 'Our wondrous world', [
      'Living and non-living | Teach me living and non-living things | use features of life to classify',
      'Parts of a plant | Teach me what each part of a plant does | explain the job of each part',
      'The water cycle | Teach me the water cycle | describe evaporation, clouds and rain',
      'Food and health | Teach me a balanced diet | sort food by what it does for us',
      'Animals | Teach me how animals move and eat | compare animal features',
    ]],
  ],
  c4: [
    ['english', 'Language and expression', [
      'Adverbs | Teach me adverbs | describe how an action happens',
      'Prepositions and conjunctions | Teach me prepositions and joining words | link words and ideas',
      'Comprehension | Give me a passage and teach me how to find answers in it | find main idea and details',
      'Letter writing | Teach me how to write a letter | organise a simple letter',
    ]],
    ['maths', 'Number and space', [
      'Large numbers | Teach me place value up to ten thousand | read, compare and expand numbers',
      'Multiplication | Teach me multiplication | multiply two digit numbers',
      'Division | Teach me division | divide with remainders',
      'Fractions | Teach me fractions | compare and find equivalent fractions',
      'Decimals with money | Teach me decimals using rupees and paise | read two decimal places',
      'Perimeter | Teach me perimeter | find the boundary length of a shape',
      'Time | Teach me how to find elapsed time | calculate durations',
      'Data | Teach me how to read and draw bar charts | represent data',
    ]],
    ['evs', 'Science around us', [
      'Food chains | Teach me food chains | trace energy from plants to animals',
      'How plants make food | Teach me how plants make food | explain the role of sunlight, water and air',
      'States of water | Teach me ice, water and steam | explain melting and evaporation',
      'Human body | Teach me how we breathe and digest food | name organs and their jobs',
      'Natural resources | Teach me natural resources and how to save them | suggest ways to conserve',
    ]],
  ],
  c5: [
    ['english', 'Reading, grammar, writing', [
      'Tenses | Teach me the continuous and perfect tenses | choose the right tense',
      'Direct and indirect speech | Teach me direct and indirect speech | rewrite what someone said',
      'Active reading | Teach me how to infer meaning from a passage | support an inference with evidence',
      'Story writing | Teach me how to plan a story | plan a beginning, middle and end',
    ]],
    ['maths', 'Reasoning with numbers', [
      'Large numbers | Teach me lakhs and place value | use the Indian number system',
      'Factors and multiples | Teach me factors and multiples | find factors and common multiples',
      'Fractions | Teach me adding fractions with different denominators | use equivalent fractions',
      'Decimals | Teach me decimals | add and compare decimals',
      'Percent idea | Teach me what per cent means | connect per cent to hundredths',
      'Area and perimeter | Teach me area and perimeter | find area of rectangles',
      'Angles | Teach me angles | compare acute, right and obtuse angles',
      'Volume | Teach me volume using cubes | count unit cubes',
      'Data handling | Teach me how to understand graphs | draw conclusions from data',
    ]],
    ['evs', 'Science and environment', [
      'Photosynthesis | Teach me photosynthesis | explain how plants make food and release oxygen',
      'Digestion | Teach me the journey of food through the body | order the digestive organs',
      'Water cycle and conservation | Teach me the water cycle | connect the cycle to saving water',
      'Force and simple machines | Teach me simple machines | give examples of levers, pulleys and ramps',
      'Earth, Sun and Moon | Teach me day, night and the phases of the Moon | explain them using the positions of the Sun, Earth and Moon',
      'Mixtures and separation | Teach me how to separate mixtures with a safe experiment | choose a separation method',
    ]],
  ],
};
