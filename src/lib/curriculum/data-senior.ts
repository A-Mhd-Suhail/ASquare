import type { ChapterSpec } from './data';

/** Classes 9 to 12. */
export const SENIOR_DATA: Record<'c9' | 'c10' | 'c11' | 'c12', ChapterSpec[]> = {
  c9: [
    ['maths', 'Orienting Yourself: The Use of Coordinates', [
      'Points on the coordinate plane | Teach me how coordinates fix the position of a point | name the axes, origin and quadrants; plot points given as ordered pairs',
      'Distance and midpoint | Teach me how to find the distance and midpoint between two points | use the distance formula; use the midpoint formula',
    ]],
    ['maths', 'Introduction to Linear Polynomials', [
      'Polynomials and linear patterns | Teach me what a polynomial is and how linear polynomials describe patterns | identify terms, coefficients and degree; model steady growth or decay with a linear polynomial',
      'Graph of y = ax + b | Teach me slope and y-intercept of a straight line graph | draw the graph of a linear relationship; read a as the slope and b as the y-intercept',
    ]],
    ['maths', 'The World of Numbers', [
      'Rational and irrational numbers | Teach me the difference between rational and irrational numbers | classify real numbers; recognise that a rational number has a terminating or repeating decimal',
      'Irrationals on the number line | Teach me to show irrational numbers on the number line and why √2 is irrational | locate √2 by construction; follow the proof by contradiction',
    ]],
    ['maths', 'Exploring Algebraic Identities', [
      'Identities with pictures | Teach me algebraic identities using area models | picture (a + b)² and a² − b²; expand expressions using identities',
      'Factorising with identities | Teach me how to factorise using identities | factorise quadratic expressions; simplify rational expressions',
    ]],
    ['maths', 'I’m Up and Down, and Round and Round', [
      'Chords and the centre | Teach me about chords of a circle | use the fact that the perpendicular from the centre bisects a chord; relate equal chords to equal distances from the centre',
      'Angles in a circle | Teach me the angles made by an arc | show that the angle at the centre is twice the angle on the remaining part of the circle; use properties of cyclic quadrilaterals',
    ]],
    ['maths', 'Measuring Space: Perimeter and Area', [
      'Circles, arcs and sectors | Teach me circumference, arc length and area of a sector | understand π as circumference divided by diameter; find arc length and sector area',
      'Heron’s formula | Teach me how to find the area of a triangle from its three sides | apply Heron’s formula; connect it to Brahmagupta’s formula for cyclic quadrilaterals',
    ]],
    ['maths', 'The Mathematics of Maybe: Introduction to Probability', [
      'Chance and experimental probability | Teach me probability using coin tosses and dice | place events on a scale from 0 to 1; estimate probability from repeated trials',
      'Sample space and tree diagrams | Teach me theoretical probability with tree diagrams | list the sample space; compute probability of equally likely outcomes',
    ]],
    ['maths', 'Predicting What Comes Next: Exploring Sequences and Progressions', [
      'Arithmetic progressions | Teach me arithmetic progressions | find the nth term of an AP; add the first n natural numbers',
      'Geometric progressions | Teach me geometric progressions with patterns and fractals | find the common ratio; write the nth term of a GP',
    ]],
    ['maths', 'Propositions and their Converses', [
      'Statements, converses and proof | Teach me propositions, converses and counterexamples in geometry | state the converse of a statement; show that a converse need not be true; prove that vertically opposite angles are equal',
      'Congruence of triangles | Teach me when two triangles are congruent | use SAS, ASA, AAS, SSS and RHS; explain why SSA does not work in general',
    ]],
    ['maths', 'How Quantities Combine: Understanding Data', [
      'Weighted average | Teach me weighted averages and how they differ from simple averages | compute a weighted mean; compare it with mean, median and mode',
      'Stacked bar graphs | Teach me to read stacked and 100% stacked bar graphs | compare parts and totals; draw conclusions from data',
    ]],
    ['maths', 'The World of Algorithms', [
      'Writing an algorithm | Teach me what an algorithm is using everyday maths steps | write clear ordered steps; check that the steps give the right answer',
      'Euclid’s algorithm | Teach me Euclid’s algorithm for the HCF | find the HCF by repeated division; explain why the steps must end',
    ]],
    ['maths', 'Quadrilaterals', [
      'Parallelograms | Teach me the properties of parallelograms with proofs | prove that opposite sides and angles are equal; show that the diagonals bisect each other',
      'Midpoint theorem | Teach me the midpoint theorem | state that the segment joining two midpoints is parallel to the third side and half as long; apply it to quadrilaterals',
    ]],
    ['maths', 'Two Variables, One Line', [
      'Linear equations in two variables | Teach me linear equations in two variables and their graphs | find solutions of an equation; draw its line',
      'Pairs of linear equations | Teach me to solve two linear equations together | solve by graph, substitution and elimination; tell whether there is one, no or infinitely many solutions',
    ]],
    ['maths', 'Math of Space: Surface Area and Volume', [
      'Cylinders, cones and pyramids | Teach me surface area and volume of solids | find surface area and volume of cylinders, cones and pyramids; compare a cone with a cylinder of the same base and height',
      'Spheres and hemispheres | Teach me surface area and volume of a sphere | use 4πr² and (4/3)πr³; solve problems on hemispheres',
    ]],
    ['science', 'Exploration: Entering the World of Secondary Science', [
      'Doing science | Teach me how scientists ask questions and test ideas | frame a testable hypothesis; identify variables in an experiment; use standard units',
    ]],
    ['science', 'Cell: The Building Block of Life', [
      'Cell organelles | Teach me the parts of a cell and what they do | compare plant and animal cells and prokaryotic and eukaryotic cells; give the job of the main organelles',
      'Osmosis and cell division | Teach me how things move across the cell membrane and how cells divide | distinguish diffusion from osmosis; compare mitosis and meiosis',
    ]],
    ['science', 'Tissues in Action', [
      'Plant tissues | Teach me the types of plant tissues | distinguish meristematic and permanent tissues; explain the work of xylem and phloem',
      'Animal tissues | Teach me the types of animal tissues | describe epithelial, connective, muscular and nervous tissue; link tissues to movement and posture',
    ]],
    ['science', 'Describing Motion Around Us', [
      'Speed, velocity and acceleration | Teach me how to describe motion | tell distance from displacement; calculate average speed, velocity and acceleration',
      'Motion graphs and equations | Teach me motion graphs and the equations of motion | read position-time and velocity-time graphs; use the equations for uniform acceleration',
    ]],
    ['science', 'Exploring Mixtures and their Separation', [
      'Solutions, colloids and suspensions | Teach me the kinds of mixtures and concentration of solutions | classify mixtures; calculate mass by mass, mass by volume and volume by volume percentage',
      'Separating mixtures | Teach me ways to separate mixtures | choose among crystallisation, distillation, chromatography, sublimation and centrifugation; explain the property each method uses',
    ]],
    ['science', 'How Forces Affect Motion', [
      'Newton’s laws of motion | Teach me Newton’s three laws with daily life examples | explain inertia; use force equals mass times acceleration; identify action and reaction pairs',
      'Gravitation, mass and weight | Teach me gravity and the difference between mass and weight | explain that the Earth pulls objects towards it; tell mass from weight; calculate weight as mass times g',
    ]],
    ['science', 'Work, Energy, and Simple Machines', [
      'Work and energy | Teach me work, kinetic energy and potential energy | calculate work done; apply conservation of energy; define power',
      'Simple machines | Teach me levers, pulleys and inclined planes | explain mechanical advantage; identify the fulcrum, load and effort',
    ]],
    ['science', 'Journey Inside the Atom', [
      'Models of the atom | Teach me how our idea of the atom developed | compare the models of Thomson, Rutherford and Bohr; describe protons, neutrons and electrons',
      'Atomic number and isotopes | Teach me atomic number, mass number and electron arrangement | write the electron arrangement of light elements; tell isotopes from isobars',
    ]],
    ['science', 'Atomic Foundations of Matter', [
      'Laws of chemical combination | Teach me the laws of chemical combination | apply conservation of mass; apply the law of constant proportions',
      'Molecules, ions and formulae | Teach me how to write chemical formulae | use valency to write formulae; calculate molecular mass',
    ]],
    ['science', 'Sound Waves: Characteristics and Applications', [
      'How sound travels | Teach me how sound is produced and travels | explain that sound is a longitudinal wave needing a medium; relate wavelength, frequency, amplitude and speed',
      'Echo and uses of sound | Teach me echoes and ultrasound | explain reflection of sound; give uses of ultrasound and sonar',
    ]],
    ['science', 'Reproduction: How Life Continues', [
      'Asexual reproduction and flowers | Teach me how plants and simple organisms reproduce | give types of asexual reproduction; explain pollination, fertilisation and seed formation',
      'Human reproduction and health | Teach me human reproduction and reproductive health | name the main reproductive organs and their functions; explain the menstrual cycle and hygiene',
    ]],
    ['science', 'Patterns in Life: Diversity and Classification', [
      'Five kingdoms | Teach me why and how living things are classified | place organisms in the five kingdoms; explain why viruses are called acellular',
      'Naming organisms | Teach me binomial nomenclature and the major groups of plants and animals | write scientific names correctly; compare the major groups',
    ]],
    ['science', 'Earth as a System: Energy, Matter, and Life', [
      'Earth’s spheres | Teach me how land, water, air, ice and life interact on Earth | describe the geosphere, hydrosphere, atmosphere, cryosphere and biosphere; trace how energy and matter move between them',
    ]],
    ['social', 'Understanding Social Science', [
      'What social science studies | Teach me what social science is and why we study it | say what geography, history, political science and economics study; connect the four',
    ]],
    ['social', 'Shaping of the Earth’s Surface', [
      'Plate tectonics | Teach me the interior of the Earth and plate tectonics | name the crust, mantle and core; explain how moving plates cause earthquakes and mountains',
      'Weathering, erosion and landforms | Teach me how rivers, wind, waves and glaciers shape land | tell weathering from erosion; link agents to landforms; discuss landslides and their safety',
    ]],
    ['social', 'Atmosphere and Climate', [
      'Layers of the atmosphere | Teach me the atmosphere and the elements of weather and climate | name the layers; tell weather from climate',
      'Monsoon and climate change | Teach me the Indian monsoon and climate change | explain the seasons of India; give causes and effects of climate change',
    ]],
    ['social', 'Early Humans and Beginning of Civilisation', [
      'Stone ages | Teach me how early humans lived | order the Palaeolithic, Mesolithic and Neolithic periods; explain the beginning of farming',
      'Early civilisations | Teach me the Harappan and other early civilisations | compare Harappa with Mesopotamia, Egypt and China',
    ]],
    ['social', 'State and Society up to 1000 CE', [
      'Vedic society | Teach me the Vedic age | describe its texts, political institutions and social order',
      'Early empires and learning | Teach me how early Indian empires were run and where people studied | describe early administration; name centres of learning; explain the role of guilds and trade',
    ]],
    ['social', 'Democracy', [
      'Features of democracy | Teach me what democracy means and its roots in India | list the features of democracy; compare parliamentary and presidential systems',
    ]],
    ['social', 'Elections', [
      'How India votes | Teach me how elections are conducted in India | explain the role of the Election Commission; define constituency, electoral roll and delimitation',
      'Parties and coalitions | Teach me the party system and coalition governments | explain what parties do; describe the purpose of the anti-defection law',
    ]],
    ['social', 'Building Blocks in Economics: The Problem of Choice', [
      'Scarcity and choice | Teach me scarcity and opportunity cost | explain why choices are needed; state the three central problems of an economy; compare market, planned and mixed economies',
    ]],
    ['social', 'The Price Puzzle: What Drives the Market', [
      'Demand and supply | Teach me how demand and supply set a price | state the laws of demand and supply; find equilibrium; explain surplus, shortage and price ceilings',
    ]],
    ['social', 'Oceans and Life', [
      'Waves, tides and currents | Teach me how ocean water moves | tell waves, tides and currents apart; link currents to climate',
      'Ocean resources and warnings | Teach me ocean resources and tsunami and cyclone warnings | discuss sustainable use of the sea; explain how early warning saves lives',
    ]],
    ['social', 'Life on Earth', [
      'Biomes and conservation | Teach me the biomes of the world and how we protect them | describe major biomes; explain biosphere reserves and forest livelihoods',
    ]],
    ['social', 'Resistance and Resilience (1000–1700 CE)', [
      'Defending kingdoms | Teach me how Indian kingdoms and communities resisted invasions from 1000 to 1700 | give examples of resistance and alliances; explain the role of forts',
      'Culture and Bhakti | Teach me the Bhakti tradition, art and languages of this period | describe Bhakti ideas; give examples of architecture and literature',
    ]],
    ['social', 'Governance and Public Policy', [
      'Making public policy | Teach me how public policy is made and carried out | tell governance from government; list principles of good governance and the citizen’s role',
    ]],
    ['social', 'Managing Your Personal Finances', [
      'Budgeting and saving | Teach me how to make a budget and save wisely | prepare a simple budget; compare simple and compound interest; explain inflation',
      'Risk, investment and tax | Teach me savings options, insurance and income tax | relate risk to return; explain why insurance and taxes exist',
    ]],
    ['social', 'From Ideas to Startups', [
      'Becoming an entrepreneur | Teach me how an idea becomes a business | define entrepreneurship; outline a business plan; work out profit and loss',
    ]],
    ['english', 'How I Taught My Grandmother to Read / Bharat Our Land', [
      'How I Taught My Grandmother to Read | Teach me the story How I Taught My Grandmother to Read by Sudha Murty from my Class 9 English book, Kaveri | retell how a granddaughter teaches her grandmother to read; explain why the learning mattered to the grandmother',
      'Bharat Our Land | Teach me the poem Bharat Our Land by Subramania Bharati from my Class 9 English book, Kaveri | explain how the poem praises India; find images and repeated ideas',
    ]],
    ['english', 'The Pot Maker / Gifts of Grace', [
      'The Pot Maker | Teach me the story The Pot Maker by Temsula Ao from my Class 9 English book, Kaveri | describe Sentila’s wish to learn pottery and her mother’s reluctance; discuss passing on a craft',
      'Gifts of Grace | Teach me the poem Gifts of Grace: Honouring Our Vocations from my Class 9 English book, Kaveri | explain what the poem says about different kinds of work; support ideas with lines',
    ]],
    ['english', 'Winds of Change / Canvas of Soil', [
      'Winds of Change | Teach me the essay Winds of Change about the Indian hand fan from my Class 9 English book, Kaveri | describe the craft and regional styles of the pankha; identify features of an informative essay',
      'Canvas of Soil | Teach me the poem Canvas of Soil from my Class 9 English book, Kaveri | find the main idea; explain its imagery using lines from the poem',
    ]],
    ['english', 'Vitamin-M / I Cannot Remember My Mother', [
      'Vitamin-M | Teach me the story Vitamin-M by Asha Nehemiah from my Class 9 English book, Kaveri | discuss the bond between a boy and his grandfather; explain the themes of dignity and independence of elders',
      'I Cannot Remember My Mother | Teach me the poem I Cannot Remember My Mother by Rabindranath Tagore from my Class 9 English book, Kaveri | explain the memories the child has; describe the feeling of the poem',
    ]],
    ['english', 'The World of Limitless Possibilities / Nine Gold Medals', [
      'The World of Limitless Possibilities | Teach me The World of Limitless Possibilities, the interview with para-athlete Deepa Malik, from my Class 9 English book, Kaveri | say how sport can change attitudes to disability; support an answer with details from the text',
      'Nine Gold Medals | Teach me the poem Nine Gold Medals by David Roth from my Class 9 English book, Kaveri | retell how the runners stop to help one who falls and finish together; explain the message about sportsmanship',
    ]],
    ['english', 'Twin Melodies / A Friend Found in Music', [
      'Twin Melodies | Teach me the play Twin Melodies by Mitra Phukan from my Class 9 English book, Kaveri | describe how a young violinist’s wish to play fusion music meets her father’s classical views; support an answer with details from the text',
      'A Friend Found in Music | Teach me the poem A Friend Found in Music from my Class 9 English book, Kaveri | explain the theme; identify poetic devices',
    ]],
    ['english', 'Carrier of Words / Words', [
      'Carrier of Words | Teach me the lesson Carrier of Words, about a village postman, from my Class 9 English book, Kaveri | describe the postman’s work and why it matters to people; support an answer with details from the text',
      'Words | Teach me the poem Words by Charles Swain from my Class 9 English book, Kaveri | explain the power of words to hurt or heal; identify rhyme and imagery',
    ]],
    ['english', 'Follow That Dream / Believe in Yourself', [
      'Follow That Dream | Teach me Follow That Dream, a mother’s letter to her daughter, from my Class 9 English book, Kaveri | state the mother’s main advice; discuss how to work towards a goal',
      'Believe in Yourself | Teach me the poem Believe in Yourself from my Class 9 English book, Kaveri | explain its message about self-confidence; connect it to your own life',
    ]],
    ['english', 'Grammar', [
      'Tenses, modals and concord | Teach me sequence of tenses, modals and subject-verb agreement | keep tenses consistent; choose the right modal; make verbs agree with subjects',
      'Reported speech and determiners | Teach me reported speech and determiners | change statements, questions and commands to reported speech; use determiners correctly',
    ]],
    ['english', 'Reading and Writing', [
      'Letters and emails | Teach me how to write a letter to the editor and a formal email | use the correct format; present a view with reasons',
      'Descriptions, articles and essays | Teach me to write a factual description, article and essay | plan paragraphs; keep the tone suited to the task',
    ]],
  ],
  c10: [
    ['maths', 'Real Numbers', [
      'Fundamental theorem of arithmetic | Teach me prime factorisation, HCF and LCM | state that every composite number has a unique prime factorisation, apart from the order of the factors; use it to find HCF and LCM',
      'Proving irrationality | Teach me to prove that √2 is irrational | follow a proof by contradiction; extend it to √3 and √5',
    ]],
    ['maths', 'Polynomials', [
      'Zeros of a polynomial | Teach me zeros of polynomials and their graphs | find zeros from a graph; relate the zeros of a quadratic to its coefficients',
    ]],
    ['maths', 'Pair of Linear Equations in Two Variables', [
      'Graphs and consistency | Teach me when a pair of linear equations has solutions | read intersecting, parallel and coincident lines; test consistency using coefficient ratios',
      'Substitution and elimination | Teach me to solve a pair of linear equations by algebra | solve by substitution and elimination; form equations from word problems',
    ]],
    ['maths', 'Quadratic Equations', [
      'Solving quadratics | Teach me how to solve quadratic equations | solve by factorisation; use the quadratic formula',
      'Discriminant | Teach me what the discriminant tells about roots | decide from b² − 4ac whether roots are real and distinct, equal or not real',
    ]],
    ['maths', 'Arithmetic Progressions', [
      'nth term of an AP | Teach me arithmetic progressions | find the common difference; use a + (n − 1)d',
      'Sum of an AP | Teach me the sum of the first n terms of an AP | derive the sum formula; apply it to daily life problems',
    ]],
    ['maths', 'Triangles', [
      'Basic proportionality theorem | Teach me the basic proportionality theorem with proof | prove that a line parallel to one side divides the other two sides in the same ratio; apply its converse',
      'Similar triangles | Teach me the tests for similarity of triangles | use AA, SSS and SAS similarity; find unknown lengths',
    ]],
    ['maths', 'Coordinate Geometry', [
      'Distance and section formula | Teach me the distance formula and section formula | find the distance between points; find the point dividing a segment internally in a given ratio',
    ]],
    ['maths', 'Introduction to Trigonometry', [
      'Trigonometric ratios | Teach me sine, cosine and tan in a right triangle | define the six ratios; recall values for 0, 30, 45, 60 and 90 degrees where defined',
      'Trigonometric identities | Teach me trigonometric identities | prove sin²A + cos²A = 1; use it to prove simple identities',
    ]],
    ['maths', 'Some Applications of Trigonometry', [
      'Heights and distances | Teach me to find heights and distances using trigonometry | identify angles of elevation and depression; solve right triangle problems',
    ]],
    ['maths', 'Circles', [
      'Tangents to a circle | Teach me the tangent theorems of a circle | prove a tangent is perpendicular to the radius at contact; prove the two tangents from an external point are equal',
    ]],
    ['maths', 'Areas Related to Circles', [
      'Sectors and segments | Teach me area of sectors and segments of a circle | find arc length and sector area; find the area of a segment',
    ]],
    ['maths', 'Surface Areas and Volumes', [
      'Combined solids | Teach me surface area and volume of combined solids | break a shape into simpler solids such as cuboids, cylinders, cones and hemispheres; decide which surfaces are exposed',
    ]],
    ['maths', 'Statistics', [
      'Mean, median and mode of grouped data | Teach me mean, median and mode for grouped data | find the class mark; use the formulas for median and mode',
    ]],
    ['maths', 'Probability', [
      'Theoretical probability | Teach me theoretical probability | count favourable outcomes among equally likely outcomes; use P(not E) = 1 − P(E)',
    ]],
    ['science', 'Chemical Reactions and Equations', [
      'Balancing equations | Teach me to write and balance chemical equations | balance by counting atoms; show physical states',
      'Types of reactions | Teach me the types of chemical reactions | identify combination, decomposition, displacement and double displacement; explain oxidation and reduction',
    ]],
    ['science', 'Acids, Bases and Salts', [
      'Acids, bases and pH | Teach me acids, bases, indicators and the pH scale | link acids to H+ ions and bases in water to OH− ions; interpret pH values',
      'Useful salts | Teach me baking soda, washing soda, bleaching powder and plaster of Paris | give how each is made and used; explain water of crystallisation',
    ]],
    ['science', 'Metals and Non-metals', [
      'Reactivity and ionic compounds | Teach me the reactivity series and ionic bonding | compare properties of metals and non-metals; show electron transfer in ionic compounds',
      'Extraction and corrosion | Teach me how metals are extracted and protected from corrosion | choose extraction by reactivity; describe ways to prevent rusting',
    ]],
    ['science', 'Carbon and its Compounds', [
      'Covalent bonds and hydrocarbons | Teach me why carbon forms so many compounds | explain catenation and tetravalency; name simple alkanes, alkenes and alkynes and homologous series',
      'Ethanol, ethanoic acid and soap | Teach me reactions of carbon compounds, ethanol, ethanoic acid and soaps | describe combustion, oxidation, addition and substitution; explain how soap cleans',
    ]],
    ['science', 'Life Processes', [
      'Nutrition and respiration | Teach me how living things get food and release energy | explain photosynthesis and human digestion; compare aerobic and anaerobic respiration',
      'Transport and excretion | Teach me circulation in humans, transport in plants and excretion | trace blood through the heart; explain how the nephron filters blood',
    ]],
    ['science', 'Control and Coordination', [
      'Nerves and reflexes | Teach me the nervous system and reflex actions | trace a reflex arc; name the main parts of the brain and their jobs',
      'Hormones in plants and animals | Teach me hormones and plant movements | give the roles of main plant and animal hormones; explain tropisms and feedback control',
    ]],
    ['science', 'How do Organisms Reproduce?', [
      'Asexual and sexual reproduction | Teach me the ways organisms reproduce | give examples of fission, budding and vegetative propagation; describe the parts of a flower and fertilisation',
      'Reproductive health | Teach me human reproduction and reproductive health | name the reproductive organs; describe methods of contraception and prevention of infections',
    ]],
    ['science', 'Heredity', [
      'Mendel’s experiments | Teach me how traits are inherited | explain dominant and recessive traits; work a monohybrid and dihybrid cross; explain how sex is determined in humans',
    ]],
    ['science', 'Light: Reflection and Refraction', [
      'Spherical mirrors | Teach me images formed by concave and convex mirrors | draw ray diagrams; use the mirror formula and magnification',
      'Refraction and lenses | Teach me refraction and lenses | state the laws of refraction and refractive index; use the lens formula and power of a lens',
    ]],
    ['science', 'The Human Eye and the Colourful World', [
      'Eye and its defects | Teach me how the eye works and common defects of vision | explain accommodation; correct myopia and hypermetropia with the right lens',
      'Prisms and scattering | Teach me dispersion and scattering of light | explain the spectrum and rainbow; explain why the sky looks blue',
    ]],
    ['science', 'Electricity', [
      'Ohm’s law and resistors | Teach me current, potential difference, resistance and circuits | apply Ohm’s law; combine resistors in series and parallel',
      'Heating effect and power | Teach me electric power and the heating effect of current | use H = I²Rt and P = VI; calculate energy in kilowatt hours',
    ]],
    ['science', 'Magnetic Effects of Electric Current', [
      'Magnetic fields and currents | Teach me the magnetic field around current carrying wires and coils | draw field lines; use the right hand thumb rule; use Fleming’s left hand rule',
      'Household circuits | Teach me domestic electric circuits and safety | identify live, neutral and earth wires; explain fuses, short circuit and overloading',
    ]],
    ['science', 'Our Environment', [
      'Ecosystems and waste | Teach me food chains, the ozone layer and waste management | explain trophic levels and the 10 per cent law; tell biodegradable from non-biodegradable waste',
    ]],
    ['science', 'Periodic Classification of Elements', [
      'The periodic table | Teach me how elements were classified into the periodic table | compare Döbereiner, Newlands, Mendeleev and the modern table; describe trends across periods and groups',
    ]],
    ['social', 'The Rise of Nationalism in Europe', [
      'Nation states in Europe | Teach me how nationalism rose in Europe after the French Revolution | explain the idea of the nation; trace the unification of Germany and Italy',
    ]],
    ['social', 'Nationalism in India', [
      'Non-Cooperation and Civil Disobedience | Teach me Gandhi’s mass movements | explain the Rowlatt Act, Jallianwala Bagh, Non-Cooperation, the Salt March and Civil Disobedience; describe how different groups took part',
    ]],
    ['social', 'The Making of a Global World', [
      'Trade and globalisation in history | Teach me how the world became connected over time | describe silk routes, indentured labour and the Great Depression; explain the Bretton Woods institutions',
    ]],
    ['social', 'The Age of Industrialisation', [
      'Factories and handloom workers | Teach me industrialisation in Britain and India | describe proto-industrialisation; explain effects of machine goods on Indian weavers',
    ]],
    ['social', 'Print Culture and the Modern World', [
      'The printing revolution | Teach me how printing changed the world | trace print from East Asia to Europe and India; explain its effect on ideas and reform',
    ]],
    ['social', 'Resources and Development', [
      'Land and soil | Teach me resource planning, land use and soils of India | classify resources; identify major soil types; suggest soil conservation',
    ]],
    ['social', 'Forest and Wildlife Resources', [
      'Saving forests and wildlife | Teach me why and how India protects forests and wildlife | explain conservation projects; describe community conservation',
    ]],
    ['social', 'Water Resources', [
      'Water scarcity and dams | Teach me water scarcity, multipurpose projects and rainwater harvesting | give causes of scarcity; weigh benefits and problems of large dams',
    ]],
    ['social', 'Agriculture', [
      'Farming and crops | Teach me types of farming and major crops of India | compare rabi, kharif and zaid; match crops to climate and soil',
    ]],
    ['social', 'Minerals and Energy Resources', [
      'Minerals and power | Teach me minerals and energy resources | locate major minerals; compare conventional and non-conventional energy',
    ]],
    ['social', 'Manufacturing Industries', [
      'Industries and pollution | Teach me manufacturing industries and their location | classify industries; explain location factors and ways to reduce pollution',
    ]],
    ['social', 'Lifelines of National Economy', [
      'Transport and trade | Teach me transport, communication and trade in India | compare roads, railways, waterways and airways; explain the balance of trade',
    ]],
    ['social', 'Power-sharing', [
      'Belgium and Sri Lanka | Teach me why democracies share power | contrast Belgium and Sri Lanka; give forms of power sharing',
    ]],
    ['social', 'Federalism', [
      'Levels of government | Teach me how federalism works in India | explain the Union, State and Concurrent lists; describe local government',
    ]],
    ['social', 'Gender, Religion and Caste', [
      'Social differences and politics | Teach me how gender, religion and caste affect politics | discuss women’s representation; explain secularism; examine caste in politics',
    ]],
    ['social', 'Political Parties', [
      'Parties in a democracy | Teach me what political parties do and their challenges | list party functions; compare national and state parties; suggest reforms',
    ]],
    ['social', 'Outcomes of Democracy', [
      'Judging democracy | Teach me how to judge the results of a democracy | assess accountability, growth, equality and dignity',
    ]],
    ['social', 'Development', [
      'Measuring development | Teach me how development is measured | explain that people have different goals; compare countries using per capita income and human development',
    ]],
    ['social', 'Sectors of the Indian Economy', [
      'Three sectors | Teach me primary, secondary and tertiary sectors | classify activities; compare organised and unorganised, public and private sectors',
    ]],
    ['social', 'Money and Credit', [
      'Banks and loans | Teach me money, banks and credit | explain money as a medium of exchange; compare formal and informal credit; describe self help groups',
    ]],
    ['social', 'Globalisation and the Indian Economy', [
      'Globalisation today | Teach me globalisation and its effects on India | describe the role of multinational companies and the WTO; discuss fair globalisation',
    ]],
    ['social', 'Consumer Rights', [
      'Being an aware consumer | Teach me consumer rights and how to complain | list consumer rights; recognise quality marks; explain consumer commissions',
    ]],
    ['english', 'A Letter to God', [
      'A Letter to God | Teach me the story A Letter to God from my Class 10 English book, First Flight | retell how Lencho writes to God after a hailstorm ruins his crop; explain the irony of the ending',
    ]],
    ['english', 'Nelson Mandela: Long Walk to Freedom', [
      'Long Walk to Freedom | Teach me the extract from Nelson Mandela’s Long Walk to Freedom from my Class 10 English book, First Flight | describe the inauguration day; explain his ideas of freedom and courage',
    ]],
    ['english', 'Two Stories about Flying', [
      'Stories about flying | Teach me the two stories about flying from my Class 10 English book, First Flight | describe how a young seagull overcomes fear; retell the pilot’s strange rescue in the storm',
    ]],
    ['english', 'From the Diary of Anne Frank', [
      'Anne Frank’s diary | Teach me the extract From the Diary of Anne Frank from my Class 10 English book, First Flight | explain why Anne calls her diary Kitty; describe her school experience with Mr Keesing',
    ]],
    ['english', 'Glimpses of India', [
      'Glimpses of India | Teach me Glimpses of India from my Class 10 English book, First Flight | describe the baker of Goa, the land of Coorg and tea in Assam',
    ]],
    ['english', 'Mijbil the Otter', [
      'Mijbil the Otter | Teach me the lesson Mijbil the Otter from my Class 10 English book, First Flight | retell how the author kept an otter as a pet; describe Mijbil’s behaviour',
    ]],
    ['english', 'Madam Rides the Bus', [
      'Madam Rides the Bus | Teach me the story Madam Rides the Bus from my Class 10 English book, First Flight | describe Valli’s bus journey; explain what she learns about life and death',
    ]],
    ['english', 'The Sermon at Benares', [
      'The Sermon at Benares | Teach me The Sermon at Benares from my Class 10 English book, First Flight | retell the story of Kisa Gotami; explain the Buddha’s teaching about death and grief',
    ]],
    ['english', 'The Proposal', [
      'The Proposal | Teach me Chekhov’s play The Proposal from my Class 10 English book, First Flight | follow the quarrels between Lomov and Natalya; identify the humour and satire',
    ]],
    ['english', 'Dust of Snow', [
      'Dust of Snow | Teach me Robert Frost’s poem Dust of Snow from my Class 10 English book, First Flight | explain how a small event changes the poet’s mood',
    ]],
    ['english', 'Fire and Ice', [
      'Fire and Ice | Teach me Robert Frost’s poem Fire and Ice from my Class 10 English book, First Flight | explain fire and ice as symbols of desire and hatred',
    ]],
    ['english', 'A Tiger in the Zoo', [
      'A Tiger in the Zoo | Teach me the poem A Tiger in the Zoo by Leslie Norris from my Class 10 English book, First Flight | contrast the caged tiger with one in the wild',
    ]],
    ['english', 'How to Tell Wild Animals', [
      'How to Tell Wild Animals | Teach me the poem How to Tell Wild Animals from my Class 10 English book, First Flight | enjoy the humour; match each animal with its sign in the poem',
    ]],
    ['english', 'The Ball Poem', [
      'The Ball Poem | Teach me John Berryman’s The Ball Poem from my Class 10 English book, First Flight | explain what the boy learns about loss',
    ]],
    ['english', 'Amanda!', [
      'Amanda! | Teach me the poem Amanda! by Robin Klein from my Class 10 English book, First Flight | contrast the nagging with Amanda’s daydreams',
    ]],
    ['english', 'The Trees', [
      'The Trees | Teach me Adrienne Rich’s poem The Trees from my Class 10 English book, First Flight | explain the movement of trees from the house to the forest as a symbol',
    ]],
    ['english', 'Fog', [
      'Fog | Teach me Carl Sandburg’s poem Fog from my Class 10 English book, First Flight | explain how fog is compared to a cat',
    ]],
    ['english', 'The Tale of Custard the Dragon', [
      'Custard the Dragon | Teach me The Tale of Custard the Dragon by Ogden Nash from my Class 10 English book, First Flight | retell the ballad; explain the irony about courage',
    ]],
    ['english', 'For Anne Gregory', [
      'For Anne Gregory | Teach me the poem For Anne Gregory by W. B. Yeats from my Class 10 English book, First Flight | discuss inner self versus outer beauty',
    ]],
    ['english', 'A Triumph of Surgery', [
      'A Triumph of Surgery | Teach me the story A Triumph of Surgery from my Class 10 English book, Footprints without Feet | explain how overfeeding harmed Tricki and how he recovered',
    ]],
    ['english', 'The Thief’s Story', [
      'The Thief’s Story | Teach me Ruskin Bond’s The Thief’s Story from my Class 10 English book, Footprints without Feet | explain why Hari returns; discuss trust and education',
    ]],
    ['english', 'The Midnight Visitor', [
      'The Midnight Visitor | Teach me the story The Midnight Visitor from my Class 10 English book, Footprints without Feet | describe how Ausable tricks Max with an invented balcony',
    ]],
    ['english', 'A Question of Trust', [
      'A Question of Trust | Teach me the story A Question of Trust from my Class 10 English book, Footprints without Feet | retell how Horace Danby is fooled by a woman posing as the lady of the house',
    ]],
    ['english', 'Footprints without Feet', [
      'Footprints without Feet | Teach me the story Footprints without Feet, about Griffin the invisible man, from my Class 10 English book, Footprints without Feet | describe how Griffin uses invisibility; judge his character',
    ]],
    ['english', 'The Making of a Scientist', [
      'The Making of a Scientist | Teach me The Making of a Scientist about Richard Ebright from my Class 10 English book, Footprints without Feet | trace how curiosity about butterflies led to research; name the qualities of a scientist',
    ]],
    ['english', 'The Necklace', [
      'The Necklace | Teach me Maupassant’s The Necklace from my Class 10 English book, Footprints without Feet | retell how Matilda’s loss of a borrowed necklace changes her life; explain the twist',
    ]],
    ['english', 'Bholi', [
      'Bholi | Teach me the story Bholi from my Class 10 English book, Footprints without Feet | describe how education gives Bholi confidence; explain her decision at the wedding',
    ]],
    ['english', 'The Book that Saved the Earth', [
      'The Book that Saved the Earth | Teach me the play The Book that Saved the Earth from my Class 10 English book, Footprints without Feet | explain how a book of nursery rhymes stops a Martian invasion',
    ]],
    ['english', 'Grammar and Writing', [
      'Grammar for Class 10 | Teach me determiners, tenses, modals, agreement and reported speech | edit sentences for errors; report statements, questions and commands',
      'Formal letter and analytical paragraph | Teach me to write a formal letter and an analytical paragraph | use the letter format; describe and compare data from a chart',
    ]],
  ],
  c11: [
    ['maths', 'Sets', [
      'Sets and operations | Teach me sets, subsets and Venn diagrams | write sets in roster and set-builder form; find union, intersection, difference and complement',
    ]],
    ['maths', 'Relations and Functions', [
      'Relations and functions | Teach me relations and functions | form a Cartesian product; find domain and range; sketch common real functions',
    ]],
    ['maths', 'Trigonometric Functions', [
      'Radians and the unit circle | Teach me trigonometric functions of any angle | convert degrees and radians; find signs, values and graphs',
      'Compound angle identities | Teach me sum and difference formulas in trigonometry | use sin(x ± y) and cos(x ± y); derive double angle formulas',
    ]],
    ['maths', 'Complex Numbers and Quadratic Equations', [
      'Complex numbers | Teach me complex numbers | use i² = −1; add, multiply and divide; find modulus and conjugate; plot on the Argand plane',
    ]],
    ['maths', 'Linear Inequalities', [
      'Solving inequalities | Teach me linear inequalities | solve and show on a number line; reverse the sign on multiplying by a negative number',
    ]],
    ['maths', 'Permutations and Combinations', [
      'Counting arrangements and selections | Teach me permutations and combinations | use the counting principle; decide when order matters; compute nPr and nCr',
    ]],
    ['maths', 'Binomial Theorem', [
      'Binomial expansion | Teach me the binomial theorem | expand (a + b)ⁿ for positive integer n; use Pascal’s triangle',
    ]],
    ['maths', 'Sequences and Series', [
      'GP and means | Teach me geometric progressions and their sums | find the nth term and sum of a GP; relate arithmetic and geometric means',
    ]],
    ['maths', 'Straight Lines', [
      'Slope and equations of a line | Teach me the forms of equation of a straight line | find slope and angle between lines; find the distance of a point from a line',
    ]],
    ['maths', 'Conic Sections', [
      'Circle and parabola | Teach me the equations of a circle and a parabola | find centre and radius; find focus and directrix',
      'Ellipse and hyperbola | Teach me the ellipse and hyperbola | write standard equations; find foci and eccentricity',
    ]],
    ['maths', 'Introduction to Three-dimensional Geometry', [
      'Points in space | Teach me coordinates in three dimensions | locate points and octants; use the distance formula',
    ]],
    ['maths', 'Limits and Derivatives', [
      'Limits | Teach me the idea of a limit | evaluate simple limits; use standard limits of polynomial and trigonometric functions',
      'Derivatives | Teach me derivatives from first principles | interpret slope and rate of change; differentiate sums, products and quotients',
    ]],
    ['maths', 'Statistics', [
      'Measures of dispersion | Teach me mean deviation, variance and standard deviation | compute spread for grouped and ungrouped data',
    ]],
    ['maths', 'Probability', [
      'Events and axioms | Teach me probability with events and sample spaces | combine events; apply the addition rule',
    ]],
    ['physics', 'Units and Measurements', [
      'Units, errors and dimensions | Teach me SI units, significant figures and dimensional analysis | count significant figures; check equations by dimensions',
    ]],
    ['physics', 'Motion in a Straight Line', [
      'Velocity and acceleration | Teach me motion in a straight line with graphs and calculus ideas | define instantaneous velocity and acceleration; use kinematic equations for constant acceleration',
    ]],
    ['physics', 'Motion in a Plane', [
      'Vectors and projectiles | Teach me vectors and projectile motion | add and resolve vectors; find time of flight, height and range',
      'Circular motion | Teach me uniform circular motion | explain why speed is constant but velocity changes; use a = v²/r',
    ]],
    ['physics', 'Laws of Motion', [
      'Forces and momentum | Teach me Newton’s laws and conservation of momentum | draw free body diagrams; apply impulse and momentum',
      'Friction and banking | Teach me friction and motion on curved roads | compare static and kinetic friction; analyse a banked road',
    ]],
    ['physics', 'Work, Energy and Power', [
      'Energy and collisions | Teach me the work energy theorem and collisions | apply conservation of mechanical energy; compare elastic and inelastic collisions',
    ]],
    ['physics', 'System of Particles and Rotational Motion', [
      'Centre of mass and torque | Teach me centre of mass, torque and angular momentum | find centre of mass; apply conditions of equilibrium',
      'Moment of inertia | Teach me rotation of rigid bodies and moment of inertia | relate torque to angular acceleration; apply conservation of angular momentum',
    ]],
    ['physics', 'Gravitation', [
      'Gravity and satellites | Teach me gravitation and planetary motion | state Kepler’s laws; derive orbital and escape speeds',
    ]],
    ['physics', 'Mechanical Properties of Solids', [
      'Stress and strain | Teach me elasticity of solids | use Hooke’s law and Young’s modulus; read a stress-strain curve',
    ]],
    ['physics', 'Mechanical Properties of Fluids', [
      'Pressure and Bernoulli | Teach me fluid pressure, Pascal’s law and Bernoulli’s principle | find pressure at a depth; apply continuity and Bernoulli',
      'Viscosity and surface tension | Teach me viscosity and surface tension | explain terminal velocity; explain capillary rise and drops',
    ]],
    ['physics', 'Thermal Properties of Matter', [
      'Heat and temperature | Teach me expansion, specific heat and heat transfer | use latent and specific heat; compare conduction, convection and radiation',
    ]],
    ['physics', 'Thermodynamics', [
      'Laws of thermodynamics | Teach me the laws of thermodynamics | apply ΔQ = ΔU + ΔW; compare isothermal and adiabatic processes; state the second law',
    ]],
    ['physics', 'Kinetic Theory', [
      'Molecules of a gas | Teach me the kinetic theory of gases | relate temperature to average kinetic energy; use degrees of freedom',
    ]],
    ['physics', 'Oscillations', [
      'Simple harmonic motion | Teach me simple harmonic motion with springs and pendulums | use period, frequency and phase; find energy in SHM',
    ]],
    ['physics', 'Waves', [
      'Waves and sound | Teach me travelling and standing waves | use v = fλ; explain superposition, harmonics and beats',
    ]],
    ['chemistry', 'Some Basic Concepts of Chemistry', [
      'Mole concept | Teach me the mole and stoichiometry | convert between mass, moles and particles; find limiting reagent and molarity',
    ]],
    ['chemistry', 'Structure of Atom', [
      'Bohr model and light | Teach me Bohr’s model and the hydrogen spectrum | relate energy to frequency; explain spectral lines',
      'Orbitals and electron configuration | Teach me quantum numbers and electron configuration | apply Aufbau, Pauli and Hund rules; describe s, p and d orbital shapes',
    ]],
    ['chemistry', 'Classification of Elements and Periodicity in Properties', [
      'Periodic trends | Teach me periodic trends in elements | explain trends in radius, ionisation enthalpy and electronegativity',
    ]],
    ['chemistry', 'Chemical Bonding and Molecular Structure', [
      'Lewis structures and shapes | Teach me chemical bonds and shapes of molecules | draw Lewis structures; predict shapes with VSEPR',
      'Hybridisation and molecular orbitals | Teach me hybridisation and molecular orbital theory | identify sp, sp² and sp³; find bond order',
    ]],
    ['chemistry', 'Thermodynamics', [
      'Enthalpy and Gibbs energy | Teach me chemical thermodynamics | apply Hess’s law; use ΔG = ΔH − TΔS to judge spontaneity',
    ]],
    ['chemistry', 'Equilibrium', [
      'Chemical equilibrium | Teach me chemical equilibrium and Le Chatelier’s principle | write equilibrium constants; predict shifts',
      'Ionic equilibrium | Teach me acids, bases, pH and buffers | compare acid theories; calculate pH; use solubility product',
    ]],
    ['chemistry', 'Redox Reactions', [
      'Oxidation numbers | Teach me redox reactions and balancing them | assign oxidation numbers; balance by the half reaction method',
    ]],
    ['chemistry', 'Organic Chemistry: Some Basic Principles and Techniques', [
      'IUPAC names and isomers | Teach me naming and isomerism in organic compounds | name simple compounds; identify types of isomers',
      'Reaction mechanisms | Teach me electron effects and intermediates in organic reactions | explain inductive and resonance effects; compare carbocations, carbanions and radicals',
    ]],
    ['chemistry', 'Hydrocarbons', [
      'Alkanes, alkenes, alkynes and benzene | Teach me the hydrocarbons and their reactions | apply Markovnikov’s rule; explain aromaticity and electrophilic substitution',
    ]],
    ['biology', 'The Living World', [
      'Taxonomy | Teach me biodiversity, naming and taxonomic categories | use binomial nomenclature; order the ranks from species to kingdom',
    ]],
    ['biology', 'Biological Classification', [
      'Five kingdom classification | Teach me the five kingdoms, viruses and lichens | compare Monera, Protista, Fungi, Plantae and Animalia; describe viruses, viroids and lichens',
    ]],
    ['biology', 'Plant Kingdom', [
      'Plant groups | Teach me algae, bryophytes, pteridophytes and gymnosperms | give features and examples of each group; say how angiosperms differ',
    ]],
    ['biology', 'Animal Kingdom', [
      'Animal phyla | Teach me the classification of animals | use symmetry, germ layers and body cavity; identify major phyla and chordate classes',
    ]],
    ['biology', 'Morphology of Flowering Plants', [
      'Parts of a flowering plant | Teach me the structure of roots, stems, leaves, flowers and fruits | describe modifications; read a floral formula',
    ]],
    ['biology', 'Anatomy of Flowering Plants', [
      'Tissue systems | Teach me the internal structure of dicot and monocot plants | identify epidermal, ground and vascular tissue systems; compare sections',
    ]],
    ['biology', 'Structural Organisation in Animals', [
      'Body plan of a frog | Teach me the structure of the frog | describe its external features and organ systems',
    ]],
    ['biology', 'Cell: The Unit of Life', [
      'Cell structure | Teach me the cell and its organelles in detail | compare prokaryotic and eukaryotic cells; explain the fluid mosaic membrane',
    ]],
    ['biology', 'Biomolecules', [
      'Proteins, carbohydrates, lipids and nucleic acids | Teach me the molecules of life | describe the four groups; explain levels of protein structure',
      'Enzymes | Teach me how enzymes work | explain activation energy, active site and factors affecting activity',
    ]],
    ['biology', 'Cell Cycle and Cell Division', [
      'Mitosis and meiosis | Teach me the cell cycle, mitosis and meiosis | order the phases; explain crossing over and why meiosis halves chromosomes',
    ]],
    ['biology', 'Photosynthesis in Higher Plants', [
      'Light reactions and Calvin cycle | Teach me photosynthesis in detail | explain ATP and NADPH formation; follow carbon fixation; compare C3 and C4 plants',
    ]],
    ['biology', 'Respiration in Plants', [
      'Glycolysis to electron transport | Teach me cellular respiration | follow glycolysis, Krebs cycle and electron transport; compare fermentation',
    ]],
    ['biology', 'Plant Growth and Development', [
      'Plant growth regulators | Teach me plant growth and hormones | describe auxins, gibberellins, cytokinins, ethylene and abscisic acid',
    ]],
    ['biology', 'Breathing and Exchange of Gases', [
      'Human respiration | Teach me breathing and gas transport | explain the mechanism of breathing; describe transport of oxygen and carbon dioxide',
    ]],
    ['biology', 'Body Fluids and Circulation', [
      'Blood and the heart | Teach me blood, the heart and the cardiac cycle | name blood components and groups; read a simple ECG',
    ]],
    ['biology', 'Excretory Products and their Elimination', [
      'Kidney function | Teach me how the kidneys make urine | describe the nephron; explain filtration, reabsorption and concentration of urine',
    ]],
    ['biology', 'Locomotion and Movement', [
      'Muscles and skeleton | Teach me muscle contraction and the skeleton | explain the sliding filament theory; classify joints',
    ]],
    ['biology', 'Neural Control and Coordination', [
      'Nerve impulse and brain | Teach me how neurons send signals | explain resting and action potential and synapses; name brain regions',
    ]],
    ['biology', 'Chemical Coordination and Integration', [
      'Endocrine glands | Teach me the endocrine system | match glands with hormones; explain how hormones act',
    ]],
    ['computer', 'Computer Systems and Organisation', [
      'Computer basics | Teach me how a computer is organised and its software | describe CPU and memory units; classify system and application software',
      'Number systems and logic | Teach me number systems, encoding and Boolean logic | convert between binary, octal, decimal and hexadecimal; use truth tables and De Morgan’s laws',
    ]],
    ['computer', 'Computational Thinking and Programming I', [
      'Python basics and control flow | Teach me Python variables, operators, conditions and loops | write simple programs with if and loops; tell syntax, logical and runtime errors apart',
      'Strings, lists, tuples and dictionaries | Teach me Python data collections | use slicing and methods; tell mutable from immutable types',
    ]],
    ['computer', 'Society, Law and Ethics', [
      'Cyber safety and law | Teach me cyber safety, intellectual property and e-waste | recognise phishing and malware; explain licences, plagiarism and the IT Act',
    ]],
    ['accountancy', 'Theoretical Framework', [
      'Accounting principles | Teach me the purpose, basic assumptions and principles of accounting | explain going concern, accrual and dual aspect; compare cash and accrual basis',
      'Accounting standards and GST | Teach me accounting standards and the idea of GST | state why standards are needed; give features of GST',
    ]],
    ['accountancy', 'Recording of Transactions', [
      'Journal and accounting equation | Teach me the accounting equation and journal entries | apply rules of debit and credit; pass journal entries',
      'Cash book and ledger | Teach me subsidiary books and ledger posting | prepare a cash book; post and balance accounts',
    ]],
    ['accountancy', 'Bank Reconciliation Statement', [
      'Reconciling bank balance | Teach me how to prepare a bank reconciliation statement | find why the cash book and pass book differ; adjust the balance',
    ]],
    ['accountancy', 'Depreciation, Provisions and Reserves', [
      'Methods of depreciation | Teach me depreciation, provisions and reserves | compute straight line and written down value depreciation; tell provisions from reserves',
    ]],
    ['accountancy', 'Trial Balance and Rectification of Errors', [
      'Finding errors | Teach me the trial balance and how to correct errors | prepare a trial balance; rectify errors using a suspense account',
    ]],
    ['accountancy', 'Financial Statements of Sole Proprietorship', [
      'Trading, profit and loss and balance sheet | Teach me final accounts with adjustments | find gross and net profit; prepare a balance sheet',
      'Incomplete records | Teach me how to find profit from incomplete records | use the statement of affairs method',
    ]],
    ['business', 'Business, Trade and Commerce', [
      'Nature of business | Teach me what business is, with industry and commerce | classify business activities; explain business risk',
    ]],
    ['business', 'Forms of Business Organisation', [
      'Ownership forms | Teach me sole proprietorship, partnership, HUF, cooperative and company | compare liability, control and continuity',
    ]],
    ['business', 'Private, Public and Global Enterprises', [
      'Sectors and multinationals | Teach me public and private enterprises and global companies | compare departmental undertakings, statutory corporations and government companies; describe joint ventures and public private partnerships',
    ]],
    ['business', 'Business Services', [
      'Banking, insurance and more | Teach me the services that support business | describe banking services and the principles of insurance; describe postal and telecom services',
    ]],
    ['business', 'Emerging Modes of Business', [
      'E-business | Teach me e-business and outsourcing | compare e-business with traditional business; describe online payments and their risks',
    ]],
    ['business', 'Social Responsibilities of Business and Business Ethics', [
      'Responsibility and ethics | Teach me social responsibility and ethics in business | give duties to different groups; discuss protecting the environment',
    ]],
    ['business', 'Formation of a Company', [
      'Starting a company | Teach me how a company is formed | describe promotion and incorporation; explain memorandum and articles of association',
    ]],
    ['business', 'Sources of Business Finance', [
      'Raising money | Teach me the sources of business finance | compare shares, debentures, retained earnings and loans',
    ]],
    ['business', 'Small Business and Enterprises', [
      'MSMEs in India | Teach me the role of small business and MSMEs | explain how MSMEs are classified by investment and turnover; describe government support and entrepreneurship',
    ]],
    ['business', 'Internal Trade', [
      'Wholesale and retail | Teach me wholesale and retail trade and GST | describe types of retailers; explain the services of wholesalers and the idea of GST',
    ]],
    ['business', 'International Business', [
      'Exports and imports | Teach me international business and trade procedures | give modes of entry; outline export and import steps and documents',
    ]],
    ['economics', 'Introduction to Statistics for Economics', [
      'Why statistics | Teach me what economics is and why it needs statistics | explain consumption, production and distribution; give uses and limits of statistics',
    ]],
    ['economics', 'Collection, Organisation and Presentation of Data', [
      'Collecting data | Teach me how data is collected and sampled | compare primary and secondary data; tell census from sample',
      'Tables and graphs | Teach me to organise and present data | make frequency distributions; draw bar, pie, histogram and ogive',
    ]],
    ['economics', 'Statistical Tools and Interpretation', [
      'Central tendency | Teach me mean, median and mode | compute averages and choose the suitable one',
      'Correlation and index numbers | Teach me correlation and index numbers | interpret positive and negative correlation; compute simple and weighted index numbers',
    ]],
    ['economics', 'Introduction to Microeconomics', [
      'Central problems | Teach me the central problems of an economy | explain the production possibility frontier and opportunity cost; tell positive from normative economics',
    ]],
    ['economics', 'Consumer’s Equilibrium and Demand', [
      'Utility and equilibrium | Teach me how a consumer chooses | apply marginal utility and indifference curve analysis',
      'Demand and elasticity | Teach me demand and price elasticity | explain shifts and movements; calculate elasticity',
    ]],
    ['economics', 'Producer Behaviour and Supply', [
      'Production, cost and revenue | Teach me production, cost, revenue and supply | relate total, average and marginal values; find producer equilibrium; compute supply elasticity',
    ]],
    ['economics', 'Perfect Competition and Price Determination', [
      'Market equilibrium | Teach me how price is set under perfect competition | give features of perfect competition; analyse shifts, price ceiling and price floor',
    ]],
    ['english', 'Hornbill prose', [
      'The Portrait of a Lady | Teach me The Portrait of a Lady by Khushwant Singh from my Class 11 English book, Hornbill | describe the grandmother and her changing bond with the author',
      'We’re Not Afraid to Die | Teach me the account We’re Not Afraid to Die if We Can All Be Together from my Class 11 English book, Hornbill | follow the family’s struggle at sea; identify their courage and teamwork',
    ]],
    ['english', 'Discovering Tut and The Adventure', [
      'Discovering Tut | Teach me Discovering Tut: The Saga Continues from my Class 11 English book, Hornbill | explain why Tutankhamun’s mummy was given a CT scan; discuss what science can reveal about history',
      'The Adventure | Teach me The Adventure by Jayant Narlikar from my Class 11 English book, Hornbill | explain the parallel world idea; follow Professor Gaitonde’s experience',
    ]],
    ['english', 'Silk Road', [
      'Silk Road | Teach me the travel account Silk Road from my Class 11 English book, Hornbill | follow the journey towards Mount Kailash; identify features of travel writing',
    ]],
    ['english', 'Hornbill poems', [
      'A Photograph and The Laburnum Top | Teach me the poems A Photograph and The Laburnum Top from my Class 11 English book, Hornbill | explain memory and loss; describe the tree and the goldfinch',
      'Rain, childhood and father to son | Teach me The Voice of the Rain, Childhood and Father to Son from my Class 11 English book, Hornbill | identify personification; explain the question of lost childhood and the gap between generations',
    ]],
    ['english', 'Snapshots', [
      'Stories from Snapshots | Teach me The Summer of the Beautiful White Horse and The Address from my Class 11 English book, Snapshots | discuss honesty in the first; discuss war and memory in the second',
      'Mother’s Day, Birth and Melon City | Teach me Mother’s Day, Birth and The Tale of Melon City from my Class 11 English book, Snapshots | discuss respect for a mother’s work; describe the doctor’s effort; explain the satire on the king',
    ]],
    ['english', 'Grammar and Writing', [
      'Note making and summary | Teach me note making and summarising | pick main ideas; use headings and abbreviations',
      'Classified ads, posters, speech and debate | Teach me advertisements, posters, speeches and debates | use correct format; argue clearly',
    ]],
  ],
  c12: [
    ['maths', 'Relations and Functions', [
      'Types of relations and functions | Teach me equivalence relations and one-one and onto functions | test reflexive, symmetric and transitive; classify functions',
    ]],
    ['maths', 'Inverse Trigonometric Functions', [
      'Principal values | Teach me inverse trigonometric functions | state domains and principal value ranges; draw graphs',
    ]],
    ['maths', 'Matrices', [
      'Matrix operations | Teach me matrices and their operations | add and multiply matrices; use transpose, symmetric and invertible matrices',
    ]],
    ['maths', 'Determinants', [
      'Determinants and inverse | Teach me determinants, adjoint and inverse | evaluate determinants; solve linear equations using the inverse',
    ]],
    ['maths', 'Continuity and Differentiability', [
      'Continuity and chain rule | Teach me continuity and differentiability | test continuity; use chain rule, implicit and logarithmic differentiation',
    ]],
    ['maths', 'Application of Derivatives', [
      'Maxima, minima and rates | Teach me applications of derivatives | find rates of change and increasing intervals; solve optimisation problems',
    ]],
    ['maths', 'Integrals', [
      'Methods of integration | Teach me integration by substitution, partial fractions and parts | choose a suitable method',
      'Definite integrals | Teach me definite integrals and the fundamental theorem of calculus | evaluate definite integrals; use their properties',
    ]],
    ['maths', 'Application of Integrals', [
      'Area under curves | Teach me to find areas using integration | find areas bounded by lines, circles, parabolas and ellipses',
    ]],
    ['maths', 'Differential Equations', [
      'Solving differential equations | Teach me first order differential equations | find order and degree; solve variable separable, homogeneous and linear equations',
    ]],
    ['maths', 'Vector Algebra', [
      'Dot and cross products | Teach me vectors and their products | find unit vectors and projections; use dot and cross products',
    ]],
    ['maths', 'Three-dimensional Geometry', [
      'Lines in space | Teach me lines in three dimensions | use direction cosines; find the angle and shortest distance between lines',
    ]],
    ['maths', 'Linear Programming', [
      'Graphical method | Teach me linear programming by graphs | form constraints; find optimum values at corner points',
    ]],
    ['maths', 'Probability', [
      'Conditional probability and Bayes | Teach me conditional probability and Bayes theorem | use multiplication and total probability; test independence; find the mean of a random variable',
    ]],
    ['physics', 'Electric Charges and Fields', [
      'Coulomb and Gauss | Teach me electric charge, field and Gauss’s law | apply Coulomb’s law; use flux for symmetric charge distributions',
    ]],
    ['physics', 'Electrostatic Potential and Capacitance', [
      'Potential and capacitors | Teach me electric potential and capacitors | relate field and potential; combine capacitors; find stored energy',
    ]],
    ['physics', 'Current Electricity', [
      'Circuits and Kirchhoff | Teach me drift velocity, resistance and Kirchhoff’s rules | solve circuits; use internal resistance and the Wheatstone bridge',
    ]],
    ['physics', 'Moving Charges and Magnetism', [
      'Magnetic force and field | Teach me magnetic fields of currents and forces on charges | use Biot-Savart and Ampere’s laws; explain the galvanometer',
    ]],
    ['physics', 'Magnetism and Matter', [
      'Magnets and materials | Teach me bar magnets and magnetic materials | treat a magnet as a dipole; compare diamagnetic, paramagnetic and ferromagnetic materials',
    ]],
    ['physics', 'Electromagnetic Induction', [
      'Faraday and Lenz | Teach me electromagnetic induction | apply Faraday’s and Lenz’s laws; explain self and mutual inductance',
    ]],
    ['physics', 'Alternating Current', [
      'AC circuits and transformers | Teach me alternating current circuits | use rms values, reactance and resonance; explain the transformer',
    ]],
    ['physics', 'Electromagnetic Waves', [
      'EM spectrum | Teach me electromagnetic waves | explain displacement current; order the spectrum and give uses',
    ]],
    ['physics', 'Ray Optics and Optical Instruments', [
      'Mirrors, lenses and prisms | Teach me reflection and refraction through mirrors, lenses and prisms | use the formulas; explain total internal reflection',
      'Microscope and telescope | Teach me how microscopes and telescopes work | draw ray diagrams; find magnifying power',
    ]],
    ['physics', 'Wave Optics', [
      'Interference and diffraction | Teach me wave optics | use Huygens’ principle; find fringe width in Young’s experiment; describe single slit diffraction',
    ]],
    ['physics', 'Dual Nature of Radiation and Matter', [
      'Photoelectric effect | Teach me the photoelectric effect and matter waves | apply Einstein’s equation; use the de Broglie wavelength',
    ]],
    ['physics', 'Atoms', [
      'Rutherford and Bohr | Teach me models of the atom and hydrogen lines | explain scattering results; find energy levels of hydrogen',
    ]],
    ['physics', 'Nuclei', [
      'Binding energy | Teach me nuclei, binding energy, fission and fusion | use mass defect; explain the binding energy curve',
    ]],
    ['physics', 'Semiconductor Electronics: Materials, Devices and Simple Circuits', [
      'Diodes and rectifiers | Teach me semiconductors and the p-n junction diode | compare n-type and p-type; explain forward and reverse bias and rectification',
    ]],
    ['chemistry', 'Solutions', [
      'Concentration and colligative properties | Teach me solutions and colligative properties | apply Henry’s and Raoult’s laws; calculate molar mass; explain the van’t Hoff factor',
    ]],
    ['chemistry', 'Electrochemistry', [
      'Cells and Nernst equation | Teach me galvanic cells and electrode potentials | find cell EMF with the Nernst equation; relate it to Gibbs energy',
      'Conductance and electrolysis | Teach me conductivity, electrolysis and batteries | use Kohlrausch’s law and Faraday’s laws; describe batteries, fuel cells and corrosion',
    ]],
    ['chemistry', 'Chemical Kinetics', [
      'Rate laws | Teach me reaction rates and rate laws | find order; use first order equations and half life; apply the Arrhenius equation',
    ]],
    ['chemistry', 'd and f Block Elements', [
      'Transition metals and lanthanoids | Teach me the d and f block elements | explain variable oxidation states and colour; describe lanthanoid contraction',
    ]],
    ['chemistry', 'Coordination Compounds', [
      'Ligands, names and bonding | Teach me coordination compounds | name complexes; identify isomerism; use valence bond and crystal field ideas',
    ]],
    ['chemistry', 'Haloalkanes and Haloarenes', [
      'Substitution and elimination | Teach me haloalkanes and haloarenes | compare SN1 and SN2; explain why haloarenes are less reactive',
    ]],
    ['chemistry', 'Alcohols, Phenols and Ethers', [
      'Preparation and reactions | Teach me alcohols, phenols and ethers | compare acidity of alcohols and phenols; give key reactions',
    ]],
    ['chemistry', 'Aldehydes, Ketones and Carboxylic Acids', [
      'Carbonyl compounds | Teach me aldehydes, ketones and carboxylic acids | explain nucleophilic addition; give tests and named reactions; compare acid strength',
    ]],
    ['chemistry', 'Amines', [
      'Amines and diazonium salts | Teach me amines and diazonium salts | compare basic strength; give preparation and coupling reactions',
    ]],
    ['chemistry', 'Biomolecules', [
      'Carbohydrates, proteins and DNA | Teach me biomolecules in chemistry | describe sugars, amino acids and peptide bonds; compare DNA and RNA; name vitamins',
    ]],
    ['biology', 'Sexual Reproduction in Flowering Plants', [
      'Pollination and double fertilisation | Teach me reproduction in flowering plants | describe pollen and embryo sac; explain double fertilisation and seed formation',
    ]],
    ['biology', 'Human Reproduction', [
      'Gametes to embryo | Teach me the human reproductive system and development | explain gametogenesis, the menstrual cycle, fertilisation and implantation',
    ]],
    ['biology', 'Reproductive Health', [
      'Contraception and care | Teach me reproductive health | describe contraceptive methods, infections and assisted reproductive technologies',
    ]],
    ['biology', 'Principles of Inheritance and Variation', [
      'Mendelian inheritance | Teach me Mendel’s laws and deviations from them | work crosses; explain incomplete dominance and codominance',
      'Chromosomes and disorders | Teach me linkage, sex determination and genetic disorders | read a pedigree; describe Mendelian and chromosomal disorders',
    ]],
    ['biology', 'Molecular Basis of Inheritance', [
      'DNA replication to protein | Teach me DNA structure, replication, transcription and translation | follow the flow of information; use the genetic code',
      'Gene regulation and genome | Teach me the lac operon, Human Genome Project and DNA fingerprinting | explain how the lac operon switches; state what fingerprinting compares',
    ]],
    ['biology', 'Evolution', [
      'Natural selection | Teach me the origin of life and evolution | give evidence for evolution; explain natural selection and Hardy-Weinberg equilibrium',
    ]],
    ['biology', 'Human Health and Diseases', [
      'Immunity and disease | Teach me diseases and the immune system | compare innate and acquired immunity; describe malaria, AIDS, cancer and drug abuse',
    ]],
    ['biology', 'Microbes in Human Welfare', [
      'Useful microbes | Teach me how microbes help us | give their roles in food, industry, sewage treatment and farming',
    ]],
    ['biology', 'Biotechnology: Principles and Processes', [
      'Recombinant DNA | Teach me the tools and steps of genetic engineering | explain restriction enzymes, vectors, PCR and bioreactors',
    ]],
    ['biology', 'Biotechnology and its Applications', [
      'Biotech in farming and medicine | Teach me applications of biotechnology | describe Bt crops, human insulin and gene therapy; discuss ethics',
    ]],
    ['biology', 'Organisms and Populations', [
      'Population growth and interactions | Teach me populations and species interactions | compare exponential and logistic growth; identify mutualism, predation and competition',
    ]],
    ['biology', 'Ecosystem', [
      'Energy flow and decomposition | Teach me how ecosystems work | explain productivity, decomposition, food chains and ecological pyramids',
    ]],
    ['biology', 'Biodiversity and its Conservation', [
      'Protecting biodiversity | Teach me biodiversity and why it is lost | give causes of loss; compare in situ and ex situ conservation',
    ]],
    ['computer', 'Computational Thinking and Programming II', [
      'Functions and exceptions | Teach me Python functions and exception handling | pass parameters and return values; explain scope; use try, except and finally',
      'Files and stacks | Teach me file handling and stacks in Python | read and write text, binary and CSV files; push and pop with a list',
    ]],
    ['computer', 'Computer Networks', [
      'Networks and protocols | Teach me computer networks and the web | compare media, devices and topologies; say what common protocols do',
    ]],
    ['computer', 'Database Management', [
      'SQL queries | Teach me relational databases and SQL | identify keys; create tables; query with WHERE, ORDER BY, GROUP BY and joins',
      'Python with SQL | Teach me to connect Python to a database | use connect, cursor, execute, commit and fetch',
    ]],
    ['accountancy', 'Accounting for Partnership Firms: Fundamentals', [
      'Profit sharing and goodwill | Teach me partnership accounts basics | prepare the appropriation account; calculate interest on capital and drawings; value goodwill',
    ]],
    ['accountancy', 'Change in Partnership: Admission, Retirement and Death', [
      'Admission of a partner | Teach me the accounting when a partner is admitted | find new and sacrificing ratios; revalue assets and liabilities',
      'Retirement or death of a partner | Teach me accounting when a partner retires or dies | find the gaining ratio; settle the amount due',
    ]],
    ['accountancy', 'Dissolution of Partnership Firm', [
      'Closing a firm | Teach me how a partnership firm is dissolved | prepare the realisation account; settle accounts in the correct order',
    ]],
    ['accountancy', 'Accounting for Share Capital', [
      'Issue of shares | Teach me accounting for shares | pass entries for issue; handle forfeiture and reissue',
    ]],
    ['accountancy', 'Issue and Redemption of Debentures', [
      'Debentures | Teach me accounting for debentures | record issue at par, premium and discount; explain redemption',
    ]],
    ['accountancy', 'Financial Statements of a Company', [
      'Company statements | Teach me the balance sheet and statement of profit and loss of a company | place items under the Schedule III heads',
    ]],
    ['accountancy', 'Analysis of Financial Statements and Ratios', [
      'Accounting ratios | Teach me financial analysis and ratios | prepare comparative and common size statements; compute liquidity, solvency, activity and profitability ratios',
    ]],
    ['accountancy', 'Cash Flow Statement', [
      'Cash flows | Teach me how to prepare a cash flow statement | classify operating, investing and financing activities; use the indirect method',
    ]],
    ['business', 'Nature and Significance of Management', [
      'What management is | Teach me the nature and levels of management | explain effectiveness and efficiency; list management functions and coordination',
    ]],
    ['business', 'Principles of Management', [
      'Fayol and Taylor | Teach me the principles of Fayol and Taylor | apply Fayol’s fourteen principles; describe scientific management',
    ]],
    ['business', 'Business Environment', [
      'Forces around business | Teach me the business environment | describe its dimensions; explain the effects of liberalisation, privatisation and globalisation',
    ]],
    ['business', 'Planning', [
      'Planning process | Teach me planning and types of plans | order the planning steps; tell objectives, strategy, policy, procedure and rule apart',
    ]],
    ['business', 'Organising', [
      'Structure and delegation | Teach me organising | compare functional and divisional structures; explain delegation and decentralisation',
    ]],
    ['business', 'Staffing', [
      'Recruitment to training | Teach me staffing | describe recruitment, selection, training and development',
    ]],
    ['business', 'Directing', [
      'Motivation and leadership | Teach me directing | explain supervision, Maslow’s hierarchy, leadership styles and communication barriers',
    ]],
    ['business', 'Controlling', [
      'Control process | Teach me controlling and its link with planning | list the steps; explain critical point control and management by exception',
    ]],
    ['business', 'Financial Management', [
      'Financial decisions | Teach me financial management | explain investment, financing and dividend decisions; relate capital structure and working capital',
    ]],
    ['business', 'Financial Markets', [
      'Money and capital markets | Teach me financial markets | compare money and capital markets; explain stock exchange trading and the role of SEBI',
    ]],
    ['business', 'Marketing Management', [
      'Marketing mix | Teach me marketing and the four Ps | explain product, price, place and promotion; describe branding and packaging',
    ]],
    ['business', 'Consumer Protection', [
      'Consumer law | Teach me the Consumer Protection Act 2019 | state consumer rights and duties; describe the three levels of consumer commissions',
    ]],
    ['economics', 'National Income and Related Aggregates', [
      'Measuring national income | Teach me national income and how to measure it | use value added, income and expenditure methods; tell real from nominal GDP',
    ]],
    ['economics', 'Money and Banking', [
      'Money and the central bank | Teach me money, credit creation and the Reserve Bank | explain the money multiplier; describe RBI functions and policy tools',
    ]],
    ['economics', 'Determination of Income and Employment', [
      'Aggregate demand and multiplier | Teach me how income and employment are determined | use consumption and saving functions; find the multiplier; explain excess and deficient demand',
    ]],
    ['economics', 'Government Budget and the Economy', [
      'Budget and deficits | Teach me the government budget | classify receipts and expenditure; compute revenue, fiscal and primary deficits',
    ]],
    ['economics', 'Balance of Payments', [
      'Trade and exchange rate | Teach me the balance of payments and exchange rates | tell current and capital accounts apart; compare fixed and flexible rates',
    ]],
    ['economics', 'Development Experience (1947-90) and Economic Reforms since 1991', [
      'Planning era | Teach me the Indian economy at independence and the plan years | describe conditions in 1947; explain goals and policies for agriculture, industry and trade',
      'Reforms of 1991 | Teach me liberalisation, privatisation and globalisation | explain why reforms began; assess their effects; describe the later steps of demonetisation (2016) and GST (2017)',
    ]],
    ['economics', 'Current Challenges Facing Indian Economy', [
      'Human capital and rural development | Teach me human capital and rural development | explain how education and health build capital; describe rural credit, marketing and diversification',
      'Employment and sustainable development | Teach me employment and sustainable development | compare formal and informal work; discuss environment and global warming',
    ]],
    ['economics', 'Development Experience of India: A Comparison with Neighbours', [
      'India, China and Pakistan | Teach me to compare development in India, China and Pakistan | compare growth, population, sectors and human development indicators',
    ]],
    ['english', 'Flamingo prose: The Last Lesson to The Rattrap', [
      'The Last Lesson and Lost Spring | Teach me The Last Lesson and Lost Spring from my Class 12 English book, Flamingo | explain attachment to one’s language; discuss child labour and poverty',
      'Deep Water and The Rattrap | Teach me Deep Water and The Rattrap from my Class 12 English book, Flamingo | describe how Douglas overcomes fear; explain how kindness changes the peddler',
    ]],
    ['english', 'Flamingo prose: Indigo to Going Places', [
      'Indigo and Poets and Pancakes | Teach me Indigo and Poets and Pancakes from my Class 12 English book, Flamingo | describe Gandhi’s work in Champaran; identify the humour about the film studio',
      'The Interview and Going Places | Teach me The Interview and Going Places from my Class 12 English book, Flamingo | weigh views on interviews; contrast Sophie’s fantasies with reality',
    ]],
    ['english', 'Flamingo poems', [
      'My Mother at Sixty-Six and Keeping Quiet | Teach me My Mother at Sixty-Six and Keeping Quiet from my Class 12 English book, Flamingo | explain the fear of losing a parent; explain the call for stillness and reflection',
      'Beauty, roadside stand and tigers | Teach me A Thing of Beauty, A Roadside Stand and Aunt Jennifer’s Tigers from my Class 12 English book, Flamingo | identify imagery and symbols; explain each poet’s concern',
    ]],
    ['english', 'Vistas', [
      'The Third Level, The Tiger King and Journey to the End of the Earth | Teach me The Third Level, The Tiger King and Journey to the End of the Earth from my Class 12 English book, Vistas | discuss escape from the present; identify satire; explain why Antarctica matters for climate study',
      'The Enemy, On the Face of It and Memories of Childhood | Teach me The Enemy, On the Face of It and Memories of Childhood from my Class 12 English book, Vistas | weigh a doctor’s duty against patriotism; discuss disability and loneliness; discuss caste and cultural discrimination',
    ]],
    ['english', 'Grammar and Writing', [
      'Notices, invitations and formal letters | Teach me notices, invitations and replies, and letters including job applications | use correct formats and tone',
      'Articles and reports | Teach me to write articles and reports | organise ideas with a title and clear paragraphs',
    ]],
  ],
};
