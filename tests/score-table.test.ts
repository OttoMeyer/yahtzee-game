import { describe, it, expect } from 'vitest';
import { ScoreTable, getUnfilled, record } from '../src/score-table';

describe('record', () => {
  it('stores a positive score', () => {
    const table = new ScoreTable();
    record(table, { fours: 12 });
    expect(table.fours).toBe(12);
  });

  it('stores a zero score as a filled category', () => {
    const table = new ScoreTable();
    record(table, { yahtzee: 0 });
    expect(table.yahtzee).toBe(0);
    expect(getUnfilled(table)).not.toContain('yahtzee');
  });

  it('keeps categories absent from the score unfilled', () => {
    const table = new ScoreTable();
    record(table, { aces: 3 });
    expect(table.twos).toBeNull();
    expect(getUnfilled(table)).toHaveLength(12);
  });
});
