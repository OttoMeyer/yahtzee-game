export const CATEGORY_TYPES = [
  'aces',
  'twos',
  'threes',
  'fours',
  'fives',
  'sixes',
  'threeOfKind',
  'fourOfKind',
  'fullHouse',
  'smallStraight',
  'largeStraight',
  'yahtzee',
  'chance',
] as const;

export type CategoryType = (typeof CATEGORY_TYPES)[number];

export interface DiceState {
  readonly value: number;
  readonly isSaved: boolean;
}

export interface CategoryState {
  readonly type: CategoryType;
  readonly score: number | null;
  readonly potentialScore: number | null;
  readonly isFilled: boolean;
  readonly canRecord: boolean;
}

export interface UIState {
  readonly round: number;
  readonly rollCount: number;
  readonly isGameOver: boolean;
  readonly canRoll: boolean;
  readonly canToggleDice: boolean;
  readonly canRecord: boolean;
  readonly dice: readonly DiceState[];
  readonly categories: readonly CategoryState[];
  readonly totalScore: number;
  readonly highScores: readonly number[];
}

export type UIStateListener = (state: UIState) => void;

export type Unsubscribe = () => void;

export interface HighScoreStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
