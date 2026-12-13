/** The supported classes and how teaching adapts to each of them. */
export const GRADE_IDS = ['prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12'] as const;
export type GradeId = (typeof GRADE_IDS)[number];

export interface GradeProfile {
  id: GradeId;
  label: string;
  /** NCF stage the class belongs to. */
  stage: 'foundational' | 'preparatory' | 'middle' | 'secondary' | 'senior';
  typicalAge: string;
  /** Narration speaking rate for text to speech. */
  speechRate: number;
  /** Soft limit used in the AI prompt. */
  maxWordsPerSentence: number;
  /** Largest number a child normally works with. */
  numberLimit: number;
  /** Largest count that should be drawn as individual objects. */
  objectLimit: number;
  /** Representations the teacher should prefer. */
  visualStyle: string;
  languageStyle: string;
}

export const GRADES: Record<GradeId, GradeProfile> = {
  prek: {
    id: 'prek', label: 'Pre-KG', stage: 'foundational', typicalAge: '3 to 4 years', speechRate: 0.92,
    maxWordsPerSentence: 7, numberLimit: 10, objectLimit: 10,
    visualStyle: 'very large letters and numbers, pictures and countable objects; one idea on screen at a time',
    languageStyle: 'tiny sentences, familiar home words, lots of warmth, no technical terms',
  },
  lkg: {
    id: 'lkg', label: 'LKG', stage: 'foundational', typicalAge: '4 to 5 years', speechRate: 0.95,
    maxWordsPerSentence: 9, numberLimit: 20, objectLimit: 20,
    visualStyle: 'large letters and numbers, pictures, countable objects, simple shapes',
    languageStyle: 'short simple sentences, everyday Indian examples, no technical terms',
  },
  ukg: {
    id: 'ukg', label: 'UKG', stage: 'foundational', typicalAge: '5 to 6 years', speechRate: 0.98,
    maxWordsPerSentence: 11, numberLimit: 100, objectLimit: 20,
    visualStyle: 'pictures, countable objects, number lines to 20, simple labelled drawings',
    languageStyle: 'short sentences, explain any new word with a familiar example',
  },
  c1: {
    id: 'c1', label: 'Class 1', stage: 'foundational', typicalAge: '6 to 7 years', speechRate: 1.02,
    maxWordsPerSentence: 12, numberLimit: 100, objectLimit: 20,
    visualStyle: 'objects first, then the matching number sentence; number lines; labelled pictures',
    languageStyle: 'simple sentences, one new term at a time',
  },
  c2: {
    id: 'c2', label: 'Class 2', stage: 'foundational', typicalAge: '7 to 8 years', speechRate: 1.05,
    maxWordsPerSentence: 14, numberLimit: 1000, objectLimit: 20,
    visualStyle: 'objects, number lines, place value, arrays, simple diagrams',
    languageStyle: 'clear sentences, name the correct term and say what it means',
  },
  c3: {
    id: 'c3', label: 'Class 3', stage: 'preparatory', typicalAge: '8 to 9 years', speechRate: 1.08,
    maxWordsPerSentence: 16, numberLimit: 10000, objectLimit: 24,
    visualStyle: 'diagrams, arrays, number lines, column methods, labelled science diagrams',
    languageStyle: 'explain why, not only what; use correct terms with short definitions',
  },
  c4: {
    id: 'c4', label: 'Class 4', stage: 'preparatory', typicalAge: '9 to 10 years', speechRate: 1.12,
    maxWordsPerSentence: 18, numberLimit: 100000, objectLimit: 24,
    visualStyle: 'diagrams, column methods, fraction models, bar charts, process flows',
    languageStyle: 'reason step by step, connect to what the student already knows',
  },
  c5: {
    id: 'c5', label: 'Class 5', stage: 'preparatory', typicalAge: '10 to 11 years', speechRate: 1.15,
    maxWordsPerSentence: 20, numberLimit: 100000, objectLimit: 24,
    visualStyle: 'precise diagrams, equations, fraction and decimal models, graphs, cause and effect flows',
    languageStyle: 'precise vocabulary, cause and effect reasoning, ask the student to predict',
  },
  c6: {
    id: 'c6', label: 'Class 6', stage: 'middle', typicalAge: '11 to 12 years', speechRate: 1.15,
    maxWordsPerSentence: 22, numberLimit: 1000000, objectLimit: 24,
    visualStyle: 'number lines with negative numbers, ratio tables, labelled geometry figures, science diagrams, process flows',
    languageStyle: 'precise school terms with their meanings, examples from daily life',
  },
  c7: {
    id: 'c7', label: 'Class 7', stage: 'middle', typicalAge: '12 to 13 years', speechRate: 1.15,
    maxWordsPerSentence: 22, numberLimit: 1000000, objectLimit: 24,
    visualStyle: 'worked steps of equations, geometry figures with angles, tables, coordinate graphs, labelled science diagrams',
    languageStyle: 'precise school terms, explain the reason behind each rule',
  },
  c8: {
    id: 'c8', label: 'Class 8', stage: 'middle', typicalAge: '13 to 14 years', speechRate: 1.15,
    maxWordsPerSentence: 24, numberLimit: 10000000, objectLimit: 24,
    visualStyle: 'worked algebra steps, graphs, geometry figures, tables, chemical equations, labelled diagrams',
    languageStyle: 'precise vocabulary, reason from definitions',
  },
  c9: {
    id: 'c9', label: 'Class 9', stage: 'secondary', typicalAge: '14 to 15 years', speechRate: 1.15,
    maxWordsPerSentence: 24, numberLimit: 10000000, objectLimit: 24,
    visualStyle: 'derivations line by line, coordinate graphs, geometry constructions, tables, chemical equations, labelled diagrams',
    languageStyle: 'exam-ready definitions, state laws and theorems exactly, show units',
  },
  c10: {
    id: 'c10', label: 'Class 10', stage: 'secondary', typicalAge: '15 to 16 years', speechRate: 1.15,
    maxWordsPerSentence: 26, numberLimit: 10000000, objectLimit: 24,
    visualStyle: 'derivations line by line, graphs of functions, geometry proofs, tables, balanced equations, ray and circuit diagrams as labelled stages',
    languageStyle: 'exam-ready definitions, proofs step by step, show units',
  },
  c11: {
    id: 'c11', label: 'Class 11', stage: 'senior', typicalAge: '16 to 17 years', speechRate: 1.15,
    maxWordsPerSentence: 26, numberLimit: 100000000, objectLimit: 24,
    visualStyle: 'derivations line by line, function graphs, vector and geometry figures, tables, reaction equations',
    languageStyle: 'rigorous definitions, correct notation and SI units',
  },
  c12: {
    id: 'c12', label: 'Class 12', stage: 'senior', typicalAge: '17 to 18 years', speechRate: 1.15,
    maxWordsPerSentence: 26, numberLimit: 100000000, objectLimit: 24,
    visualStyle: 'derivations line by line, function graphs, geometry and vector figures, tables, reaction mechanisms as steps',
    languageStyle: 'rigorous definitions, correct notation and SI units, board exam style',
  },
};

/** The classes the app offers: the early years and Classes 1 to 12. */
export const CLASS_IDS = ['prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12'] as const satisfies readonly GradeId[];

/** The school board whose books are followed. */
export const BOARD_IDS = ['cbse-ncert', 'tn-state'] as const;
export type BoardId = (typeof BOARD_IDS)[number];
export const BOARDS: Record<BoardId, string> = { 'cbse-ncert': 'CBSE (NCERT books)', 'tn-state': 'Tamil Nadu State Board (Samacheer Kalvi)' };
export const asBoard = (value: unknown): BoardId => BOARD_IDS.find((id) => id === value) ?? 'cbse-ncert';

/** Class 6 and above: algebra, proofs and subject sciences, where the picture-book lessons do not belong. */
export const isUpperSchool = (grade: GradeId): boolean => GRADE_IDS.indexOf(grade) >= GRADE_IDS.indexOf('c6');

/** Anything that is not an offered class is taught as Class 1. */
export const asClass = (value: unknown): GradeId => CLASS_IDS.find((id) => id === value) ?? 'c1';

export function isGradeId(value: unknown): value is GradeId {
  return typeof value === 'string' && (GRADE_IDS as readonly string[]).includes(value);
}

export function isEarlyYears(grade: GradeId): boolean {
  return grade === 'prek' || grade === 'lkg' || grade === 'ukg';
}
