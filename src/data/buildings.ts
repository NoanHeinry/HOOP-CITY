import data from './buildings.json';

export type BuildingId = 'playground' | 'snack' | 'shop' | 'bar' | 'gym' | 'radio' | 'training' | 'arena' | 'tree';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** Côté de l'emprise au sol, en cases (1 = 1 × 1, 2 = 2 × 2...). */
  size: number;
  description: string;
  /** Prix du premier exemplaire, en dollars. */
  baseCost: number;
  dollarsPerSec: number;
  fansPerSec: number;
  /** Nombre de fans à atteindre pour débloquer le bâtiment. */
  unlockFans: number;
  /** Bonus multiplicatif sur toute la production (0.08 = +8 %). */
  productionBonus?: number;
  /** Points ajoutés à la note de l'équipe. */
  teamRating?: number;
  /** Bonus de voisinage : +x de production si un bâtiment de ce type touche celui-ci (0.2 = +20 %). */
  neighbors?: Partial<Record<BuildingId, number>>;
}

export type DistrictId = 'centre' | 'port' | 'campus';

/** Quartier : un carré de cases sur la carte, à débloquer. */
export interface DistrictDef {
  id: DistrictId;
  name: string;
  description: string;
  /** Case en haut à gauche et côté, en cases (coordonnées de la carte entière). */
  x: number;
  z: number;
  size: number;
  /** Prix du déblocage, en dollars. */
  cost: number;
  /** Conditions : nombre de victoires, ligue atteinte (0 = ligue de quartier). */
  wins?: number;
  tier?: number;
  /** Bonus de production des bâtiments construits dans le quartier. */
  dollarsBonus?: number;
  fansBonus?: number;
}

/** Réglages d'équilibrage : tout vient du JSON, pour équilibrer sans toucher au code. */
export const BALANCE = {
  costGrowth: data.costGrowth,
  refundRate: data.refundRate,
  dollarsPerFan: data.dollarsPerFan,
  startDollars: data.startDollars,
  /** Côté de la carte entière, en cases (tous les quartiers tiennent dedans). */
  mapSize: data.mapSize,
};

export const BUILDINGS = data.buildings as BuildingDef[];

export function getBuilding(id: BuildingId): BuildingDef {
  const def = BUILDINGS.find((b) => b.id === id);
  if (!def) throw new Error(`Bâtiment inconnu : ${id}`);
  return def;
}

export const DISTRICTS = data.districts as DistrictDef[];

export function getDistrict(id: DistrictId): DistrictDef {
  const def = DISTRICTS.find((d) => d.id === id);
  if (!def) throw new Error(`Quartier inconnu : ${id}`);
  return def;
}

/** Quartier qui contient la case (x, z), ou null (eau entre les quartiers). */
export function districtAt(x: number, z: number): DistrictDef | null {
  return DISTRICTS.find((d) => x >= d.x && z >= d.z && x < d.x + d.size && z < d.z + d.size) ?? null;
}
