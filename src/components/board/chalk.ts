export const CHALK = {
  white: 'var(--chalk)',
  yellow: 'var(--chalk-yellow)',
  pink: 'var(--chalk-pink)',
  blue: 'var(--chalk-blue)',
  green: 'var(--chalk-green)',
  orange: 'var(--chalk-orange)',
} as const;

export const CYCLE = [CHALK.yellow, CHALK.blue, CHALK.pink, CHALK.green, CHALK.orange];
