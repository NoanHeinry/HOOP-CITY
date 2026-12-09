import data from './buildings.json';

export type BuildingId =
  | 'playground' | 'snack' | 'shop' | 'bar' | 'gym' | 'radio' | 'training' | 'arena' | 'tree'
  // Salles spécialisées (effet sur l'équipe)
  | 'shooting' | 'weights' | 'video' | 'recovery' | 'academy'
  // Boutiques de marques inventées
  | 'balls' | 'street' | 'sneakers' | 'retro';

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
  /** Hausse du prix à chaque exemplaire (sinon la valeur générale). */
  costGrowth?: number;
  /** Places de spectateurs (× multiplicateur de niveau) : seuls les fans assis paient la billetterie. */
  seats?: number;
  /** Bonus multiplicatif sur toute la production (0.08 = +8 %). */
  productionBonus?: number;
  /** Points ajoutés à la note de l'équipe. */
  teamRating?: number;
  /** Bonus de voisinage : +x de production si un bâtiment de ce type touche celui-ci (0.2 = +20 %). */
  neighbors?: Partial<Record<BuildingId, number>>;
  /** Famille dans le catalogue : salle d'entraînement ou boutique de marque. */
  family?: 'salle' | 'boutique';
  /** Boutique : type d'équipement vendu (« Baskets »...). */
  goods?: string;
  /** Boutique : avantage propre à la marque, en une phrase. */
  perk?: string;
  /** Salle : effet sur l'équipe, en une phrase (compte une seule fois, même avec plusieurs salles). */
  team?: string;
  /** Noms du bâtiment à chaque étoile (★1 à ★4). */
  evolutions?: string[];
  /** Effet spécial débloqué à ★3. */
  starPerk?: string;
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
  /** Places de base (tribunes du quartier) avant tout bâtiment. */
  baseSeats: data.baseSeats,
  startDollars: data.startDollars,
  /** Fans à gagner dans une ville pour 1 trophée (puis racine carrée). */
  prestigeFans: data.prestigeFans,
  /** Amélioration d'un bâtiment posé : prix de base × facteur × croissance^(niveau − 1). */
  upgradeCostFactor: data.upgradeCostFactor,
  upgradeGrowth: data.upgradeGrowth,
  /** La production double tous les N niveaux. */
  doubleEvery: data.doubleEvery,
  /** Niveaux d'amélioration permis par ligue (ligue 1 : 5, ligue 2 : 10…). */
  levelsPerTier: data.levelsPerTier,
  /** Niveaux des paliers d'étoiles (★1 à ★4) : chacun double la production et change le bâtiment. */
  starLevels: data.starLevels,
  /** Niveau max des bâtiments selon la ligue, puis + maxLevelPerTitle par titre dans la plus haute. */
  tierMaxLevel: data.tierMaxLevel,
  maxLevelPerTitle: data.maxLevelPerTitle,
  /** Le bonus donné à un voisin grandit de +50 % par étoile du donneur. */
  starNeighborBoost: data.starNeighborBoost,
  /** Ensemble complet : +50 % quand tous les voisins favorables d'un bâtiment sont là. */
  comboBonus: data.comboBonus,
  /** À ★3, le voisinage porte à 2 cases (sinon seulement les bâtiments collés). */
  stackNeighbors: (data as { stackNeighbors?: boolean }).stackNeighbors ?? false,
  starReach: (data as { starReach?: boolean }).starReach ?? false,
  /** Bonus global de chaque Monument (bâtiment ★4). */
  monumentBonus: data.monumentBonus,
  /** Prime à chaque nouvelle étoile : N secondes de la production du bâtiment. */
  inaugurationSeconds: data.inaugurationSeconds,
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

/** Nom affiché d'un bâtiment selon ses étoiles. */
export function evolutionName(id: BuildingId, stars: number): string {
  const def = getBuilding(id);
  return stars > 0 ? (def.evolutions?.[stars - 1] ?? def.name) : def.name;
}

/** Bâtiments qui ont des étoiles (tout sauf la décoration). */
export const STAR_BUILDINGS = () => BUILDINGS.filter((b) => b.evolutions?.length).map((b) => b.id);
