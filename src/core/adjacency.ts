import { BALANCE, districtAt, getBuilding, type BuildingId } from '../data/buildings';
import {
  MATCH_NIGHT_BOOST, MATCH_NIGHT_SNEAKERS, MATCH_NIGHT_SNEAKERS_STAR, RETRO_MAX, RETRO_MAX_STAR, RETRO_PER_TITLE, RETRO_PER_TITLE_STAR, SPONSOR_SHOP_BONUS,
  STREET_CAMPUS_BONUS, STREET_CAMPUS_STAR,
} from './facilities';

/** Emprise d'un bâtiment sur la carte (la même forme que Placement). */
export interface Footprint {
  buildingId: BuildingId;
  x: number;
  z: number;
  size: number;
  level?: number;
}

/** Ce qui, hors de la carte, change la production de certains bâtiments (effets des étoiles, album). */
export interface CityContext {
  /** Titres gagnés dans cette ville (Flagship ★3 : +5 % par titre). */
  titles?: number;
  /** Soir de match après une victoire à domicile (Food court ★3 : ×2). */
  matchNight?: boolean;
  /** Plus haute étoile atteinte par type de bâtiment (album) : ★4 = +5 % pour ce type. */
  album?: Partial<Record<BuildingId, number>>;
  /** Marque équipementier de l'équipe : ses boutiques +25 %. */
  sponsor?: BuildingId | null;
}

/** Nombre d'étoiles d'un bâtiment à ce niveau (0 à 4). */
export function starsOf(level = 1): number {
  let n = 0;
  for (const l of BALANCE.starLevels) if (level >= l) n++;
  return n;
}

/** Niveau du prochain palier d'étoile, ou null au-delà de ★4. */
export function nextStarLevel(level = 1): number | null {
  return BALANCE.starLevels.find((l) => l > level) ?? null;
}

/** Production d'un bâtiment selon son niveau : × niveau, et × 2 par étoile. */
export function levelMultiplier(level = 1): number {
  return level * Math.pow(2, starsOf(level));
}

/** Deux emprises se touchent par un côté (pas seulement par un coin). */
export function touches(a: Footprint, b: Footprint): boolean {
  const overlapX = a.x < b.x + b.size && b.x < a.x + a.size;
  const overlapZ = a.z < b.z + b.size && b.z < a.z + a.size;
  const sideX = a.x + a.size === b.x || b.x + b.size === a.x;
  const sideZ = a.z + a.size === b.z || b.z + b.size === a.z;
  return (sideX && overlapZ) || (sideZ && overlapX);
}

/** `b` est à une case ou moins de `a` (diagonales comprises), sans se chevaucher. */
export function within2(a: Footprint, b: Footprint): boolean {
  const gapX = Math.max(b.x - (a.x + a.size), a.x - (b.x + b.size));
  const gapZ = Math.max(b.z - (a.z + a.size), a.z - (b.z + b.size));
  return Math.max(gapX, gapZ) <= 1 && (gapX >= 0 || gapZ >= 0);
}

/** Le donneur `giver` atteint-il `self` ? Collé, ou à 2 cases à partir de ★3. */
export function reaches(giver: Footprint, self: Footprint): boolean {
  return touches(giver, self) || (BALANCE.starReach && starsOf(giver.level) >= 3 && within2(giver, self));
}

/** Bonus que donne un voisin de cette règle, selon ses étoiles (une gêne, négative, ne grandit pas). */
export function giverBonus(rule: number, giver: Footprint): number {
  return rule > 0 ? rule * (1 + BALANCE.starNeighborBoost * starsOf(giver.level)) : rule;
}

export interface NeighborBonus {
  /** Bonus total (0.25 = +25 %), gênes et ensemble complet compris. */
  bonus: number;
  /** Types de voisins qui le donnent (chaque type ne compte qu'une fois : le meilleur). */
  from: BuildingId[];
  /** Voisins qui gênent (bonus négatif). */
  nuisances: BuildingId[];
  /** Tous les voisins favorables sont là : + BALANCE.comboBonus. */
  combo: boolean;
}

/** Types de voisins favorables d'un bâtiment (ceux qui forment son ensemble complet). */
export function wantedNeighbors(id: BuildingId): BuildingId[] {
  const rules = getBuilding(id).neighbors ?? {};
  return (Object.keys(rules) as BuildingId[]).filter((k) => (rules[k] ?? 0) > 0);
}

/** Bonus de voisinage que reçoit `self` d'après les bâtiments qui l'atteignent. */
export function neighborBonus(self: Footprint, others: Iterable<Footprint>): NeighborBonus {
  const rules = getBuilding(self.buildingId).neighbors;
  if (!rules) return { bonus: 0, from: [], nuisances: [], combo: false };
  const best = new Map<BuildingId, number>();
  for (const o of others) {
    if (o === self) continue;
    const r = rules[o.buildingId];
    if (!r || !reaches(o, self)) continue;
    // Chaque voisin compte (BALANCE.stackNeighbors), sinon seulement le meilleur de chaque type.
    const b = giverBonus(r, o);
    const old = best.get(o.buildingId);
    if (BALANCE.stackNeighbors) best.set(o.buildingId, (old ?? 0) + b);
    else if (old === undefined || (r > 0 ? b > old : b < old)) best.set(o.buildingId, b);
  }
  let bonus = 0;
  const from: BuildingId[] = [];
  const nuisances: BuildingId[] = [];
  for (const [id, b] of best) {
    bonus += b;
    (b > 0 ? from : nuisances).push(id);
  }
  const wanted = wantedNeighbors(self.buildingId);
  const combo = wanted.length > 1 && wanted.every((id) => best.has(id));
  if (combo) bonus += BALANCE.comboBonus;
  return { bonus, from, nuisances, combo };
}

export interface BuildingOutput {
  dollarsPerSec: number;
  fansPerSec: number;
  /** Places de spectateurs (billetterie). */
  seats: number;
}

/** Multiplicateur propre au bâtiment : effets ★3 et album. */
function perkMultiplier(self: Footprint, ctx: CityContext): number {
  let m = 1;
  const stars = starsOf(self.level);
  if (stars >= 3 && self.buildingId === 'shop') m *= 1 + 0.05 * (ctx.titles ?? 0);
  if (stars >= 3 && self.buildingId === 'snack' && ctx.matchNight) m *= 2;
  if ((ctx.album?.[self.buildingId] ?? 0) >= 4) m *= 1.05;
  return m;
}

/** Bonus propres aux marques (Campus, titres, équipementier), qui s'ajoutent au voisinage ; plus forts à ★3. */
export function brandBonus(id: BuildingId, districtId: string | undefined, ctx: CityContext = {}, level = 1): number {
  const star = starsOf(level) >= 3;
  let bonus = 0;
  if (id === 'street' && districtId === 'campus') bonus += star ? STREET_CAMPUS_STAR : STREET_CAMPUS_BONUS;
  if (id === 'retro') bonus += star ? Math.min(RETRO_MAX_STAR, RETRO_PER_TITLE_STAR * (ctx.titles ?? 0)) : Math.min(RETRO_MAX, RETRO_PER_TITLE * (ctx.titles ?? 0));
  if (ctx.sponsor && ctx.sponsor === id) bonus += SPONSOR_SHOP_BONUS;
  return bonus;
}

/** Soir de match : ×1,5 pour les bars et les boutiques, ×2 pour Semelle d'Or (×3 à ★3). */
export function matchNightBoost(id: BuildingId, ctx: CityContext = {}, level = 1): number {
  if (!ctx.matchNight) return 1;
  if (id === 'sneakers') return starsOf(level) >= 3 ? MATCH_NIGHT_SNEAKERS_STAR : MATCH_NIGHT_SNEAKERS;
  return id === 'bar' || getBuilding(id).family === 'boutique' ? MATCH_NIGHT_BOOST : 1;
}

/**
 * Production d'un bâtiment posé, avant le multiplicateur global :
 * production de base × niveau × (1 + voisinage + bonus du quartier + bonus de marque) × effets × soir de match.
 */
export function outputOf(self: Footprint, others: Iterable<Footprint>, ctx: CityContext = {}): BuildingOutput {
  const def = getBuilding(self.buildingId);
  const near = neighborBonus(self, others).bonus;
  const district = districtAt(self.x, self.z);
  const brand = brandBonus(self.buildingId, district?.id, ctx, self.level);
  const lv = levelMultiplier(self.level) * perkMultiplier(self, ctx);
  const night = matchNightBoost(self.buildingId, ctx, self.level);
  return {
    dollarsPerSec: def.dollarsPerSec * lv * Math.max(0.25, 1 + near + brand + (district?.dollarsBonus ?? 0)) * night,
    fansPerSec: def.fansPerSec * lv * Math.max(0.25, 1 + near + brand + (district?.fansBonus ?? 0)),
    seats: (def.seats ?? 0) * levelMultiplier(self.level),
  };
}

const ctxKey = (c: CityContext) => `${c.titles ?? 0}|${c.matchNight ? 1 : 0}|${c.sponsor ?? ''}|${Object.values(c.album ?? {}).join(',')}`;

/** Production de base de toute la ville ; mémorisée tant que les bâtiments, leurs niveaux et le contexte ne changent pas. */
const memo = new WeakMap<readonly Footprint[], { length: number; levels: number; ctx: string; value: BuildingOutput }>();
export function cityOutput(placements: readonly Footprint[], ctx: CityContext = {}): BuildingOutput {
  const hit = memo.get(placements);
  let levels = 0;
  for (const p of placements) levels += p.level ?? 1;
  const key = ctxKey(ctx);
  if (hit && hit.length === placements.length && hit.levels === levels && hit.ctx === key) return hit.value;
  const value = { dollarsPerSec: 0, fansPerSec: 0, seats: BALANCE.baseSeats };
  for (const p of placements) {
    const o = outputOf(p, placements, ctx);
    value.dollarsPerSec += o.dollarsPerSec;
    value.fansPerSec += o.fansPerSec;
    value.seats += o.seats;
  }
  memo.set(placements, { length: placements.length, levels, ctx: key, value });
  return value;
}
