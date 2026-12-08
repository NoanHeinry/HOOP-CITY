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
}

/** Réglages d'équilibrage : tout vient du JSON, pour équilibrer sans toucher au code. */
export const BALANCE = {
  costGrowth: data.costGrowth,
  refundRate: data.refundRate,
  dollarsPerFan: data.dollarsPerFan,
  startDollars: data.startDollars,
};

export const BUILDINGS = data.buildings as BuildingDef[];

export function getBuilding(id: BuildingId): BuildingDef {
  const def = BUILDINGS.find((b) => b.id === id);
  if (!def) throw new Error(`Bâtiment inconnu : ${id}`);
  return def;
}
