import type { BuildingId } from '../data/buildings';

export interface Placement {
  id: number;
  buildingId: BuildingId;
  /** Case en haut à gauche de l'emprise. */
  x: number;
  z: number;
  size: number;
  /** Rotation en quarts de tour (0 à 3). */
  rotation: number;
  /** Niveau d'amélioration (1 si absent). */
  level?: number;
}

/**
 * Grille de la ville : logique pure, sans aucun affichage.
 * Elle sait seulement quelles cases sont occupées et par quel bâtiment.
 */
export class CityGrid {
  private readonly cells: (number | null)[];
  private readonly placements = new Map<number, Placement>();
  private nextId = 1;

  readonly width: number;
  readonly depth: number;
  /** Cases constructibles (quartier débloqué) ; par défaut, toute la grille. */
  private usable: (x: number, z: number) => boolean = () => true;

  constructor(width: number, depth: number) {
    this.width = width;
    this.depth = depth;
    this.cells = new Array(width * depth).fill(null);
  }

  /** Change les cases constructibles (déblocage d'un quartier). */
  setUsable(fn: (x: number, z: number) => boolean): void {
    this.usable = fn;
  }

  inBounds(x: number, z: number, size = 1): boolean {
    return x >= 0 && z >= 0 && x + size <= this.width && z + size <= this.depth;
  }

  canPlace(x: number, z: number, size: number): boolean {
    if (!this.inBounds(x, z, size)) return false;
    for (let dz = 0; dz < size; dz++) {
      for (let dx = 0; dx < size; dx++) {
        if (!this.usable(x + dx, z + dz)) return false;
        if (this.cells[(z + dz) * this.width + (x + dx)] !== null) return false;
      }
    }
    return true;
  }

  place(buildingId: BuildingId, x: number, z: number, size: number, rotation = 0): Placement | null {
    if (!this.canPlace(x, z, size)) return null;
    const placement: Placement = { id: this.nextId++, buildingId, x, z, size, rotation };
    this.placements.set(placement.id, placement);
    this.fill(placement, placement.id);
    return placement;
  }

  at(x: number, z: number): Placement | null {
    if (!this.inBounds(x, z)) return null;
    const id = this.cells[z * this.width + x];
    return id === null ? null : (this.placements.get(id) ?? null);
  }

  remove(id: number): Placement | null {
    const placement = this.placements.get(id);
    if (!placement) return null;
    this.fill(placement, null);
    this.placements.delete(id);
    return placement;
  }

  all(): Placement[] {
    return [...this.placements.values()];
  }

  get count(): number {
    return this.placements.size;
  }

  private fill(p: Placement, value: number | null): void {
    for (let dz = 0; dz < p.size; dz++) {
      for (let dx = 0; dx < p.size; dx++) {
        this.cells[(p.z + dz) * this.width + (p.x + dx)] = value;
      }
    }
  }
}
