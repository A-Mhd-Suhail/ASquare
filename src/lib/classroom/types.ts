import type { Step } from '../scene/schema';
import type { ErrorCode } from '../teaching/protocol';
import type { TeachingIntent } from '../teaching/pedagogy';

export type Phase =
  | 'idle'
  /** Waiting for the next step to arrive. */
  | 'preparing'
  | 'teaching'
  | 'paused'
  /** Waiting for the child to answer a check question. */
  | 'checking'
  /** The teacher asked the child to be more specific. */
  | 'clarifying'
  /** Saying "back to our lesson". */
  | 'returning'
  | 'finished'
  | 'error';

export interface CheckState {
  stepIndex: number;
  attempts: number;
  resolved: boolean;
  chosen?: number;
  correct?: boolean;
  feedback?: string;
}

/** One section of the board: the lesson, or the answer to one doubt. */
export interface Track {
  id: string;
  /** The uploaded page this section is taught from. */
  material?: { id: string; page: number };
  /** How the teacher chose to teach this section. Remembered so another way is used if it did not work. */
  strategy?: { name: string; method: string; why?: string };
  /** The idea this section is about. A follow-up joins the thread of what it follows; a new question starts one. */
  thread?: string;
  /** What the child asked of the teacher. */
  intent?: TeachingIntent;
  /** Where the child was when they asked, so the answer is about that even if it is asked again later. */
  asked?: { trackId: string; step: number; progress: number; when: 'speaking' | 'check' | 'returning' | 'finished' | 'waiting' | 'error' };
  /** What they had just asked that this question adds to or replies to. */
  before?: { question: string; clarify?: string };
  /** For a wrong answer to a check question: what the teacher is being asked to put right. */
  answer?: { question: string; chosen: string; correct: string; said: string };
  kind: 'lesson' | 'doubt';
  request: string;
  topicId?: string;
  parentId?: string;
  title: string;
  source?: 'builtin' | 'ai' | 'safety';
  steps: Step[];
  /** Index of the step being shown. -1 before the first. */
  cursor: number;
  stream: 'loading' | 'complete' | 'failed';
  finished: boolean;
  /** The current step has played fully and the next one has not arrived yet. */
  waiting?: boolean;
  error?: { code: ErrorCode; message: string; retryable: boolean };
  clarify?: { question: string; options: string[] };
  notices: string[];
  check?: CheckState;
  /** Where this track was when it was last interrupted. */
  savedAt?: { stepIndex: number; animation: number; narration: number };
}

export interface ClassroomState {
  tracks: Track[];
  /** Track ids; the last one is being taught. Earlier ones are suspended. */
  stack: string[];
  phase: Phase;
  /** What the teacher is saying now. */
  caption: string;
  /** Sound is coming out of the speaker right now. */
  sounding: boolean;
  interruptions: number;
}

export interface Snapshot {
  tracks: Track[];
  stack: string[];
  interruptions: number;
}

export type MetricName = 'first_response' | 'first_step' | 'first_visual' | 'first_audio' | 'complete' | 'interrupt_pause' | 'resume' | 'speech_recognition';
export interface Metric { name: MetricName; ms: number; source?: string }
