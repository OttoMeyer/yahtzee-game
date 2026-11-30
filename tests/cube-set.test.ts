import { afterEach, describe, it, expect, vi } from 'vitest';
import { CubeSet } from '../src/cube-set';

function randomFor(value: number): number {
  return (value - 0.5) / 6;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('CubeSet.toggleSave', () => {
  it('toggles the save flag of the chosen cube only', () => {
    const cubeSet = new CubeSet();
    expect(cubeSet.toggleSave(2)).toBe(true);
    expect(cubeSet.cubes.map((cube) => cube.save)).toEqual([false, false, true, false, false]);
    expect(cubeSet.toggleSave(2)).toBe(true);
    expect(cubeSet.cubes.map((cube) => cube.save)).toEqual([false, false, false, false, false]);
  });

  it.each([-1, 5, 1.5, Number.NaN])('ignores the invalid index %s', (index) => {
    const cubeSet = new CubeSet();
    expect(cubeSet.toggleSave(index)).toBe(false);
    expect(cubeSet.cubes.every((cube) => !cube.save)).toBe(true);
  });
});

describe('CubeSet.resetSaves', () => {
  it('unsaves every cube', () => {
    const cubeSet = new CubeSet();
    cubeSet.toggleSave(0);
    cubeSet.toggleSave(4);
    cubeSet.resetSaves();
    expect(cubeSet.cubes.every((cube) => !cube.save)).toBe(true);
  });
});

describe('CubeSet.roleDices', () => {
  it('keeps the values of saved cubes', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(randomFor(1));
    const cubeSet = new CubeSet();
    cubeSet.toggleSave(0);
    cubeSet.toggleSave(3);
    random.mockReturnValue(randomFor(6));
    expect(cubeSet.roleDices()).toEqual([1, 6, 6, 1, 6]);
  });
});
