import { MAX_ROLLS, TOTAL_ROUNDS, type GameController } from './game-controller';
import {
  CATEGORY_TYPES,
  type CategoryState,
  type CategoryType,
  type UIState,
  type Unsubscribe,
} from './types';

const PIPS_PER_DIE = 9;
const EMPTY_SCORE = '–';

const CATEGORY_LABELS: Record<CategoryType, string> = {
  aces: 'Aces',
  twos: 'Twos',
  threes: 'Threes',
  fours: 'Fours',
  fives: 'Fives',
  sixes: 'Sixes',
  threeOfKind: 'Three of a Kind',
  fourOfKind: 'Four of a Kind',
  fullHouse: 'Full House',
  smallStraight: 'Small Straight',
  largeStraight: 'Large Straight',
  yahtzee: 'Yahtzee',
  chance: 'Chance',
};

const SECTIONS: ReadonlyArray<{ title: string; categories: readonly CategoryType[] }> = [
  { title: 'Upper section', categories: CATEGORY_TYPES.slice(0, 6) },
  { title: 'Lower section', categories: CATEGORY_TYPES.slice(6) },
];

interface CategoryElements {
  readonly row: HTMLTableRowElement;
  readonly button: HTMLButtonElement;
}

function queryRequired<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`GameView: element "${selector}" not found`);
  return element;
}

function queryAll<T extends Element>(root: ParentNode, selector: string): T[] {
  return Array.from(root.querySelectorAll<T>(selector));
}

function createElement<K extends keyof HTMLElementTagNameMap>(
  doc: Document,
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const element = doc.createElement(tag);
  if (className) element.className = className;
  return element;
}

function createDie(doc: Document, onToggle: () => void): HTMLButtonElement {
  const die = createElement(doc, 'button', 'die');
  die.type = 'button';
  die.append(...Array.from({ length: PIPS_PER_DIE }, () => createElement(doc, 'span', 'die__pip')));
  die.addEventListener('click', onToggle);
  die.addEventListener('animationend', () => die.classList.remove('is-rolling'));
  return die;
}

function createSectionRow(doc: Document, title: string): HTMLTableRowElement {
  const row = createElement(doc, 'tr', 'table__section');
  const heading = createElement(doc, 'th');
  heading.colSpan = 2;
  heading.textContent = title;
  row.append(heading);
  return row;
}

function createCategoryRow(
  doc: Document,
  type: CategoryType,
  onRecord: () => void,
): CategoryElements {
  const row = createElement(doc, 'tr', 'category');
  const name = createElement(doc, 'th', 'category__name');
  name.scope = 'row';
  name.textContent = CATEGORY_LABELS[type];
  const cell = createElement(doc, 'td', 'table__score');
  const button = createElement(doc, 'button', 'category__button');
  button.type = 'button';
  button.addEventListener('click', onRecord);
  cell.append(button);
  row.append(name, cell);
  return { row, button };
}

function createHighScoreRow(doc: Document, rank: number, score: number): HTMLTableRowElement {
  const row = createElement(doc, 'tr');
  const rankCell = createElement(doc, 'th');
  rankCell.scope = 'row';
  rankCell.textContent = String(rank);
  const scoreCell = createElement(doc, 'td', 'table__score');
  scoreCell.textContent = String(score);
  row.append(rankCell, scoreCell);
  return row;
}

export class GameView {
  private readonly doc: Document;
  private readonly roundElement: HTMLElement;
  private readonly rollCountElement: HTMLElement;
  private readonly totalScoreElements: HTMLElement[];
  private readonly rollButton: HTMLButtonElement;
  private readonly restartButtons: HTMLButtonElement[];
  private readonly highScoresBody: HTMLElement;
  private readonly noScoresMessage: HTMLElement;
  private readonly gameOverPanel: HTMLElement;
  private readonly gameOverRestartButton: HTMLButtonElement;
  private readonly diceElements: HTMLButtonElement[];
  private readonly categoryElements = new Map<CategoryType, CategoryElements>();
  private readonly unsubscribe: Unsubscribe;
  private lastRollCount = 0;

  constructor(controller: GameController, root: HTMLElement) {
    this.doc = root.ownerDocument;
    this.roundElement = queryRequired(root, '[data-round]');
    this.rollCountElement = queryRequired(root, '[data-roll-count]');
    this.totalScoreElements = queryAll(root, '[data-total-score]');
    this.rollButton = queryRequired(root, '[data-roll]');
    this.restartButtons = queryAll(root, '[data-restart]');
    this.highScoresBody = queryRequired(root, '[data-high-scores]');
    this.noScoresMessage = queryRequired(root, '[data-no-scores]');
    this.gameOverPanel = queryRequired(root, '[data-game-over]');
    this.gameOverRestartButton = queryRequired(this.gameOverPanel, '[data-restart]');
    queryRequired(root, '[data-total-rounds]').textContent = String(TOTAL_ROUNDS);
    queryRequired(root, '[data-max-rolls]').textContent = String(MAX_ROLLS);

    const diceCount = controller.getState().dice.length;
    this.diceElements = Array.from({ length: diceCount }, (_, index) =>
      createDie(this.doc, () => controller.toggleDice(index)),
    );
    queryRequired(root, '[data-dice]').replaceChildren(...this.diceElements);

    const categoriesBody = queryRequired(root, '[data-categories]');
    SECTIONS.forEach(({ title, categories }) => {
      categoriesBody.append(createSectionRow(this.doc, title));
      categories.forEach((type) => {
        const elements = createCategoryRow(this.doc, type, () => controller.recordCategory(type));
        this.categoryElements.set(type, elements);
        categoriesBody.append(elements.row);
      });
    });

    this.rollButton.addEventListener('click', () => controller.roll());
    this.restartButtons.forEach((button) =>
      button.addEventListener('click', () => controller.restart()),
    );

    this.unsubscribe = controller.subscribe((state) => this.render(state));
  }

  public destroy(): void {
    this.unsubscribe();
  }

  private render(state: UIState): void {
    this.roundElement.textContent = String(state.round);
    this.rollCountElement.textContent = String(state.rollCount);
    this.totalScoreElements.forEach((element) => {
      element.textContent = String(state.totalScore);
    });
    this.rollButton.disabled = !state.canRoll;
    this.renderDice(state);
    this.renderCategories(state.categories);
    this.renderHighScores(state.highScores);
    this.renderGameOver(state.isGameOver);
    this.lastRollCount = state.rollCount;
  }

  private renderDice(state: UIState): void {
    const isNewRoll = state.rollCount > this.lastRollCount;
    state.dice.forEach((die, index) => {
      const element = this.diceElements[index];
      if (!element) return;
      element.dataset.value = String(die.value);
      element.disabled = !state.canToggleDice;
      element.classList.toggle('is-saved', die.isSaved);
      element.setAttribute('aria-pressed', String(die.isSaved));
      element.setAttribute('aria-label', `Die ${index + 1}: ${die.value}`);
      if (isNewRoll && !die.isSaved) element.classList.add('is-rolling');
    });
  }

  private renderCategories(categories: readonly CategoryState[]): void {
    categories.forEach((category) => {
      const elements = this.categoryElements.get(category.type);
      if (!elements) return;
      const shownScore = category.score ?? category.potentialScore;
      const text = shownScore === null ? EMPTY_SCORE : String(shownScore);
      elements.row.classList.toggle('is-filled', category.isFilled);
      elements.button.classList.toggle('is-preview', category.potentialScore !== null);
      elements.button.disabled = !category.canRecord;
      elements.button.textContent = text;
      elements.button.setAttribute('aria-label', `${CATEGORY_LABELS[category.type]}: ${text}`);
    });
  }

  private renderHighScores(scores: readonly number[]): void {
    const rows = scores.map((score, index) => createHighScoreRow(this.doc, index + 1, score));
    this.highScoresBody.replaceChildren(...rows);
    this.noScoresMessage.hidden = scores.length > 0;
  }

  private renderGameOver(isGameOver: boolean): void {
    const wasGameOver = !this.gameOverPanel.hidden;
    this.gameOverPanel.hidden = !isGameOver;
    if (isGameOver && !wasGameOver) this.gameOverRestartButton.focus();
    if (!isGameOver && wasGameOver) this.rollButton.focus();
  }
}
