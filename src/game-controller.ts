import { CubeSet } from './cube-set';
import { ScoreTable, getScoreSum, record } from './score-table';
import { getScore } from './score-type';
import {
  CATEGORY_TYPES,
  type CategoryState,
  type CategoryType,
  type DiceState,
  type HighScoreStorage,
  type UIState,
  type UIStateListener,
  type Unsubscribe,
} from './types';

export const TOTAL_ROUNDS = 13;
export const MAX_ROLLS = 3;
export const MAX_HIGH_SCORES = 10;
export const HIGH_SCORES_STORAGE_KEY = 'yahtzee-high-scores';

function getDefaultStorage(): HighScoreStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

function isScore(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function toTopScores(scores: readonly number[]): number[] {
  return [...scores].sort((a, b) => b - a).slice(0, MAX_HIGH_SCORES);
}

export class GameController {
  private readonly listeners = new Set<UIStateListener>();
  private readonly storage: HighScoreStorage | null;
  private cubeSet = new CubeSet();
  private scoreTable = new ScoreTable();
  private round = 1;
  private rollCount = 0;
  private isGameOver = false;
  private highScores: number[];

  constructor(storage: HighScoreStorage | null = getDefaultStorage()) {
    this.storage = storage;
    this.highScores = this.loadHighScores();
  }

  public subscribe(listener: UIStateListener): Unsubscribe {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getState(): UIState {
    const potentialScores = getScore(this.cubeSet.getDiceValues());
    const dice = this.cubeSet.cubes.map((cube): DiceState => ({
      value: cube.value,
      isSaved: cube.save,
    }));
    const categories = CATEGORY_TYPES.map((type): CategoryState => {
      const score = this.scoreTable[type];
      const isFilled = score !== null;
      const canRecord = this.canRecord && !isFilled;
      return {
        type,
        score,
        potentialScore: canRecord ? (potentialScores[type] ?? null) : null,
        isFilled,
        canRecord,
      };
    });

    return {
      round: this.round,
      rollCount: this.rollCount,
      isGameOver: this.isGameOver,
      canRoll: this.canRoll,
      canToggleDice: this.canToggleDice,
      canRecord: this.canRecord,
      dice,
      categories,
      totalScore: getScoreSum(this.scoreTable),
      highScores: [...this.highScores],
    };
  }

  public roll(): void {
    if (!this.canRoll) return;
    if (this.rollCount === 0) this.cubeSet.resetSaves();
    this.cubeSet.roleDices();
    this.rollCount += 1;
    this.notify();
  }

  public toggleDice(index: number): void {
    if (!this.canToggleDice || !this.cubeSet.toggleSave(index)) return;
    this.notify();
  }

  public recordCategory(category: CategoryType): void {
    if (!this.canRecord || !this.isCategoryFree(category)) return;
    const potentialScores = getScore(this.cubeSet.getDiceValues());
    record(this.scoreTable, { [category]: potentialScores[category] });
    this.rollCount = 0;
    this.cubeSet.resetSaves();
    if (this.round === TOTAL_ROUNDS) {
      this.isGameOver = true;
      this.saveHighScore();
    } else {
      this.round += 1;
    }
    this.notify();
  }

  public restart(): void {
    this.cubeSet = new CubeSet();
    this.scoreTable = new ScoreTable();
    this.round = 1;
    this.rollCount = 0;
    this.isGameOver = false;
    this.notify();
  }

  private get canRoll(): boolean {
    return this.rollCount < MAX_ROLLS && !this.isGameOver;
  }

  private get canToggleDice(): boolean {
    return this.rollCount > 0 && this.rollCount < MAX_ROLLS && !this.isGameOver;
  }

  private get canRecord(): boolean {
    return this.rollCount > 0 && !this.isGameOver;
  }

  private isCategoryFree(category: CategoryType): boolean {
    return this.scoreTable[category] === null;
  }

  private notify(): void {
    const state = this.getState();
    [...this.listeners].forEach((listener) => listener(state));
  }

  private loadHighScores(): number[] {
    try {
      const raw = this.storage?.getItem(HIGH_SCORES_STORAGE_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? toTopScores(parsed.filter(isScore)) : [];
    } catch {
      return [];
    }
  }

  private saveHighScore(): void {
    this.highScores = toTopScores([...this.highScores, getScoreSum(this.scoreTable)]);
    try {
      this.storage?.setItem(HIGH_SCORES_STORAGE_KEY, JSON.stringify(this.highScores));
    } catch (error) {
      console.warn('Failed to save high scores', error);
    }
  }
}
