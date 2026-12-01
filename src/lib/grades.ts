/** The supported classes and how teaching adapts to each of them. */
export const GRADE_IDS = ['prek', 'lkg', 'ukg', 'c1', 'c2', 'c3', 'c4', 'c5'] as const;
export type GradeId = (typeof GRADE_IDS)[number];

export interface GradeProfile {
  id: GradeId;
  label: string;
  /** NCF stage the class belongs to. */
  stage: 'foundational' | 'preparatory';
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
    id: 'prek', label: 'Pre-KG', stage: 'foundational', typicalAge: '3 to 4 years', speechRate: 0.82,
    maxWordsPerSentence: 7, numberLimit: 10, objectLimit: 10,
    visualStyle: 'very large letters and numbers, pictures and countable objects; one idea on screen at a time',
    languageStyle: 'tiny sentences, familiar home words, lots of warmth, no technical terms',
  },
  lkg: {
    id: 'lkg', label: 'LKG', stage: 'foundational', typicalAge: '4 to 5 years', speechRate: 0.85,
    maxWordsPerSentence: 9, numberLimit: 20, objectLimit: 20,
    visualStyle: 'large letters and numbers, pictures, countable objects, simple shapes',
    languageStyle: 'short simple sentences, everyday Indian examples, no technical terms',
  },
  ukg: {
    id: 'ukg', label: 'UKG', stage: 'foundational', typicalAge: '5 to 6 years', speechRate: 0.88,
    maxWordsPerSentence: 11, numberLimit: 100, objectLimit: 20,
    visualStyle: 'pictures, countable objects, number lines to 20, simple labelled drawings',
    languageStyle: 'short sentences, explain any new word with a familiar example',
  },
  c1: {
    id: 'c1', label: 'Class 1', stage: 'foundational', typicalAge: '6 to 7 years', speechRate: 0.9,
    maxWordsPerSentence: 12, numberLimit: 100, objectLimit: 20,
    visualStyle: 'objects first, then the matching number sentence; number lines; labelled pictures',
    languageStyle: 'simple sentences, one new term at a time',
  },
  c2: {
    id: 'c2', label: 'Class 2', stage: 'foundational', typicalAge: '7 to 8 years', speechRate: 0.92,
    maxWordsPerSentence: 14, numberLimit: 1000, objectLimit: 20,
    visualStyle: 'objects, number lines, place value, arrays, simple diagrams',
    languageStyle: 'clear sentences, name the correct term and say what it means',
  },
  c3: {
    id: 'c3', label: 'Class 3', stage: 'preparatory', typicalAge: '8 to 9 years', speechRate: 0.95,
    maxWordsPerSentence: 16, numberLimit: 10000, objectLimit: 24,
    visualStyle: 'diagrams, arrays, number lines, column methods, labelled science diagrams',
    languageStyle: 'explain why, not only what; use correct terms with short definitions',
  },
  c4: {
    id: 'c4', label: 'Class 4', stage: 'preparatory', typicalAge: '9 to 10 years', speechRate: 0.97,
    maxWordsPerSentence: 18, numberLimit: 100000, objectLimit: 24,
    visualStyle: 'diagrams, column methods, fraction models, bar charts, process flows',
    languageStyle: 'reason step by step, connect to what the student already knows',
  },
  c5: {
    id: 'c5', label: 'Class 5', stage: 'preparatory', typicalAge: '10 to 11 years', speechRate: 1,
    maxWordsPerSentence: 20, numberLimit: 100000, objectLimit: 24,
    visualStyle: 'precise diagrams, equations, fraction and decimal models, graphs, cause and effect flows',
    languageStyle: 'precise vocabulary, cause and effect reasoning, ask the student to predict',
  },
};

/**
 * The classes the app offers. The earlier years are still described above, for
 * lessons and records made before the app was limited to Classes 1 to 5.
 */
export const CLASS_IDS = ['c1', 'c2', 'c3', 'c4', 'c5'] as const satisfies readonly GradeId[];

/** Anything outside the offered classes is taught as Class 1. */
export const asClass = (value: unknown): GradeId => CLASS_IDS.find((id) => id === value) ?? 'c1';

export function isGradeId(value: unknown): value is GradeId {
  return typeof value === 'string' && (GRADE_IDS as readonly string[]).includes(value);
}

export function isEarlyYears(grade: GradeId): boolean {
  return grade === 'prek' || grade === 'lkg' || grade === 'ukg';
}
