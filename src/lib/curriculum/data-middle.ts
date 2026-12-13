import type { ChapterSpec } from './data';

/** Classes 6 to 8. */
export const MIDDLE_DATA: Record<'c6' | 'c7' | 'c8', ChapterSpec[]> = {
  c6: [
    // Mathematics: Ganita Prakash
    ['maths', 'Patterns in Mathematics', [
      'Number sequences | Teach me to find patterns in number sequences | continue counting, odd, square and triangular numbers; explain the rule of a sequence',
      'Shape sequences | Teach me how shapes can grow in patterns | link a sequence of shapes to a number sequence; see that adding odd numbers from 1 gives square numbers',
    ]],
    ['maths', 'Lines and Angles', [
      'Points, lines and rays | Teach me about points, line segments, lines and rays | tell a line, a ray and a line segment apart; name them with letters',
      'Types of angles | Teach me the types of angles | identify acute, right, obtuse, straight and reflex angles',
      'Measuring angles | Teach me to use a protractor | measure and draw angles in degrees; know a right angle is 90 degrees',
    ]],
    ['maths', 'Number Play', [
      'Palindromes and digit puzzles | Teach me number palindromes and digit puzzles | recognise palindromic numbers; reason about digits and place value',
      'Estimating and number games | Teach me to estimate and play number games | make sensible estimates; find a winning strategy in a simple number game',
    ]],
    ['maths', 'Data Handling and Presentation', [
      'Collecting and organising data | Teach me to collect data and use tally marks | make a frequency table; answer questions from organised data',
      'Pictographs and bar graphs | Teach me to draw pictographs and bar graphs | choose a suitable scale; read and draw a bar graph',
    ]],
    ['maths', 'Prime Time', [
      'Factors and multiples | Teach me factors and multiples | list factors and multiples of a number; find common factors and common multiples',
      'Prime and composite numbers | Teach me prime and composite numbers | tell primes from composites; know 1 is neither; write a number as a product of primes',
      'Divisibility tests | Teach me divisibility tests | test divisibility by 2, 4, 5, 8 and 10',
    ]],
    ['maths', 'Perimeter and Area', [
      'Perimeter | Teach me perimeter | find the perimeter of rectangles, squares and triangles',
      'Area | Teach me area | find area by counting unit squares; use length times breadth for a rectangle',
    ]],
    ['maths', 'Fractions', [
      'Fractions on a number line | Teach me fractions as parts of a whole | show fractions on a number line; write mixed fractions',
      'Equivalent fractions | Teach me equivalent fractions and comparing fractions | find equivalent fractions; compare two fractions',
      'Adding and subtracting fractions | Teach me to add and subtract fractions | add and subtract fractions with like and unlike denominators',
    ]],
    ['maths', 'Playing with Constructions', [
      'Drawing with a compass | Teach me to draw with a ruler and compass | draw a circle of a given radius; make simple designs with arcs',
      'Constructing squares and rectangles | Teach me to construct squares and rectangles | construct a rectangle of given sides; check that opposite sides are equal and all angles are 90 degrees',
    ]],
    ['maths', 'Symmetry', [
      'Line symmetry | Teach me about lines of symmetry | find lines of symmetry in figures; complete a symmetric figure',
      'Rotational symmetry | Teach me rotational symmetry | check if a shape looks the same after a turn; find angles of rotational symmetry',
    ]],
    ['maths', 'The Other Side of Zero', [
      'Meeting negative numbers | Teach me about numbers less than zero | read positive and negative numbers on a number line; compare integers',
      'Adding and subtracting integers | Teach me to add and subtract integers | add and subtract using a number line or tokens; know a number and its opposite add to zero',
    ]],

    // Science: Curiosity
    ['science', 'The Wonderful World of Science', [
      'Thinking like a scientist | Teach me how scientists ask questions | ask a question; observe, guess, test and conclude',
    ]],
    ['science', 'Diversity in the Living World', [
      'Grouping plants and animals | Teach me how plants and animals are grouped | group plants as herbs, shrubs and trees; group by features such as leaf veins and roots',
      'Habitats and adaptation | Teach me about habitats and adaptations | say what a habitat is; give examples of adaptations in living things of deserts, mountains and water',
    ]],
    ['science', 'Mindful Eating: A Path to a Healthy Body', [
      'Nutrients in food | Teach me the nutrients in our food | name carbohydrates, proteins, fats, vitamins and minerals; say what each mainly does; know why roughage and water matter',
      'Balanced diet and deficiencies | Teach me about a balanced diet | plan a balanced meal; link scurvy to lack of vitamin C and goitre to lack of iodine',
    ]],
    ['science', 'Exploring Magnets', [
      'Magnets and their poles | Teach me about magnets | tell magnetic from non-magnetic materials; know like poles repel and unlike poles attract',
      'The magnetic compass | Teach me how a compass works | explain that a freely hanging magnet rests north-south; use a compass to find directions',
    ]],
    ['science', 'Measurement of Length and Motion', [
      'Measuring length | Teach me to measure length correctly | use metre, centimetre, millimetre and kilometre; read a scale without common mistakes',
      'Types of motion | Teach me the types of motion | identify linear, circular and oscillatory motion; describe position from a reference point',
    ]],
    ['science', 'Materials Around Us', [
      'Properties of materials | Teach me how materials are grouped | compare lustre, hardness, transparency and solubility; say why a material suits an object',
      'What is matter | Teach me what matter is | know matter has mass and takes up space',
    ]],
    ['science', 'Temperature and its Measurement', [
      'Thermometers | Teach me how to measure temperature | know touch is not reliable; tell clinical and laboratory thermometers apart; know normal body temperature is about 37 degrees Celsius',
    ]],
    ['science', 'A Journey through States of Water', [
      'Three states of water | Teach me how water changes state | explain melting, freezing, evaporation and condensation; know what makes evaporation faster',
      'The water cycle | Teach me the water cycle | describe how water moves through evaporation, clouds and rain; give ways to conserve water',
    ]],
    ['science', 'Methods of Separation in Everyday Life', [
      'Separating solid mixtures | Teach me to separate mixtures of solids | use handpicking, threshing, winnowing, sieving and magnetic separation',
      'Separating solids from liquids | Teach me to separate solids from liquids | use sedimentation, decantation, filtration and evaporation',
    ]],
    ['science', 'Living Creatures: Exploring their Characteristics', [
      'What makes something living | Teach me the features of living things | name movement, growth, nutrition, respiration, excretion, response and reproduction',
      'Life cycles | Teach me the life cycles of plants and animals | describe seed germination; describe the life cycles of a mosquito and a frog',
    ]],
    ['science', "Nature's Treasures", [
      'Air, water, soil and forests | Teach me about our natural resources | say why air, water, soil, rocks and forests matter; suggest ways to protect them',
      'Renewable and non-renewable | Teach me renewable and non-renewable resources | sort resources into the two groups; know coal and petroleum are fossil fuels',
    ]],
    ['science', 'Beyond Earth', [
      'Stars and constellations | Teach me about stars and constellations | recognise a few star patterns; know the Pole Star marks the north',
      'The solar system | Teach me about the solar system | name the eight planets in order; tell stars, planets and moons apart',
    ]],

    // Social science: Exploring Society
    ['social', 'Locating Places on the Earth', [
      'Maps and symbols | Teach me how to read a map | use scale, directions and symbols',
      'Latitude and longitude | Teach me latitude and longitude | find a place using the two; know the equator and prime meridian; link longitude to time',
    ]],
    ['social', 'Oceans and Continents', [
      'Continents and oceans | Teach me the continents and oceans | name seven continents and five oceans; find them on a map',
    ]],
    ['social', 'Landforms and Life', [
      'Mountains, plateaus and plains | Teach me the main landforms | compare mountains, plateaus and plains; say how people live on each',
    ]],
    ['social', 'Timeline and Sources of History', [
      'Reading a timeline | Teach me how to read a historical timeline | use BCE and CE; know there is no year zero; count centuries',
      'Sources of history | Teach me how we learn about the past | give examples of archaeological, literary and oral sources',
    ]],
    ['social', 'India, That Is Bharat', [
      'Names of India | Teach me how India got its names | know names such as Bharata, Jambudvipa and India; say where some of these names come from',
    ]],
    ['social', 'The Beginnings of Indian Civilisation', [
      'Harappan civilisation | Teach me about the Harappan civilisation | locate major Harappan cities; describe town planning, drainage, crafts and trade',
    ]],
    ['social', "India's Cultural Roots", [
      'Vedas and early schools of thought | Teach me about the Vedas and early Indian ideas | name the four Vedas; describe the main ideas of Vedanta, Buddhism and Jainism',
      'Folk and tribal traditions | Teach me about folk and tribal traditions | see how folk and tribal traditions and other Indian schools of thought influenced each other',
    ]],
    ['social', "Unity in Diversity, or 'Many in the One'", [
      "India's diversity | Teach me about unity in diversity in India | give examples from food, clothing, festivals and epics; explain what unites people",
    ]],
    ['social', 'Family and Community', [
      'Families and communities | Teach me about families and communities | describe joint and nuclear families; say how community members help one another',
    ]],
    ['social', 'Grassroots Democracy, Part 1: Governance', [
      'Government and democracy | Teach me what government and democracy mean | name the legislature, executive and judiciary; tell the local, state and national levels apart',
    ]],
    ['social', 'Grassroots Democracy, Part 2: Local Government in Rural Areas', [
      'Panchayati Raj | Teach me how Panchayati Raj works | name the gram, block and district levels; say what the Gram Sabha does',
    ]],
    ['social', 'Grassroots Democracy, Part 3: Local Government in Urban Areas', [
      'Urban local bodies | Teach me how towns and cities are governed | name municipal corporations, municipal councils and nagar panchayats; list their duties',
    ]],
    ['social', 'The Value of Work', [
      'Economic and non-economic activities | Teach me why all work has value | tell economic from non-economic activities; respect unpaid work at home and seva',
    ]],
    ['social', 'Economic Activities Around Us', [
      'Three sectors of the economy | Teach me the three sectors of the economy | sort activities into primary, secondary and tertiary; trace how a product reaches us',
    ]],

    // English: Poorvi
    ['english', 'A Bottle of Dew', [
      'Story of a bottle of dew | Teach me the story A Bottle of Dew by Sudha Murty from my Class 6 English book, Poorvi | retell the story; explain why hard work matters more than searching for magic',
    ]],
    ['english', 'The Raven and the Fox', [
      'Flattery in a fable | Teach me the poem The Raven and the Fox from my Class 6 English book, Poorvi | explain how flattery tricks the raven; find rhyming words',
    ]],
    ['english', 'Rama to the Rescue', [
      'A clever plan | Teach me the folk tale Rama to the Rescue from my Class 6 English book, Poorvi | describe how a couple outwits a thief; read a story told in pictures with speech bubbles',
    ]],
    ['english', 'The Unlikely Best Friends', [
      'An elephant and a dog | Teach me the story The Unlikely Best Friends from my Class 6 English book, Poorvi | describe how the elephant and the dog become friends; talk about what friendship needs',
    ]],
    ['english', "A Friend's Prayer", [
      'A poem about friendship | Teach me the poem A Friend\'s Prayer from my Class 6 English book, Poorvi | say what the speaker wishes to be as a friend; find rhyming words',
    ]],
    ['english', 'The Chair', [
      'Who is a real friend | Teach me the story The Chair from my Class 6 English book, Poorvi | explain how a grandfather helps a boy judge real friendship; describe the characters',
    ]],
    ['english', 'Neem Baba', [
      'The useful neem tree | Teach me the lesson Neem Baba from my Class 6 English book, Poorvi | list uses of the neem tree; ask and answer questions about a tree',
    ]],
    ['english', 'What a Bird Thought', [
      "A bird's growing world | Teach me the poem What a Bird Thought from my Class 6 English book, Poorvi | trace how the bird's idea of the world changes; connect it to growing up",
    ]],
    ['english', 'Spices That Heal Us', [
      'Spices in the kitchen | Teach me the lesson Spices That Heal Us from my Class 6 English book, Poorvi | name common Indian spices; say how some are used in home remedies; read for information',
    ]],
    ['english', 'Change of Heart', [
      'Playing fair | Teach me the story Change of Heart from my Class 6 English book, Poorvi | explain what sporting spirit means; describe how a character changes',
    ]],
    ['english', 'The Winner', [
      'Winning and trying | Teach me the poem The Winner from my Class 6 English book, Poorvi | talk about effort and winning; read the poem with expression',
    ]],
    ['english', 'Yoga, a Way of Life', [
      'Reading about yoga | Teach me the lesson Yoga, a Way of Life from my Class 6 English book, Poorvi | say how yoga helps body and mind; pick out main ideas from a text',
    ]],
    ['english', 'Hamara Bharat, Incredible India', [
      'Places in India | Teach me the lesson Hamara Bharat, Incredible India from my Class 6 English book, Poorvi | describe some places in India; use describing words about a place',
    ]],
    ['english', 'The Kites', [
      'Kites in the sky | Teach me the poem The Kites from my Class 6 English book, Poorvi | picture the scene in the poem; find describing words and rhymes',
    ]],
    ['english', 'Ila Sachani: Embroidering Dreams with Her Feet', [
      'An artist who embroiders with her feet | Teach me the lesson about the embroidery artist Ila Sachani from my Class 6 English book, Poorvi | describe how she learned embroidery using her feet; talk about determination; read a life story',
    ]],
    ['english', 'National War Memorial', [
      'Remembering brave soldiers | Teach me the lesson National War Memorial from my Class 6 English book, Poorvi | say that it is in New Delhi and honours soldiers who died for India; read a description of a place',
    ]],
  ],

  c7: [
    // Mathematics: Ganita Prakash, Parts I and II
    ['maths', 'Large Numbers Around Us', [
      'Lakhs and crores | Teach me to read and write large numbers | use Indian and international place value; compare large numbers',
      'Rounding and estimating | Teach me to round off and estimate large numbers | round to a chosen place; estimate sums and products',
    ]],
    ['maths', 'Arithmetic Expressions', [
      'Terms and order | Teach me how to evaluate arithmetic expressions | identify terms; evaluate using brackets and the correct order; compare expressions',
      'Brackets and distributivity | Teach me to remove brackets | handle a minus sign before a bracket; use the distributive property',
    ]],
    ['maths', 'A Peek Beyond the Point', [
      'Tenths and hundredths | Teach me decimals | read and write tenths, hundredths and thousandths; show decimals on a number line',
      'Adding and subtracting decimals | Teach me to add and subtract decimals | line up place values; use decimals for length, weight and money',
    ]],
    ['maths', 'Expressions using Letter-Numbers', [
      'Letters for numbers | Teach me algebraic expressions with letters | write a rule using letters; find the value of an expression',
      'Simplifying expressions | Teach me to simplify algebraic expressions | combine like terms; keep unlike terms separate',
    ]],
    ['maths', 'Parallel and Intersecting Lines', [
      'Intersecting lines | Teach me about angles made by intersecting lines | use vertically opposite angles and linear pairs; recognise perpendicular lines',
      'Parallel lines and transversals | Teach me about parallel lines and a transversal | know corresponding and alternate angles are equal; know interior angles on one side add to 180 degrees',
    ]],
    ['maths', 'Number Play', [
      'Parity | Teach me odd and even number reasoning | predict whether a sum is odd or even; solve puzzles using parity',
      'Magic squares and Virahanka numbers | Teach me magic squares and the Virahanka-Fibonacci sequence | complete a 3 by 3 magic square; get each term by adding the two before it',
    ]],
    ['maths', 'A Tale of Three Intersecting Lines', [
      'Constructing triangles | Teach me to construct triangles | construct a triangle from given sides or angles; check the triangle inequality',
      'Angles and altitudes of a triangle | Teach me about angles and altitudes of a triangle | use the angle sum of 180 degrees; draw an altitude',
    ]],
    ['maths', 'Working with Fractions', [
      'Multiplying fractions | Teach me to multiply fractions | multiply fractions and mixed numbers; picture a product as area',
      'Dividing fractions | Teach me to divide fractions | use the reciprocal; solve word problems',
    ]],
    ['maths', 'Geometric Twins', [
      'Congruent figures | Teach me congruence of triangles | know congruent figures match exactly; use SSS, SAS, ASA, AAS and RHS',
      'Isosceles and equilateral triangles | Teach me the angles of isosceles and equilateral triangles | know angles opposite equal sides are equal; know each angle of an equilateral triangle is 60 degrees',
    ]],
    ['maths', 'Operations with Integers', [
      'Multiplying integers | Teach me to multiply integers | apply the sign rules; explain them with patterns or tokens',
      'Dividing integers | Teach me to divide integers | apply the sign rules; know division by zero is not defined',
    ]],
    ['maths', 'Finding Common Ground', [
      'HCF | Teach me the highest common factor | find HCF using prime factors; use it in word problems',
      'LCM | Teach me the lowest common multiple | find LCM using prime factors; use it in word problems',
    ]],
    ['maths', 'Another Peek Beyond the Point', [
      'Multiplying decimals | Teach me to multiply decimals | place the decimal point correctly; estimate to check an answer',
      'Dividing decimals | Teach me to divide decimals | divide by 10, 100 and 1000; divide by a decimal',
    ]],
    ['maths', 'Connecting the Dots', [
      'Mean and median | Teach me mean and median | find the mean and median; say what each tells about the data',
      'Reading graphs | Teach me to read and compare graphs | read dot plots and double bar graphs; draw conclusions',
    ]],
    ['maths', 'Constructions and Tilings', [
      'Compass constructions | Teach me geometric constructions with ruler and compass | construct a perpendicular bisector and an angle bisector; construct 60 degrees',
      'Tilings | Teach me about tiling a plane | tile without gaps or overlaps; reason about which grids can be tiled',
    ]],
    ['maths', 'Finding the Unknown', [
      'Simple equations | Teach me to solve simple equations | keep both sides balanced; check the solution by putting it back',
      'Equations from word problems | Teach me to make equations from word problems | choose a letter for the unknown; form and solve the equation',
    ]],

    // Science: Curiosity
    ['science', 'The Ever-Evolving World of Science', [
      'How science keeps growing | Teach me how scientific knowledge changes | ask testable questions; know new evidence can change an explanation',
    ]],
    ['science', 'Exploring Substances: Acidic, Basic, and Neutral', [
      'Indicators | Teach me acids, bases and indicators | test with litmus, turmeric and red rose extract; know acids turn blue litmus red and bases turn red litmus blue',
      'Neutralisation | Teach me neutralisation | know an acid and a base react to form salt and water, releasing heat; give everyday uses',
    ]],
    ['science', 'Electricity: Circuits and their Components', [
      'Simple circuits | Teach me how an electric circuit works | connect a cell, bulb and switch; know current flows only in a closed circuit; read circuit symbols',
      'Conductors and insulators | Teach me conductors and insulators | test materials; give examples; follow electrical safety rules',
    ]],
    ['science', 'The World of Metals and Non-metals', [
      'Properties of metals and non-metals | Teach me how metals and non-metals differ | compare lustre, malleability, ductility and conduction of heat and electricity',
      'Rusting and reactions | Teach me how metals and non-metals react with air and water | know rusting needs both air and water; know metal oxides are usually basic and non-metal oxides are usually acidic',
    ]],
    ['science', 'Changes Around Us: Physical and Chemical', [
      'Physical and chemical changes | Teach me physical and chemical changes | know a chemical change makes new substances and a physical change does not; give examples such as melting ice (physical) and rusting (chemical)',
      'Burning and weathering | Teach me about combustion and slow natural changes | know burning needs fuel, oxygen and ignition temperature; describe weathering of rocks',
    ]],
    ['science', 'Adolescence: A Stage of Growth and Change', [
      'Changes in adolescence | Teach me about changes during adolescence | know puberty brings physical and emotional changes caused by hormones; know each person changes at a different pace',
      'Staying healthy while growing | Teach me healthy habits for adolescents | describe menstrual and personal hygiene; eat well; refuse harmful substances; ask trusted adults for help',
    ]],
    ['science', 'Heat Transfer in Nature', [
      'Conduction, convection and radiation | Teach me how heat travels | explain the three ways; know heat flows from hotter to colder; explain land and sea breezes',
      'Water on and under the ground | Teach me how water moves in nature | describe the water cycle and infiltration into groundwater',
    ]],
    ['science', 'Measurement of Time and Motion', [
      'Measuring time | Teach me how time is measured | know the second is the SI unit; explain the time period of a simple pendulum',
      'Speed | Teach me about speed | calculate speed as distance divided by time; tell uniform from non-uniform motion',
    ]],
    ['science', 'Life Processes in Animals', [
      'Digestion | Teach me how food is digested | trace food through the human digestive system; say what the main organs do',
      'Breathing and respiration | Teach me breathing and respiration | know breathing takes in air and respiration releases energy from food; compare inhaled and exhaled air',
    ]],
    ['science', 'Life Processes in Plants', [
      'Photosynthesis | Teach me photosynthesis | know leaves use carbon dioxide, water and sunlight with chlorophyll to make glucose and release oxygen',
      'Transport and respiration in plants | Teach me how water and food move in plants | know xylem carries water and phloem carries food; know plants respire all the time',
    ]],
    ['science', 'Light: Shadows and Reflections', [
      'Shadows and straight-line light | Teach me how shadows form | know light travels in straight lines; explain shadows and a pinhole camera',
      'Reflection in a plane mirror | Teach me about reflection | describe the image in a plane mirror; explain left-right reversal',
    ]],
    ['science', 'Earth, Moon, and the Sun', [
      'Day, night and seasons | Teach me rotation and revolution of the Earth | link rotation to day and night; link the tilted axis and revolution to seasons',
      'Eclipses | Teach me about solar and lunar eclipses | explain the positions of Sun, Earth and Moon; never look directly at the Sun',
    ]],

    // Social science: Exploring Society, Parts I and II
    ['social', 'Geographical Diversity of India', [
      'Physical regions of India | Teach me the physical regions of India | locate the Himalayas, northern plains, desert, peninsular plateau, coasts and islands',
    ]],
    ['social', 'Understanding the Weather', [
      'Weather instruments | Teach me how weather is measured | name temperature, rainfall, pressure, wind and humidity and the instrument for each',
    ]],
    ['social', 'Climates of India', [
      'Monsoon and climate | Teach me about the climates of India | tell weather from climate; explain the monsoon and what affects climate',
      'Climate risks | Teach me about floods, droughts and climate change | give causes and ways to stay safe',
    ]],
    ['social', 'New Beginnings: Cities and States', [
      'Janapadas and mahajanapadas | Teach me about the second urbanisation of India | describe janapadas and mahajanapadas; say how iron and trade helped cities grow',
    ]],
    ['social', 'The Rise of Empires', [
      'The Maurya empire | Teach me about the Maurya empire | say what an empire is; describe Chandragupta Maurya, Kautilya and Ashoka',
    ]],
    ['social', 'The Age of Reorganisation', [
      'After the Mauryas | Teach me about India after the Mauryan empire | name dynasties such as the Shungas, Satavahanas and Kushanas; give examples of art and trade',
    ]],
    ['social', 'The Gupta Era', [
      'The Guptas | Teach me about the Gupta era | describe Gupta rulers, administration and achievements such as the work of Aryabhata and Kalidasa',
    ]],
    ['social', 'How the Land Becomes Sacred', [
      'Sacred geography | Teach me how places become sacred | give examples of pilgrimage sites, rivers and mountains; say how pilgrimage connects people',
    ]],
    ['social', 'From the Rulers to the Ruled', [
      'Types of government | Teach me the types of government | compare democracy, monarchy, theocracy and dictatorship',
    ]],
    ['social', 'The Constitution of India', [
      'Making and values of the Constitution | Teach me about the Constitution of India | know it came into force on 26 January 1950; explain the Preamble, rights and duties',
    ]],
    ['social', 'From Barter to Money', [
      'How money began | Teach me how we moved from barter to money | explain problems of barter; describe coins, notes and digital payments',
    ]],
    ['social', 'Understanding Markets', [
      'How markets work | Teach me how markets work | explain how demand and supply affect price; tell wholesale from retail; read quality marks',
    ]],
    ['social', 'The Story of Indian Farming', [
      'Farming in India | Teach me about farming in India | name kharif and rabi crops; describe irrigation, soils and farming challenges',
    ]],
    ['social', 'India and Her Neighbours', [
      "India's neighbours | Teach me about India and its neighbouring countries | locate them on a map; describe shared history and cooperation",
    ]],
    ['social', 'Empires and Kingdoms: 6th to 10th Centuries', [
      'Kingdoms of north and south | Teach me about Indian kingdoms from the 6th to 10th centuries | know Harsha, the Chalukyas, Pallavas, Palas, Pratiharas and Rashtrakutas; give examples of culture',
    ]],
    ['social', 'Turning Tides: 11th and 12th Centuries', [
      'Changes in the 11th and 12th centuries | Teach me about India in the 11th and 12th centuries | describe the Cholas, invasions from the north-west and the events that led to the Delhi Sultanate in 1206',
    ]],
    ['social', 'India, a Home to Many', [
      'Communities that came to India | Teach me how India became home to many communities | give examples such as Jews, Parsis and Tibetans; explain the value of acceptance',
    ]],
    ['social', 'The State, the Government, and You', [
      'State and government | Teach me the difference between a state and a government | name the features of a state; say what government does for citizens',
    ]],
    ['social', "Infrastructure: Engine of India's Development", [
      'Infrastructure | Teach me what infrastructure is | give examples in transport, communication and energy; explain its role in development',
    ]],
    ['social', 'Banks and the Magic of Finance', [
      'Saving and banking | Teach me how banks work | explain deposits, loans and interest; keep passwords and OTPs secret',
    ]],

    // English: Poorvi
    ['english', 'The Day the River Spoke', [
      'A girl and a river | Teach me the story The Day the River Spoke from my Class 7 English book, Poorvi | retell the story of a girl who wants to go to school; describe how sounds are shown in words',
    ]],
    ['english', 'Try Again', [
      'Never giving up | Teach me the poem Try Again from my Class 7 English book, Poorvi | explain the message of perseverance; find repeated lines and rhymes',
    ]],
    ['english', 'Three Days to See', [
      "Helen Keller's wish | Teach me Helen Keller's essay Three Days to See from my Class 7 English book, Poorvi | know Helen Keller could not see or hear; say why we should value our senses",
    ]],
    ['english', 'Animals, Birds, and Dr. Dolittle', [
      'Talking with animals | Teach me the story Animals, Birds, and Dr. Dolittle from my Class 7 English book, Poorvi | describe how Dr. Dolittle learns animal language; describe characters',
    ]],
    ['english', 'A Funny Man', [
      'Nonsense humour | Teach me the poem A Funny Man from my Class 7 English book, Poorvi | spot what is silly and why it is funny; find rhymes',
    ]],
    ['english', 'Say the Right Thing', [
      'Words and manners | Teach me the humorous play Say the Right Thing from my Class 7 English book, Poorvi | explain how careless words embarrass people; use polite expressions',
    ]],
    ['english', "My Brother's Great Invention", [
      'A young inventor | Teach me the story My Brother\'s Great Invention from my Class 7 English book, Poorvi | retell what happens when Anand says he has built a time machine; separate facts from imagination',
    ]],
    ['english', 'Paper Boats', [
      "A child's paper boats | Teach me Rabindranath Tagore's poem Paper Boats from my Class 7 English book, Poorvi | picture the child's actions and hopes; notice imagery",
    ]],
    ['english', 'North, South, East, West', [
      'Postcards across India | Teach me the lesson North, South, East, West from my Class 7 English book, Poorvi | follow a trip through different parts of India told in postcards; write a short postcard',
    ]],
    ['english', 'The Tunnel', [
      'A night at the tunnel | Teach me the story The Tunnel by Ruskin Bond from my Class 7 English book, Poorvi | describe the boy, the watchman and the leopard; explain how suspense builds',
    ]],
    ['english', 'Travel', [
      'Dreaming of far places | Teach me the poem Travel by Edna St. Vincent Millay from my Class 7 English book, Poorvi | explain the longing to travel by train, wherever it may go; find sound and picture imagery',
    ]],
    ['english', 'Conquering the Summit', [
      'Arunima Sinha on Everest | Teach me the lesson Conquering the Summit, about Arunima Sinha, from my Class 7 English book, Poorvi | know she climbed Everest in 2013 with an artificial leg; talk about determination',
    ]],
    ['english', 'A Homage to Our Brave Soldiers', [
      'Honouring soldiers | Teach me the lesson A Homage to Our Brave Soldiers from my Class 7 English book, Poorvi | say why the nation remembers its soldiers; read a text about a memorial',
    ]],
    ['english', 'My Dear Soldiers', [
      "A tribute in verse | Teach me A. P. J. Abdul Kalam's poem My Dear Soldiers from my Class 7 English book, Poorvi | say how the poet thanks soldiers; read with feeling",
    ]],
    ['english', 'Rani Abbakka', [
      'The queen of Ullal | Teach me the lesson about Rani Abbakka from my Class 7 English book, Poorvi | know she was a queen of Ullal who resisted the Portuguese in the 16th century; read a historical life story',
    ]],
  ],

  c8: [
    // Mathematics: Ganita Prakash, Parts I and II
    ['maths', 'A Square and A Cube', [
      'Squares and square roots | Teach me square numbers and square roots | recognise perfect squares; find square roots using prime factors',
      'Cubes and cube roots | Teach me cube numbers and cube roots | recognise perfect cubes; find cube roots using prime factors',
    ]],
    ['maths', 'Power Play', [
      'Laws of exponents | Teach me exponents and their laws | multiply and divide powers of the same base; use zero and negative exponents',
      'Scientific notation | Teach me scientific notation | write very large and very small numbers using powers of 10',
    ]],
    ['maths', 'A Story of Numbers', [
      'History of number systems | Teach me how number systems developed | compare Roman, Egyptian, Mesopotamian and Hindu numerals; explain base and place value; know the role of zero',
    ]],
    ['maths', 'Quadrilaterals', [
      'Rectangles and squares | Teach me the properties of rectangles and squares | use properties of sides, angles and diagonals',
      'Parallelograms, rhombuses, kites and trapeziums | Teach me the other special quadrilaterals | compare their properties; know the angle sum of a quadrilateral is 360 degrees',
    ]],
    ['maths', 'Number Play', [
      'Divisibility reasoning | Teach me to reason about divisibility | use tests for 3, 9 and 11; explain why they work; solve digit puzzles',
    ]],
    ['maths', 'We Distribute, Yet Things Multiply', [
      'Multiplying expressions | Teach me to multiply algebraic expressions | use the distributive property to expand products',
      'Algebraic identities | Teach me the basic algebraic identities | expand squares of a sum and a difference; use (a+b)(a-b) = a squared minus b squared',
    ]],
    ['maths', 'Proportional Reasoning-1', [
      'Ratio and proportion | Teach me ratio and proportion | simplify ratios; find a missing term in a proportion',
      'Sharing in a ratio | Teach me to divide a quantity in a given ratio | split an amount into parts; solve unit conversion problems',
    ]],
    ['maths', 'Fractions in Disguise', [
      'Percentages | Teach me percentages | convert between fractions, decimals and percentages; find percentage increase and decrease',
      'Profit, discount and interest | Teach me profit, discount and interest | calculate profit, loss and discount; compare simple and compound interest',
    ]],
    ['maths', 'The Baudhayana-Pythagoras Theorem', [
      'The theorem of right triangles | Teach me the Baudhayana-Pythagoras theorem | know the square on the hypotenuse equals the sum of the squares on the other two sides; find a missing side',
      'Square root of 2 and triples | Teach me about the square root of 2 and Pythagorean triples | know the square root of 2 is not a fraction; recognise triples such as 3, 4, 5',
    ]],
    ['maths', 'Proportional Reasoning-2', [
      'Inverse proportion | Teach me direct and inverse proportion | tell them apart; solve inverse proportion problems',
      'Ratios with many terms | Teach me ratios with three or more quantities | divide a whole in such a ratio; draw a pie chart',
    ]],
    ['maths', 'Exploring Some Geometric Themes', [
      'Fractals | Teach me about fractals | describe self-similar patterns such as the Sierpinski carpet',
      'Visualising solids | Teach me to picture solids from different views | draw nets and front, top and side views',
    ]],
    ['maths', 'Tales by Dots and Lines', [
      'Averages and spread | Teach me what the mean and median tell us | see the mean as a balance point; see how a changed value affects each',
      'Line graphs | Teach me line graphs | draw and read a line graph; describe a trend',
    ]],
    ['maths', 'Algebra Play', [
      'Number tricks with algebra | Teach me how algebra explains number tricks | write a trick as an expression; explain why it always works',
    ]],
    ['maths', 'Area', [
      'Area of triangles and parallelograms | Teach me the area of triangles and parallelograms | use base times height and half of base times height',
      'Area of trapeziums and other shapes | Teach me the area of trapeziums and rhombuses | split a polygon into simpler shapes; use the diagonals of a rhombus',
    ]],

    // Science: Curiosity
    ['science', 'Exploring the Investigative World of Science', [
      'Designing an experiment | Teach me how to plan a fair experiment | change one variable at a time; record and interpret results',
    ]],
    ['science', 'The Invisible Living World: Beyond Our Naked Eye', [
      'Cells | Teach me about cells | know the cell membrane, cytoplasm and nucleus; compare plant and animal cells',
      'Microorganisms | Teach me about microorganisms | name bacteria, fungi, protozoa and algae; give helpful and harmful examples',
    ]],
    ['science', 'Health: The Ultimate Treasure', [
      'Diseases and prevention | Teach me about health and diseases | tell communicable from non-communicable diseases; explain hygiene, vaccines and correct use of antibiotics',
    ]],
    ['science', 'Electricity: Magnetic and Heating Effects', [
      'Electromagnets | Teach me the magnetic effect of electric current | know a current makes a magnetic field; make an electromagnet stronger',
      'Heating effect and cells | Teach me the heating effect of current and how cells work | give uses of heating; know a cell changes chemical energy into electrical energy',
    ]],
    ['science', 'Exploring Forces', [
      'Forces and their effects | Teach me what a force can do | know force is measured in newtons and can change motion or shape',
      'Contact and non-contact forces | Teach me the types of forces | give examples of friction, magnetic, electrostatic and gravitational forces; tell mass from weight',
    ]],
    ['science', 'Pressure, Winds, Storms and Cyclones', [
      'Pressure | Teach me about pressure | know pressure is force divided by area; know liquids and air exert pressure',
      'Winds and cyclones | Teach me why winds and storms happen | know air moves from high to low pressure; follow safety rules in thunderstorms and cyclones',
    ]],
    ['science', 'Particulate Nature of Matter', [
      'Particles in solids, liquids and gases | Teach me how matter is made of particles | compare particle spacing, motion and attraction in the three states',
    ]],
    ['science', 'Nature of Matter: Elements, Compounds and Mixtures', [
      'Elements and compounds | Teach me elements and compounds | tell them apart; give symbols and examples; know a compound has a fixed composition',
      'Mixtures | Teach me about mixtures | tell uniform from non-uniform mixtures; compare a mixture with a compound',
    ]],
    ['science', 'The Amazing World of Solutes, Solvents and Solutions', [
      'Solutions and solubility | Teach me solutions and solubility | name solute and solvent; explain saturated solutions and the effect of temperature',
      'Density | Teach me about density | know density is mass divided by volume; explain why things float or sink',
    ]],
    ['science', 'Light: Mirrors and Lenses', [
      'Curved mirrors | Teach me concave and convex mirrors | compare their images and uses; know the angle of incidence equals the angle of reflection',
      'Lenses | Teach me convex and concave lenses | know a convex lens converges light and a concave lens diverges it; give uses',
    ]],
    ['science', 'Keeping Time with the Skies', [
      'Phases of the Moon | Teach me the phases of the Moon | explain that we see different parts of the sunlit half as the Moon orbits the Earth',
      'Calendars and satellites | Teach me how calendars follow the sky | compare lunar, solar and luni-solar calendars; give uses of artificial satellites',
    ]],
    ['science', 'How Nature Works in Harmony', [
      'Ecosystems and food webs | Teach me how ecosystems work | name producers, consumers and decomposers; draw food chains; explain how living and non-living parts interact',
    ]],
    ['science', 'Our Home: Earth, a Unique Life Sustaining Planet', [
      'Why Earth supports life | Teach me why Earth can support life | explain the roles of distance from the Sun, water, atmosphere and magnetic field',
      'Caring for the Earth | Teach me how human actions affect the Earth | explain the greenhouse effect and climate change; suggest actions to help',
    ]],

    // Social science: Exploring Society, Parts I and II
    ['social', 'Natural Resources and Their Use', [
      'Using resources wisely | Teach me about natural resources and their use | tell renewable from non-renewable; explain sustainable use and fair sharing',
    ]],
    ['social', "Reshaping India's Political Map", [
      'Delhi Sultanate and Vijayanagara | Teach me about the Delhi Sultanate and the Vijayanagara empire | describe how the political map changed from the 13th century',
      'The Mughals | Teach me about the Mughal empire | know Babur founded it in 1526; describe Akbar and Aurangzeb and resistance to Mughal rule',
    ]],
    ['social', 'The Rise of the Marathas', [
      'Shivaji and the Marathas | Teach me about the rise of the Marathas | describe Shivaji, forts, navy and administration; follow later Maratha expansion',
    ]],
    ['social', 'The Colonial Era in India', [
      'Colonial rule | Teach me how European powers came to rule India | explain the East India Company and the Battle of Plassey of 1757',
      'Effects of colonial rule | Teach me how British rule affected India | describe drain of wealth, famines, changes to industry and the revolt of 1857',
    ]],
    ['social', "Universal Franchise and India's Electoral System", [
      'Elections in India | Teach me how elections work in India | know citizens aged 18 and above can vote; say what the Election Commission does',
    ]],
    ['social', 'The Parliamentary System: Legislature and Executive', [
      'Parliament and government | Teach me how Parliament and the executive work | name the Lok Sabha and Rajya Sabha; describe how a bill becomes law; say the government answers to the Lok Sabha',
    ]],
    ['social', 'Factors of Production', [
      'Factors of production | Teach me the factors of production | explain land, labour, capital and entrepreneurship; give the role of technology',
    ]],
    ['social', 'World Geography: Some Glimpses', [
      'Regions of the world | Teach me about landforms and climates around the world | locate major mountains, rivers and deserts; link geography to how people live',
    ]],
    ['social', "India's Long Road to Independence", [
      'The national movement | Teach me about the freedom struggle | describe the Swadeshi, Non-Cooperation, Civil Disobedience and Quit India movements',
      'Independence and Partition | Teach me about independence and Partition | know India became independent on 15 August 1947; describe the human cost of Partition',
    ]],
    ['social', 'A Journey Through Indian Architecture', [
      'Styles of architecture | Teach me about Indian architecture | recognise examples of stupas, rock-cut caves, temples, mosques and forts',
    ]],
    ['social', 'The Role of the Judiciary in Our Society', [
      'Courts and justice | Teach me what courts do | name the Supreme Court, High Courts and district courts; tell civil from criminal cases; know what public interest litigation is',
    ]],
    ['social', 'Citizenship: Rights and Duties', [
      'Being a citizen | Teach me about rights and duties of citizens | give Fundamental Rights and Fundamental Duties; show how they go together',
    ]],
    ['social', 'Dynamics of Population', [
      'Population changes | Teach me how population changes | explain birth rate, death rate and migration; define population density',
    ]],
    ['social', "India's Urban Landscape", [
      'Towns and cities | Teach me how Indian cities grow | give reasons for urbanisation; describe city problems and solutions',
    ]],
    ['social', 'Cultural Currents: 13th to 17th Centuries', [
      'Bhakti, Sufi and the arts | Teach me about culture from the 13th to 17th centuries | describe Bhakti saints, Sufis and Guru Nanak; give examples of music, painting and literature',
    ]],

    // English: Poorvi
    ['english', 'The Wit that Won Hearts', [
      'Winning with wit | Teach me the story The Wit that Won Hearts, about Tenali Rama, from my Class 8 English book, Poorvi | explain how Tenali Rama\'s clever thinking solves a problem; describe the characters',
    ]],
    ['english', 'A Concrete Example', [
      'A garden of stone | Teach me the poem A Concrete Example from my Class 8 English book, Poorvi | explain the humour and the two senses of the title; find rhymes',
    ]],
    ['english', 'Wisdom Paves the Way', [
      'Clever observation | Teach me the story Wisdom Paves the Way from my Class 8 English book, Poorvi | show how careful observation leads to correct conclusions; practise making inferences',
    ]],
    ['english', 'A Tale of Valour: Major Somnath Sharma', [
      'The Battle of Badgam | Teach me the lesson about Major Somnath Sharma and the Battle of Badgam from my Class 8 English book, Poorvi | know he was the first recipient of the Param Vir Chakra; describe his courage in 1947',
    ]],
    ['english', "Somebody's Mother", [
      "An act of kindness | Teach me the poem Somebody's Mother from my Class 8 English book, Poorvi | retell how a boy helps an old woman; say what the title means",
    ]],
    ['english', 'Verghese Kurien: I Too Had A Dream', [
      'The milk revolution | Teach me the lesson Verghese Kurien: I Too Had A Dream from my Class 8 English book, Poorvi | know he led Operation Flood; explain how dairy cooperatives helped farmers',
    ]],
    ['english', 'The Case of the Fifth Word', [
      'A detective puzzle | Teach me the detective story The Case of the Fifth Word from my Class 8 English book, Poorvi | follow the clues; explain how the young detective cracks a code',
    ]],
    ['english', 'The Magic Brush of Dreams', [
      'A magical brush | Teach me the narrative poem The Magic Brush of Dreams from my Class 8 English book, Poorvi | retell how a girl, Gopi, uses a magic brush to help the poor; discuss greed and kindness',
    ]],
    ['english', 'Spectacular Wonders', [
      'Writing about wonders | Teach me the lesson Spectacular Wonders from my Class 8 English book, Poorvi | read about remarkable places; use vivid describing words',
    ]],
    ['english', 'The Cherry Tree', [
      'Growing a tree | Teach me Ruskin Bond\'s story The Cherry Tree from my Class 8 English book, Poorvi | retell how a boy, Rakesh, plants a cherry seed and watches the tree grow; talk about patience and care',
    ]],
    ['english', 'Harvest Hymn', [
      'A song of harvest | Teach me the poem Harvest Hymn by Sarojini Naidu from my Class 8 English book, Poorvi | explain the thanksgiving for harvest; notice how nature is addressed like a person',
    ]],
    ['english', 'Waiting for the Rain', [
      'Longing for rain | Teach me the story Waiting for the Rain from my Class 8 English book, Poorvi | say why rain matters to people and nature; describe feelings of waiting and hope',
    ]],
    ['english', 'Feathered Friend', [
      'A canary in space | Teach me Arthur C. Clarke\'s story Feathered Friend from my Class 8 English book, Poorvi | retell how a pet canary warns of bad air on a space station; spot science fiction features',
    ]],
    ['english', 'Magnifying Glass', [
      'Looking closely | Teach me Walter de la Mare\'s poem Magnifying Glass from my Class 8 English book, Poorvi | say what small details the glass reveals; find descriptive words',
    ]],
    ['english', 'Bibha Chowdhuri: A Woman of Science', [
      'A pioneer in physics | Teach me the lesson about the scientist Bibha Chowdhuri from my Class 8 English book, Poorvi | know she was an Indian physicist who studied cosmic rays; talk about barriers women in science faced',
    ]],
  ],
};
