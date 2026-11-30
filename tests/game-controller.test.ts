import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GameController,
  HIGH_SCORES_STORAGE_KEY,
  MAX_HIGH_SCORES,
  TOTAL_ROUNDS,
} from '../src/game-controller';
import { CATEGORY_TYPES, type CategoryType, type HighScoreStorage } from '../src/types';

const ALL_FOURS_FULL_GAME_SCORE = 130;

function randomFor(value: number): number {
  return (value - 0.5) / 6;
}

function queueDice(values: number[]): void {
  values.forEach((value) => vi.mocked(Math.random).mockReturnValueOnce(randomFor(value)));
}

function createMemoryStorage(initial: Record<string, string> = {}): HighScoreStorage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

function createController(initialScores?: unknown): GameController {
  const initial: Record<string, string> =
    initialScores === undefined ? {} : { [HIGH_SCORES_STORAGE_KEY]: JSON.stringify(initialScores) };
  return new GameController(createMemoryStorage(initial));
}

function playFullGame(controller: GameController): void {
  CATEGORY_TYPES.forEach((category) => {
    controller.roll();
    controller.recordCategory(category);
  });
}

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(randomFor(4));
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('GameController initial state', () => {
  it('starts a fresh game', () => {
    const state = createController().getState();
    expect(state).toMatchObject({
      round: 1,
      rollCount: 0,
      isGameOver: false,
      canRoll: true,
      canToggleDice: false,
      canRecord: false,
      totalScore: 0,
      highScores: [],
    });
    expect(state.dice).toHaveLength(5);
    expect(state.dice.every((die) => !die.isSaved)).toBe(true);
    expect(state.categories.map((category) => category.type)).toEqual([...CATEGORY_TYPES]);
    expect(
      state.categories.every(
        (category) =>
          !category.isFilled &&
          category.score === null &&
          category.potentialScore === null &&
          !category.canRecord,
      ),
    ).toBe(true);
  });
});

describe('GameController.subscribe', () => {
  it('emits the current state immediately and after every change', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.subscribe(listener);
    expect(listener).toHaveBeenCalledTimes(1);
    controller.roll();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(listener).toHaveBeenLastCalledWith(expect.objectContaining({ rollCount: 1 }));
  });

  it('stops notifying after unsubscribe', () => {
    const controller = createController();
    const listener = vi.fn();
    const unsubscribe = controller.subscribe(listener);
    unsubscribe();
    controller.roll();
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('keeps notifying other listeners when one unsubscribes during a notification', () => {
    const controller = createController();
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribeFirst = controller.subscribe(first);
    controller.subscribe(second);
    first.mockImplementation(() => unsubscribeFirst());
    controller.roll();
    controller.roll();
    expect(first).toHaveBeenCalledTimes(2);
    expect(second).toHaveBeenCalledTimes(3);
  });

  it('does not notify about ignored actions', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.toggleDice(0);
    controller.recordCategory('aces');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('GameController.roll', () => {
  it('rolls the dice and increments rollCount', () => {
    const controller = createController();
    queueDice([1, 2, 3, 4, 5]);
    controller.roll();
    const state = controller.getState();
    expect(state.rollCount).toBe(1);
    expect(state.dice.map((die) => die.value)).toEqual([1, 2, 3, 4, 5]);
  });

  it('exposes the lock flags for every roll of a turn', () => {
    const controller = createController();
    const flags = () => {
      const { canRoll, canToggleDice, canRecord } = controller.getState();
      return { canRoll, canToggleDice, canRecord };
    };
    controller.roll();
    expect(flags()).toEqual({ canRoll: true, canToggleDice: true, canRecord: true });
    controller.roll();
    expect(flags()).toEqual({ canRoll: true, canToggleDice: true, canRecord: true });
    controller.roll();
    expect(flags()).toEqual({ canRoll: false, canToggleDice: false, canRecord: true });
  });

  it('ignores a fourth roll', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.roll();
    controller.roll();
    controller.roll();
    controller.subscribe(listener);
    controller.roll();
    expect(controller.getState().rollCount).toBe(3);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('GameController.toggleDice', () => {
  it('ignores toggling before the first roll', () => {
    const controller = createController();
    controller.toggleDice(0);
    expect(controller.getState().dice.every((die) => !die.isSaved)).toBe(true);
  });

  it('saves a die so that its value survives the next roll', () => {
    const controller = createController();
    queueDice([1, 2, 3, 4, 5]);
    controller.roll();
    controller.toggleDice(1);
    expect(controller.getState().dice.map((die) => die.isSaved)).toEqual([
      false,
      true,
      false,
      false,
      false,
    ]);
    queueDice([6, 6, 6, 6, 6]);
    controller.roll();
    expect(controller.getState().dice.map((die) => die.value)).toEqual([6, 2, 6, 6, 6]);
  });

  it('un-saves a saved die when toggled again', () => {
    const controller = createController();
    controller.roll();
    controller.toggleDice(3);
    controller.toggleDice(3);
    expect(controller.getState().dice[3]?.isSaved).toBe(false);
  });

  it('is blocked after the third roll', () => {
    const controller = createController();
    controller.roll();
    controller.roll();
    controller.roll();
    controller.toggleDice(0);
    expect(controller.getState().dice[0]?.isSaved).toBe(false);
  });

  it('ignores an invalid index without notifying', () => {
    const controller = createController();
    const listener = vi.fn();
    controller.roll();
    controller.subscribe(listener);
    controller.toggleDice(5);
    controller.toggleDice(-1);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('GameController.recordCategory', () => {
  it('is ignored before the first roll', () => {
    const controller = createController();
    controller.recordCategory('chance');
    const state = controller.getState();
    expect(state.round).toBe(1);
    expect(state.categories.every((category) => !category.isFilled)).toBe(true);
  });

  it('shows the potential score of free categories after a roll', () => {
    const controller = createController();
    controller.roll();
    const byType = Object.fromEntries(
      controller.getState().categories.map((category) => [category.type, category]),
    );
    expect(byType['fours']).toMatchObject({ potentialScore: 20, canRecord: true, score: null });
    expect(byType['yahtzee']).toMatchObject({ potentialScore: 50, canRecord: true });
    expect(byType['aces']).toMatchObject({ potentialScore: 0, canRecord: true });
  });

  it('records the score, ends the turn and starts the next round', () => {
    const controller = createController();
    controller.roll();
    controller.roll();
    controller.recordCategory('fours');
    const state = controller.getState();
    expect(state.round).toBe(2);
    expect(state.rollCount).toBe(0);
    expect(state.totalScore).toBe(20);
    expect(state.canRoll).toBe(true);
    expect(state.canToggleDice).toBe(false);
    expect(state.canRecord).toBe(false);
    expect(state.categories.find((category) => category.type === 'fours')).toEqual({
      type: 'fours',
      score: 20,
      potentialScore: null,
      isFilled: true,
      canRecord: false,
    });
  });

  it('records zero as a filled category', () => {
    const controller = createController();
    controller.roll();
    controller.recordCategory('largeStraight');
    const category = controller.getState().categories.find((item) => item.type === 'largeStraight');
    expect(category).toMatchObject({ score: 0, isFilled: true });
  });

  it('unsaves the dice at the end of the turn and rolls them again next turn', () => {
    const controller = createController();
    queueDice([1, 2, 3, 4, 5]);
    controller.roll();
    controller.toggleDice(0);
    controller.toggleDice(1);
    controller.recordCategory('chance');
    expect(controller.getState().dice.every((die) => !die.isSaved)).toBe(true);
    queueDice([6, 6, 6, 6, 6]);
    controller.roll();
    expect(controller.getState().dice.map((die) => die.value)).toEqual([6, 6, 6, 6, 6]);
  });

  it('ignores a category that is already filled', () => {
    const controller = createController();
    controller.roll();
    controller.recordCategory('fours');
    queueDice([1, 1, 1, 1, 1]);
    controller.roll();
    controller.recordCategory('fours');
    const state = controller.getState();
    expect(state.round).toBe(2);
    expect(state.rollCount).toBe(1);
    expect(state.totalScore).toBe(20);
  });

  it('ignores an unknown category', () => {
    const controller = createController();
    const unknownCategory: string = 'bogus';
    controller.roll();
    controller.recordCategory(unknownCategory as CategoryType);
    expect(controller.getState().round).toBe(1);
    expect(controller.getState().rollCount).toBe(1);
  });
});

describe('GameController game over', () => {
  it('advances the round after each recorded category', () => {
    const controller = createController();
    const rounds = CATEGORY_TYPES.slice(0, -1).map((category) => {
      controller.roll();
      controller.recordCategory(category);
      return controller.getState().round;
    });
    expect(rounds).toEqual(Array.from({ length: TOTAL_ROUNDS - 1 }, (_, index) => index + 2));
  });

  it('finishes the game after the last round and locks every action', () => {
    const controller = createController();
    playFullGame(controller);
    const state = controller.getState();
    expect(state).toMatchObject({
      round: TOTAL_ROUNDS,
      rollCount: 0,
      isGameOver: true,
      canRoll: false,
      canToggleDice: false,
      canRecord: false,
      totalScore: ALL_FOURS_FULL_GAME_SCORE,
    });
    expect(state.categories.every((category) => category.isFilled && !category.canRecord)).toBe(
      true,
    );
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.roll();
    controller.toggleDice(0);
    controller.recordCategory('aces');
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('saves the final score to the storage', () => {
    const storage = createMemoryStorage();
    const controller = new GameController(storage);
    playFullGame(controller);
    expect(controller.getState().highScores).toEqual([ALL_FOURS_FULL_GAME_SCORE]);
    expect(storage.getItem(HIGH_SCORES_STORAGE_KEY)).toBe(
      JSON.stringify([ALL_FOURS_FULL_GAME_SCORE]),
    );
  });

  it('keeps only the best scores in descending order', () => {
    const stored = [300, 250, 200, 150, 140, 135, 132, 131, 129, 128];
    const controller = createController(stored);
    playFullGame(controller);
    const { highScores } = controller.getState();
    expect(highScores).toHaveLength(MAX_HIGH_SCORES);
    expect(highScores).toEqual([300, 250, 200, 150, 140, 135, 132, 131, 130, 129]);
  });

  it('survives a storage failure', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const controller = new GameController({
      getItem: () => null,
      setItem: () => {
        throw new Error('quota exceeded');
      },
    });
    playFullGame(controller);
    expect(controller.getState().isGameOver).toBe(true);
    expect(controller.getState().highScores).toEqual([ALL_FOURS_FULL_GAME_SCORE]);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('works without any storage', () => {
    const controller = new GameController(null);
    playFullGame(controller);
    expect(controller.getState().highScores).toEqual([ALL_FOURS_FULL_GAME_SCORE]);
  });
});

describe('GameController high scores loading', () => {
  it('ignores a corrupted storage value', () => {
    const storage = createMemoryStorage({ [HIGH_SCORES_STORAGE_KEY]: '{not json' });
    expect(new GameController(storage).getState().highScores).toEqual([]);
  });

  it('ignores a storage value that is not an array', () => {
    expect(createController({ best: 10 }).getState().highScores).toEqual([]);
  });

  it('drops non-numeric entries and sorts the rest', () => {
    expect(createController([5, 'x', null, 20, 1]).getState().highScores).toEqual([20, 5, 1]);
  });
});

describe('GameController.restart', () => {
  it('resets a game in progress and notifies subscribers', () => {
    const controller = createController();
    controller.roll();
    controller.toggleDice(0);
    controller.recordCategory('fours');
    const listener = vi.fn();
    controller.subscribe(listener);
    controller.restart();
    expect(listener).toHaveBeenCalledTimes(2);
    expect(controller.getState()).toMatchObject({
      round: 1,
      rollCount: 0,
      isGameOver: false,
      canRoll: true,
      canRecord: false,
      totalScore: 0,
    });
    expect(controller.getState().categories.every((category) => !category.isFilled)).toBe(true);
  });

  it('starts a new game after game over and keeps the high scores', () => {
    const controller = createController();
    playFullGame(controller);
    controller.restart();
    const state = controller.getState();
    expect(state).toMatchObject({ round: 1, isGameOver: false, canRoll: true, totalScore: 0 });
    expect(state.highScores).toEqual([ALL_FOURS_FULL_GAME_SCORE]);
  });
});
