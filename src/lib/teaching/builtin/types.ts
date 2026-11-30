import type { StepInput } from '../../scene/schema';
import type { GradeId } from '../../grades';

export interface BuiltinLesson {
  title: string;
  steps: StepInput[];
}

export interface BuiltinContext { grade: GradeId }
