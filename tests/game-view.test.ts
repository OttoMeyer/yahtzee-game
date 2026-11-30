// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  GameController,
  HIGH_SCORES_STORAGE_KEY,
  MAX_ROLLS,
  TOTAL_ROUNDS,
} from '../src/game-controller';
import { GameView } from '../src/game-view';
import { CATEGORY_TYPES, type CategoryType, type HighScoreStorage } from '../src/types';

const PAGE_HTML = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
const ALL_FOURS_FULL_GAME_SCORE = 130;
const EMPTY_SCORE = '–';
const CATEGORY_LABELS = [
  'Aces',
  'Twos',
  'Threes',
  'Fours',
  'Fives',
  'Sixes',
  'Three of a Kind',
  'Four of a Kind',
  'Full House',
  'Small Straight',
  'Large Straight',
  'Yahtzee',
  'Chance',
];

function randomFor(value: number): number {
  return (value - 0.5) / 6;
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

function mount(initialScores?: number[]): { controller: GameController; view: GameView } {
  const initial: Record<string, string> =
    initialScores === undefined ? {} : { [HIGH_SCORES_STORAGE_KEY]: JSON.stringify(initialScores) };
  const controller = new GameController(createMemoryStorage(initial));
  document.documentElement.innerHTML = PAGE_HTML;
  return { controller, view: new GameView(controller, document.body) };
}

function query<T extends Element = HTMLElement>(selector: string, root: ParentNode = document): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
}

function queryAll<T extends Element = HTMLElement>(selector: string): T[] {
  return Array.from(document.querySelectorAll<T>(selector));
}

function getDice(): HTMLButtonElement[] {
  return queryAll<HTMLButtonElement>('.die');
}

function getDie(index: number): HTMLButtonElement {
  const die = getDice()[index];
  if (!die) throw new Error(`Missing die: ${index}`);
  return die;
}

function getCategoryRow(type: CategoryType): HTMLTableRowElement {
  const row = queryAll<HTMLTableRowElement>('.category')[CATEGORY_TYPES.indexOf(type)];
  if (!row) throw new Error(`Missing category row: ${type}`);
  return row;
}

function getCategoryButton(type: CategoryType): HTMLButtonElement {
  return query<HTMLButtonElement>('.category__button', getCategoryRow(type));
}

function getRollButton(): HTMLButtonElement {
  return query<HTMLButtonElement>('[data-roll]');
}

function getGameOverRestartButton(): HTMLButtonElement {
  return query<HTMLButtonElement>('[data-restart]', query('[data-game-over]'));
}

function getTotalScores(): Set<string | null> {
  return new Set(queryAll('[data-total-score]').map((element) => element.textContent));
}

function getHighScoreRows(): string[][] {
  return queryAll('[data-high-scores] tr').map((row) =>
    Array.from(row.children).map((cell) => cell.textContent ?? ''),
  );
}

function recordThroughUi(type: CategoryType): void {
  getRollButton().click();
  getCategoryButton(type).click();
}

function playFullGameThroughUi(): void {
  CATEGORY_TYPES.forEach((type) => recordThroughUi(type));
}

beforeEach(() => {
  vi.spyOn(Math, 'random').mockReturnValue(randomFor(4));
});

afterEach(() => {
  document.documentElement.innerHTML = '';
  vi.restoreAllMocks();
});

describe('GameView initial render', () => {
  it('builds five dice with nine pips each', () => {
    mount();
    const dice = getDice();
    expect(dice).toHaveLength(5);
    expect(dice.every((die) => die.querySelectorAll('.die__pip').length === 9)).toBe(true);
    expect(dice.map((die) => die.dataset.value)).toEqual(['4', '4', '4', '4', '4']);
    expect(getDie(0).getAttribute('aria-label')).toBe('Die 1: 4');
  });

  it('lists every category under the upper and lower sections', () => {
    mount();
    expect(queryAll('.table__section').map((row) => row.textContent)).toEqual([
      'Upper section',
      'Lower section',
    ]);
    expect(queryAll('.category__name').map((cell) => cell.textContent)).toEqual(CATEGORY_LABELS);
  });

  it('shows the game limits and an empty status', () => {
    mount();
    expect(query('[data-total-rounds]').textContent).toBe(String(TOTAL_ROUNDS));
    expect(query('[data-max-rolls]').textContent).toBe(String(MAX_ROLLS));
    expect(query('[data-round]').textContent).toBe('1');
    expect(query('[data-roll-count]').textContent).toBe('0');
    expect(getTotalScores()).toEqual(new Set(['0']));
  });

  it('starts with only the roll button enabled', () => {
    mount();
    expect(getRollButton().disabled).toBe(false);
    expect(getDice().every((die) => die.disabled)).toBe(true);
    CATEGORY_TYPES.forEach((type) => {
      const button = getCategoryButton(type);
      expect(button.disabled).toBe(true);
      expect(button.textContent).toBe(EMPTY_SCORE);
      expect(button.classList.contains('is-preview')).toBe(false);
    });
    expect(query('[data-game-over]').hidden).toBe(true);
    expect(query('[data-no-scores]').hidden).toBe(false);
  });
});

describe('GameView dice', () => {
  it('rolls the dice and previews the available scores', () => {
    mount();
    getRollButton().click();
    expect(query('[data-roll-count]').textContent).toBe('1');
    expect(getDice().every((die) => !die.disabled && die.classList.contains('is-rolling'))).toBe(
      true,
    );
    expect(getCategoryButton('fours').textContent).toBe('20');
    expect(getCategoryButton('yahtzee').textContent).toBe('50');
    expect(getCategoryButton('aces').textContent).toBe('0');
    expect(getCategoryButton('fours').classList.contains('is-preview')).toBe(true);
    expect(getCategoryButton('fours').disabled).toBe(false);
  });

  it('stops the rolling animation when it ends', () => {
    mount();
    getRollButton().click();
    getDie(0).dispatchEvent(new Event('animationend'));
    expect(getDie(0).classList.contains('is-rolling')).toBe(false);
    expect(getDice().filter((die) => die.classList.contains('is-rolling'))).toHaveLength(4);
  });

  it('holds a die on click and releases it on the next click', () => {
    mount();
    getRollButton().click();
    getDie(1).click();
    expect(getDie(1).classList.contains('is-saved')).toBe(true);
    expect(getDie(1).getAttribute('aria-pressed')).toBe('true');
    getDie(1).click();
    expect(getDie(1).classList.contains('is-saved')).toBe(false);
    expect(getDie(1).getAttribute('aria-pressed')).toBe('false');
  });

  it('keeps held dice unchanged and animates only the rolled ones', () => {
    mount();
    getRollButton().click();
    getDice().forEach((die) => die.dispatchEvent(new Event('animationend')));
    getDie(1).click();
    vi.mocked(Math.random).mockReturnValue(randomFor(1));
    getRollButton().click();
    expect(getDice().map((die) => die.dataset.value)).toEqual(['1', '4', '1', '1', '1']);
    expect(getDice().map((die) => die.classList.contains('is-rolling'))).toEqual([
      true,
      false,
      true,
      true,
      true,
    ]);
  });

  it('locks the dice and the roll button after the last roll', () => {
    mount();
    for (let roll = 0; roll < MAX_ROLLS; roll++) getRollButton().click();
    expect(query('[data-roll-count]').textContent).toBe(String(MAX_ROLLS));
    expect(getRollButton().disabled).toBe(true);
    expect(getDice().every((die) => die.disabled)).toBe(true);
    expect(getCategoryButton('chance').disabled).toBe(false);
  });
});

describe('GameView scorecard', () => {
  it('records the clicked category and moves to the next round', () => {
    mount();
    recordThroughUi('fours');
    expect(getCategoryRow('fours').classList.contains('is-filled')).toBe(true);
    expect(getCategoryButton('fours').disabled).toBe(true);
    expect(getCategoryButton('fours').textContent).toBe('20');
    expect(getCategoryButton('aces').disabled).toBe(true);
    expect(query('[data-round]').textContent).toBe('2');
    expect(query('[data-roll-count]').textContent).toBe('0');
    expect(getTotalScores()).toEqual(new Set(['20']));
  });

  it('keeps a recorded category locked in later rounds', () => {
    mount();
    recordThroughUi('fours');
    getRollButton().click();
    expect(getCategoryButton('fours').disabled).toBe(true);
    expect(getCategoryButton('fours').textContent).toBe('20');
    expect(getCategoryButton('fives').disabled).toBe(false);
  });
});

describe('GameView game over', () => {
  it('shows the final score and saves it to the high scores', () => {
    mount();
    playFullGameThroughUi();
    expect(query('[data-game-over]').hidden).toBe(false);
    expect(getTotalScores()).toEqual(new Set([String(ALL_FOURS_FULL_GAME_SCORE)]));
    expect(getHighScoreRows()).toEqual([['1', String(ALL_FOURS_FULL_GAME_SCORE)]]);
    expect(query('[data-no-scores]').hidden).toBe(true);
    expect(getRollButton().disabled).toBe(true);
    expect(document.activeElement).toBe(getGameOverRestartButton());
  });

  it('starts a new game from the game over panel', () => {
    mount();
    playFullGameThroughUi();
    getGameOverRestartButton().click();
    expect(query('[data-game-over]').hidden).toBe(true);
    expect(query('[data-round]').textContent).toBe('1');
    expect(getTotalScores()).toEqual(new Set(['0']));
    expect(queryAll('.category.is-filled')).toHaveLength(0);
    expect(getHighScoreRows()).toHaveLength(1);
    expect(document.activeElement).toBe(getRollButton());
  });

  it('restarts a game in progress from the header button', () => {
    mount();
    recordThroughUi('fours');
    query<HTMLButtonElement>('[data-restart]').click();
    expect(queryAll('.category.is-filled')).toHaveLength(0);
    expect(query('[data-round]').textContent).toBe('1');
  });
});

describe('GameView high scores', () => {
  it('renders stored scores in rank order', () => {
    mount([50, 120, 80]);
    expect(getHighScoreRows()).toEqual([
      ['1', '120'],
      ['2', '80'],
      ['3', '50'],
    ]);
    expect(query('[data-no-scores]').hidden).toBe(true);
  });
});

describe('GameView lifecycle', () => {
  it('stops rendering after destroy', () => {
    const { controller, view } = mount();
    view.destroy();
    controller.roll();
    expect(query('[data-roll-count]').textContent).toBe('0');
  });

  it('throws a descriptive error when the markup is incomplete', () => {
    const controller = new GameController(null);
    expect(() => new GameView(controller, document.createElement('div'))).toThrow('[data-round]');
  });
});
