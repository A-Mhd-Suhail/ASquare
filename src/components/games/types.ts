export type Level = 'easy' | 'medium' | 'hard';

export interface GameProps {
  level: Level;
  /** Call exactly once when the round is over. `won` false means the round was lost. */
  onFinish(result: { won: boolean; score: number }): void;
}
