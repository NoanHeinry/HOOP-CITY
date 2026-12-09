import { BALANCE, districtAt, getBuilding, type BuildingId } from '../data/buildings';
import { MATCH_NIGHT_BOOST, MATCH_NIGHT_SNEAKERS, RETRO_MAX, RETRO_PER_TITLE, SPONSOR_SHOP_BONUS, STREET_CAMPUS_BONUS } from './facilities';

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

/** Ce que la saison de l'équipe change à la production des boutiques. */
export interface CityContext {
  /** Soir de match (après une victoire à domicile) : bars et boutiques rapportent plus. */
  matchNight?: boolean;
  /** Marque équipementier de l'équipe : ses boutiques +25 %. */
  sponsor?: BuildingId | null;
  /** Titres gagnés dans cette ville (Rétro 98). */
  titles?: number;
}

/** Bonus propres aux marques (Campus, titres, équipementier), qui s'ajoutent au voisinage. */
export function brandBonus(id: BuildingId, districtId: string | undefined, ctx: CityContext = {}): number {
  let bonus = 0;
  if (id === 'street' && districtId === 'campus') bonus += STREET_CAMPUS_BONUS;
  if (id === 'retro') bonus += Math.min(RETRO_MAX, RETRO_PER_TITLE * (ctx.titles ?? 0));
  if (ctx.sponsor && ctx.sponsor === id) bonus += SPONSOR_SHOP_BONUS;
  return bonus;
}

/** Soir de match : ×1,5 pour les bars et les boutiques, ×2 pour Semelle d'Or. */
export function matchNightBoost(id: BuildingId, ctx: CityContext = {}): number {
  if (!ctx.matchNight) return 1;
  if (id === 'sneakers') return MATCH_NIGHT_SNEAKERS;
  return id === 'bar' || getBuilding(id).family === 'boutique' ? MATCH_NIGHT_BOOST : 1;
}

/**
 * Production d'un bâtiment posé, avant le multiplicateur global :
 * production de base × (1 + voisinage + bonus du quartier + bonus de marque) × soir de match.
 */
export function outputOf(self: Footprint, others: Iterable<Footprint>, ctx: CityContext = {}): BuildingOutput {
  const def = getBuilding(self.buildingId);
  const near = neighborBonus(self, others).bonus;
  const district = districtAt(self.x, self.z);
  const brand = brandBonus(self.buildingId, district?.id, ctx);
  const lv = levelMultiplier(self.level);
  const night = matchNightBoost(self.buildingId, ctx);
  return {
    dollarsPerSec: def.dollarsPerSec * lv * (1 + near + brand + (district?.dollarsBonus ?? 0)) * night,
    fansPerSec: def.fansPerSec * lv * (1 + near + brand + (district?.fansBonus ?? 0)),
  };
}

/** Production de base de toute la ville ; mémorisée tant que les bâtiments, leurs niveaux et le contexte ne changent pas. */
const memo = new WeakMap<readonly Footprint[], { length: number; levels: number; ctx: string; value: BuildingOutput }>();
export function cityOutput(placements: readonly Footprint[], ctx: CityContext = {}): BuildingOutput {
  const hit = memo.get(placements);
  let levels = 0;
  for (const p of placements) levels += p.level ?? 1;
  const key = `${ctx.matchNight ? 1 : 0}|${ctx.sponsor ?? ''}|${ctx.titles ?? 0}`;
  if (hit && hit.length === placements.length && hit.levels === levels && hit.ctx === key) return hit.value;
  const value = { dollarsPerSec: 0, fansPerSec: 0 };
  for (const p of placements) {
    const o = outputOf(p, placements, ctx);
    value.dollarsPerSec += o.dollarsPerSec;
    value.fansPerSec += o.fansPerSec;
  }
  memo.set(placements, { length: placements.length, levels, ctx: key, value });
  return value;
}
