import { BALANCE, getBuilding, type BuildingId } from '../data/buildings';
import { CityGrid, type Placement } from './grid';

export const GRID_SIZE = 10;

/** Tout ce qui doit être sauvegardé. */
export interface GameState {
  dollars: number;
  fans: number;
  /** Total de dollars gagnés depuis le début (pour les statistiques et le futur prestige). */
  totalDollars: number;
  placements: Placement[];
}

export type BuildResult = { ok: true; placement: Placement } | { ok: false; reason: 'locked' | 'money' | 'space' };

/** Prix du prochain exemplaire : prix de base × 1,15^(nombre déjà construit). */
export function costOf(id: BuildingId, owned: number): number {
  return Math.ceil(getBuilding(id).baseCost * Math.pow(BALANCE.costGrowth, owned));
}

export interface Rates {
  dollarsPerSec: number;
  fansPerSec: number;
}

/** Production par seconde : bâtiments + billetterie (chaque fan rapporte un peu d'argent). */
export function ratesOf(state: GameState): Rates {
  let dollarsPerSec = state.fans * BALANCE.dollarsPerFan;
  let fansPerSec = 0;
  for (const p of state.placements) {
    const def = getBuilding(p.buildingId);
    dollarsPerSec += def.dollarsPerSec;
    fansPerSec += def.fansPerSec;
  }
  return { dollarsPerSec, fansPerSec };
}

export function newGameState(): GameState {
  return { dollars: BALANCE.startDollars, fans: 0, totalDollars: 0, placements: [] };
}

/**
 * Le jeu sans affichage : état, règles d'achat et écoulement du temps.
 * Tout se teste sans navigateur (voir tests/).
 */
export class Game {
  readonly state: GameState;
  readonly grid: CityGrid;

  constructor(state: GameState = newGameState()) {
    this.state = state;
    this.grid = new CityGrid(GRID_SIZE, GRID_SIZE);
    // Reconstruit la grille à partir des bâtiments sauvegardés.
    const saved = state.placements;
    state.placements = [];
    for (const p of saved) {
      const placed = this.grid.place(p.buildingId, p.x, p.z, p.size, p.rotation);
      if (placed) state.placements.push(placed);
    }
  }

  owned(id: BuildingId): number {
    return this.state.placements.filter((p) => p.buildingId === id).length;
  }

  nextCost(id: BuildingId): number {
    return costOf(id, this.owned(id));
  }

  isUnlocked(id: BuildingId): boolean {
    return this.state.fans >= getBuilding(id).unlockFans || this.owned(id) > 0;
  }

  canAfford(id: BuildingId): boolean {
    return this.state.dollars >= this.nextCost(id);
  }

  build(id: BuildingId, x: number, z: number, rotation = 0): BuildResult {
    if (!this.isUnlocked(id)) return { ok: false, reason: 'locked' };
    const cost = this.nextCost(id);
    if (this.state.dollars < cost) return { ok: false, reason: 'money' };
    const placement = this.grid.place(id, x, z, getBuilding(id).size, rotation);
    if (!placement) return { ok: false, reason: 'space' };
    this.state.dollars -= cost;
    this.state.placements.push(placement);
    return { ok: true, placement };
  }

  /** Démolit et rembourse la moitié du prix payé pour le dernier exemplaire. */
  demolish(placementId: number): { placement: Placement; refund: number } | null {
    const placement = this.grid.remove(placementId);
    if (!placement) return null;
    this.state.placements = this.state.placements.filter((p) => p.id !== placementId);
    const refund = Math.floor(costOf(placement.buildingId, this.owned(placement.buildingId)) * BALANCE.refundRate);
    this.state.dollars += refund;
    return { placement, refund };
  }

  /** Fait avancer le temps de `dt` secondes. */
  tick(dt: number): void {
    const r = ratesOf(this.state);
    this.state.dollars += r.dollarsPerSec * dt;
    this.state.totalDollars += r.dollarsPerSec * dt;
    this.state.fans += r.fansPerSec * dt;
  }

  rates(): Rates {
    return ratesOf(this.state);
  }
}
