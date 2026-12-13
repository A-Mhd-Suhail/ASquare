/** The games on the Play page. */
export const GAMES = [
  { id: 'sudoku', title: 'Sudoku', mark: '🔢', blurb: 'Every number once in each row.' },
  { id: 'number-path', title: 'Number Path', mark: '🧵', blurb: 'Connect the numbers in order.' },
  { id: 'block-join', title: 'Block Join', mark: '🧱', blurb: 'Slide and join equal blocks.' },
  { id: 'memory', title: 'Memory Pairs', mark: '🧠', blurb: 'Find the two that match.' },
  { id: 'quick-maths', title: 'Quick Maths', mark: '➗', blurb: 'Ten sums, your best thinking.' },
  { id: 'word-builder', title: 'Word Builder', mark: '🔤', blurb: 'Put the letters in order.' },
  { id: 'slide-puzzle', title: 'Slide Puzzle', mark: '🧩', blurb: 'Slide tiles back into place.' },
  { id: 'light-steps', title: 'Light Steps', mark: '💡', blurb: 'Watch, remember, repeat.' },
  { id: 'tic-tac-toe', title: 'Noughts and Crosses', mark: '⭕', blurb: 'Three in a row against the computer.' },
  { id: 'block-fit', title: 'Block Fit', mark: '🟦', blurb: 'Fit the shapes and clear lines.' },
] as const;
export type GameId = (typeof GAMES)[number]['id'];
