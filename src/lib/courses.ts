/** Courses outside the school syllabus: programming, and the entrance exams taken after Class 12. */
export const COURSE_IDS = ['python', 'java', 'javascript', 'c', 'cpp', 'web', 'jee-physics', 'jee-chemistry', 'jee-maths', 'neet-physics', 'neet-chemistry', 'neet-biology'] as const;
export type CourseId = (typeof COURSE_IDS)[number];
export type CourseKind = 'programming' | 'exam';

export interface Course { id: CourseId; kind: CourseKind; title: string; mark: string; blurb: string; topics: string[] }

const CODE = (language: string, extra: string[]) => [
  `What is ${language} and your first program`, 'Variables and data types', 'Input and output', 'Operators and expressions',
  'Decisions with if and else', 'Loops', 'Functions', ...extra,
];

export const COURSES: Course[] = [
  { id: 'python', kind: 'programming', title: 'Python', mark: 'Py', blurb: 'The friendliest first language.', topics: CODE('Python', ['Lists and tuples', 'Dictionaries and sets', 'Strings', 'Files and errors', 'Classes and objects']) },
  { id: 'java', kind: 'programming', title: 'Java', mark: 'Jv', blurb: 'Big apps, step by step.', topics: ['What is Java and your first program', 'Variables and data types', 'Input and output', 'Operators and expressions', 'Decisions with if and else', 'Loops', 'Functions', 'Arrays', 'Strings', 'Classes and objects', 'Constructors', 'Encapsulation and access modifiers', 'Inheritance and interfaces', 'Polymorphism', 'Abstract classes', 'Packages', 'Exceptions', 'Collections: ArrayList and HashMap', 'Reading and writing files', 'Threads'] },
  { id: 'javascript', kind: 'programming', title: 'JavaScript', mark: 'JS', blurb: 'Make web pages do things.', topics: CODE('JavaScript', ['Arrays', 'Objects', 'Events on a web page', 'Promises and async']) },
  { id: 'c', kind: 'programming', title: 'C', mark: 'C', blurb: 'How computers really work.', topics: CODE('C', ['Arrays and strings', 'Pointers', 'Structures', 'Files']) },
  { id: 'cpp', kind: 'programming', title: 'C++', mark: 'C++', blurb: 'Fast programs and contests.', topics: CODE('C++', ['Arrays and vectors', 'References and pointers', 'Classes and objects', 'The standard library']) },
  { id: 'web', kind: 'programming', title: 'HTML and CSS', mark: '</>', blurb: 'Build your own web page.', topics: ['What a web page is made of', 'Headings, paragraphs and links', 'Images and lists', 'Forms', 'Colours and fonts with CSS', 'The box model', 'Layout with flexbox', 'Making a page fit a phone'] },
  { id: 'jee-physics', kind: 'exam', title: 'JEE Main Physics', mark: 'Φ', blurb: 'Concepts first, then exam problems.', topics: ['Units and measurements', 'Kinematics', 'Laws of motion', 'Work, energy and power', 'Rotational motion', 'Gravitation', 'Properties of solids and liquids', 'Thermodynamics', 'Kinetic theory of gases', 'Oscillations and waves', 'Electrostatics', 'Current electricity', 'Magnetism and moving charges', 'Electromagnetic induction and alternating current', 'Electromagnetic waves', 'Optics', 'Dual nature of matter and radiation', 'Atoms and nuclei', 'Semiconductors and electronic devices', 'Experiments and measuring skills'] },
  { id: 'jee-chemistry', kind: 'exam', title: 'JEE Main Chemistry', mark: 'Ch', blurb: 'Physical, organic and inorganic.', topics: ['Mole concept', 'Atomic structure', 'Chemical bonding', 'Thermodynamics', 'Solutions', 'Equilibrium', 'Redox reactions and electrochemistry', 'Chemical kinetics', 'Periodic table trends', 'p-block elements', 'd-block and f-block elements', 'Coordination compounds', 'Purifying and identifying organic compounds', 'General organic chemistry', 'Hydrocarbons', 'Organic compounds with halogens', 'Alcohols, phenols and ethers', 'Aldehydes, ketones and acids', 'Organic compounds with nitrogen', 'Biomolecules', 'Practical chemistry'] },
  { id: 'jee-maths', kind: 'exam', title: 'JEE Main Maths', mark: '∑', blurb: 'Methods that score.', topics: ['Sets, relations and functions', 'Complex numbers', 'Quadratic equations', 'Matrices and determinants', 'Permutations and combinations', 'Binomial theorem', 'Sequences and series', 'Limits and continuity', 'Differentiation and its uses', 'Integration', 'Area under curves', 'Differential equations', 'Straight lines and circles', 'Conic sections', 'Vectors and 3D geometry', 'Trigonometry', 'Statistics', 'Probability'] },
  { id: 'neet-physics', kind: 'exam', title: 'NEET Physics', mark: 'Φ', blurb: 'Quick, sure problem solving.', topics: ['Units and measurements', 'Kinematics', 'Laws of motion', 'Work, energy and power', 'Rotational motion', 'Gravitation', 'Properties of solids and liquids', 'Thermodynamics', 'Kinetic theory of gases', 'Oscillations and waves', 'Electrostatics', 'Current electricity', 'Magnetism and moving charges', 'Electromagnetic induction and alternating current', 'Electromagnetic waves', 'Optics', 'Dual nature of matter and radiation', 'Atoms and nuclei', 'Semiconductors and electronic devices', 'Experiments and measuring skills'] },
  { id: 'neet-chemistry', kind: 'exam', title: 'NEET Chemistry', mark: 'Ch', blurb: 'NCERT lines that are asked.', topics: ['Mole concept', 'Atomic structure', 'Chemical bonding', 'Thermodynamics', 'Solutions', 'Equilibrium', 'Redox reactions and electrochemistry', 'Chemical kinetics', 'Periodic table trends', 'p-block elements', 'd-block and f-block elements', 'Coordination compounds', 'Purifying and identifying organic compounds', 'General organic chemistry', 'Hydrocarbons', 'Organic compounds with halogens', 'Alcohols, phenols and ethers', 'Aldehydes, ketones and acids', 'Organic compounds with nitrogen', 'Biomolecules', 'Practical chemistry'] },
  { id: 'neet-biology', kind: 'exam', title: 'NEET Biology', mark: 'Bi', blurb: 'Botany and zoology from NCERT.', topics: ['The living world and classification', 'Plant kingdom', 'Animal kingdom', 'Flowering plants: form and structure', 'Structural organisation in animals', 'Cell structure', 'Cell division', 'Biomolecules', 'Plant transport and nutrition', 'Photosynthesis', 'Respiration', 'Plant growth and development', 'Human digestion and breathing', 'Body fluids and circulation', 'Excretion', 'Movement and locomotion', 'Nervous and endocrine system', 'Reproduction', 'Reproductive health', 'Genetics and evolution', 'Molecular basis of inheritance', 'Human health and disease', 'Microbes in human welfare', 'Biotechnology', 'Ecology'] },
];

export const courseById = (id: string | null | undefined) => COURSES.find((c) => c.id === id);

/** How a course lesson is asked for. The words let a saved lesson be recognised as that course again. */
export const courseQuestion = (course: Course, topic: string) => `${course.title}${course.kind === 'programming' ? ' programming' : ''}: teach me ${topic}`;
export const courseOfQuestion = (question: string) => COURSES.find((c) => question.startsWith(courseQuestion(c, '')));

/** What the teacher is told, so that a course question is not turned away as outside the school syllabus. */
export function courseGuide(course: Course): string {
  const open = `The student chose the course "${course.title}" in this app. Questions about it are allowed and are NOT off topic, even outside their school class or approved subjects. All safety rules still apply.`;
  return course.kind === 'programming'
    ? `${open} Teach programming from the beginning in very plain words with one small example. Show every piece of code with {"kind":"code","language":"${course.title}","lines":["..."]} (up to 12 short lines that really run; say what each does and what it prints). Never write web addresses, even inside code. Never read symbols aloud one by one.`
    : `${open} Teach at the level of this entrance exam: the idea, the formulas with units, one previous-exam style problem solved step by step with "working", and the usual trap. Do not claim a question appeared in a particular year.`;
}
