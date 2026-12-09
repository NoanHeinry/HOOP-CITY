import { BALANCE, districtAt, getBuilding, type BuildingId } from '../data/buildings';

/** Emprise d'un bâtiment sur la carte (la même forme que Placement). */
export interface Footprint {
  buildingId: BuildingId;
  x: number;
  z: number;
  size: number;
  level?: number;
}

/** Production d'un bâtiment selon son niveau : × niveau, et × 2 tous les 10 niveaux. */
export function levelMultiplier(level = 1): number {
  return level * Math.pow(2, Math.floor(level / BALANCE.doubleEvery));
}

/** Deux emprises se touchent par un côté (pas seulement par un coin). */
export function touches(a: Footprint, b: Footprint): boolean {
  const overlapX = a.x < b.x + b.size && b.x < a.x + a.size;
  const overlapZ = a.z < b.z + b.size && b.z < a.z + a.size;
  const sideX = a.x + a.size === b.x || b.x + b.size === a.x;
  const sideZ = a.z + a.size === b.z || b.z + b.size === a.z;
  return (sideX && overlapZ) || (sideZ && overlapX);
}

export interface NeighborBonus {
  /** Bonus total (0.25 = +25 %). */
  bonus: number;
  /** Types de voisins qui le donnent (chaque type ne compte qu'une fois). */
  from: BuildingId[];
}

/** Bonus de voisinage que reçoit `self` d'après les bâtiments qui le touchent. */
export function neighborBonus(self: Footprint, others: Iterable<Footprint>): NeighborBonus {
  const rules = getBuilding(self.buildingId).neighbors;
  const from: BuildingId[] = [];
  let bonus = 0;
  if (!rules) return { bonus, from };
  for (const o of others) {
    if (o === self || from.includes(o.buildingId)) continue;
    const b = rules[o.buildingId];
    if (b && touches(self, o)) {
      bonus += b;
      from.push(o.buildingId);
    }
  }
  return { bonus, from };
}

export interface BuildingOutput {
  dollarsPerSec: number;
  fansPerSec: number;
}

/**
 * Production d'un bâtiment posé, avant le multiplicateur global :
 * production de base × (1 + voisinage + bonus du quartier).
 */
export function outputOf(self: Footprint, others: Iterable<Footprint>): BuildingOutput {
  const def = getBuilding(self.buildingId);
  const near = neighborBonus(self, others).bonus;
  const district = districtAt(self.x, self.z);
  const lv = levelMultiplier(self.level);
  return {
    dollarsPerSec: def.dollarsPerSec * lv * (1 + near + (district?.dollarsBonus ?? 0)),
    fansPerSec: def.fansPerSec * lv * (1 + near + (district?.fansBonus ?? 0)),
  };
}

/** Production de base de toute la ville ; mémorisée tant que les bâtiments et leurs niveaux ne changent pas. */
const memo = new WeakMap<readonly Footprint[], { length: number; levels: number; value: BuildingOutput }>();
export function cityOutput(placements: readonly Footprint[]): BuildingOutput {
  const hit = memo.get(placements);
  let levels = 0;
  for (const p of placements) levels += p.level ?? 1;
  if (hit && hit.length === placements.length && hit.levels === levels) return hit.value;
  const value = { dollarsPerSec: 0, fansPerSec: 0 };
  for (const p of placements) {
    const o = outputOf(p, placements);
    value.dollarsPerSec += o.dollarsPerSec;
    value.fansPerSec += o.fansPerSec;
  }
  memo.set(placements, { length: placements.length, levels, value });
  return value;
}
