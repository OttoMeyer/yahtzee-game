import { Cube } from './cube';

export class CubeSet {
  public cubes: Array<Cube>;

  constructor() {
    this.cubes = Array.from({ length: 5 }, () => new Cube());
  }

  public roleDices(): Array<number> {
    this.cubes.forEach((cube) => cube.role());
    return this.getDiceValues();
  }

  public getDiceValues(): Array<number> {
    return this.cubes.map((cube) => cube.value);
  }

  public toggleSave(index: number): boolean {
    const cube = this.cubes[index];
    if (!cube) return false;
    cube.save = !cube.save;
    return true;
  }

  public resetSaves(): void {
    this.cubes.forEach((cube) => {
      cube.save = false;
    });
  }
}
