import names from '../data/names.json';

export type Position = 'MEN' | 'ARR' | 'AIL' | 'AF' | 'PIV';
export type Rarity = 'commun' | 'rare' | 'épique' | 'légende';
export type StatKey = 'tir' | 'defense' | 'passe' | 'rebond' | 'physique';

export const POSITIONS: Position[] = ['MEN', 'ARR', 'AIL', 'AF', 'PIV'];
export const POSITION_NAMES: Record<Position, string> = { MEN: 'Meneur', ARR: 'Arrière', AIL: 'Ailier', AF: 'Ailier fort', PIV: 'Pivot' };
export const STAT_KEYS: StatKey[] = ['tir', 'defense', 'passe', 'rebond', 'physique'];

export interface Player {
  id: number;
  name: string;
  /** 'f' pour une joueuse ; absent pour un joueur (sauvegardes anciennes comprises). */
  gender?: 'f';
  position: Position;
  age: number;
  rarity: Rarity;
  trait: string | null;
  stats: Record<StatKey, number>;
  /** Jeunes de la draft : potentiel, progression par saison jusqu'à 24 ans, provenance. */
  grade?: 'A+' | 'A' | 'B' | 'C';
  growth?: number;
  origin?: string;
  drafted?: { season: number; pick: number };
  /** Séances d'entraînement faites cette saison (limitées par TRAININGS_PER_SEASON). */
  trained?: number;
  /** Salaire : part des revenus de la ville (0,015 = 1,5 %), fixée pour la durée du contrat. */
  salary?: number;
  /** Saisons de contrat restantes, celle en cours comprise (1 = dernière saison). */
  contract?: number;
  /** Contrat rookie (joueur drafté). */
  rookie?: boolean;
  /** Choix pour un contrat qui se termine : durée de la prolongation, 0 = libérer. */
  decision?: number;
}

/** Séances d'entraînement par joueur et par saison : la note monte au rythme des saisons, pas seulement de l'argent. */
export const TRAININGS_PER_SEASON = 5;

const RARITIES: { rarity: Rarity; chance: number; bonus: number }[] = [
  { rarity: 'légende', chance: 0.01, bonus: 20 },
  { rarity: 'épique', chance: 0.07, bonus: 12 },
  { rarity: 'rare', chance: 0.22, bonus: 6 },
  { rarity: 'commun', chance: 1, bonus: 0 },
];

const TRAITS: { name: string; stat: StatKey }[] = [
  { name: 'Sniper', stat: 'tir' },
  { name: 'Mur défensif', stat: 'defense' },
  { name: 'Meneur né', stat: 'passe' },
  { name: 'Roi du rebond', stat: 'rebond' },
  { name: 'Athlète', stat: 'physique' },
];

/** Profil de chaque poste : un meneur passe mieux, un pivot prend plus de rebonds… */
const PROFILE: Record<Position, Record<StatKey, number>> = {
  MEN: { tir: 2, defense: 0, passe: 8, rebond: -8, physique: -2 },
  ARR: { tir: 7, defense: 1, passe: 2, rebond: -6, physique: -2 },
  AIL: { tir: 3, defense: 3, passe: 0, rebond: -1, physique: 2 },
  AF: { tir: -2, defense: 3, passe: -3, rebond: 5, physique: 5 },
  PIV: { tir: -5, defense: 5, passe: -5, rebond: 9, physique: 7 },
};

/** Niveau moyen des joueurs selon la ligue (0 = ligue de quartier … 4 = ligue nationale). */
export const TIER_LEVEL = [38, 48, 58, 68, 78];

const clamp = (v: number) => Math.max(1, Math.min(99, Math.round(v)));
const pick = <T>(rnd: () => number, list: T[]): T => list[Math.floor(rnd() * list.length)];

export function overall(p: Player): number {
  const s = p.stats;
  return Math.round(s.tir * 0.3 + s.defense * 0.2 + s.passe * 0.15 + s.rebond * 0.15 + s.physique * 0.2);
}

export function generatePlayer(rnd: () => number, id: number, level: number, position?: Position): Player {
  const roll = rnd();
  const r = RARITIES.find((x) => roll < x.chance) ?? RARITIES[3];
  const pos = position ?? pick(rnd, POSITIONS);
  const trait = r.rarity === 'épique' || r.rarity === 'légende' ? pick(rnd, TRAITS) : null;
  const stats = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) {
    const spread = (rnd() + rnd() + rnd() - 1.5) * 10;
    stats[k] = clamp(level + r.bonus + PROFILE[pos][k] + spread + (trait?.stat === k ? 6 : 0));
  }
  // Ligue mixte : environ 3 joueurs sur 10 sont des joueuses (tiré de l'id, sans toucher à la suite aléatoire).
  const female = ((Math.imul(id, 2654435761) >>> 0) % 10) < 3;
  return {
    id,
    ...(female ? { gender: 'f' as const } : {}),
    name: `${pick(rnd, female ? names.firstNamesF : names.firstNames)} ${pick(rnd, names.lastNames)}`,
    position: pos,
    age: 19 + Math.floor(rnd() * 12),
    rarity: r.rarity,
    trait: trait?.name ?? null,
    stats,
  };
}

/** Les 5 titulaires : le meilleur joueur à chaque poste, puis les meilleurs restants. */
export function starters(roster: Player[], lineup: number[] = []): Player[] {
  // Composition choisie par le joueur, si elle est encore valable (5 joueurs toujours dans l'effectif).
  if (lineup.length === 5) {
    const picked = lineup.map((id) => roster.find((p) => p.id === id));
    if (picked.every(Boolean) && new Set(lineup).size === 5) return picked as Player[];
  }
  const sorted = [...roster].sort((a, b) => overall(b) - overall(a));
  const chosen: Player[] = [];
  for (const pos of POSITIONS) {
    const p = sorted.find((x) => x.position === pos && !chosen.includes(x));
    if (p) chosen.push(p);
  }
  for (const p of sorted) if (chosen.length < 5 && !chosen.includes(p)) chosen.push(p);
  return chosen;
}

/** Note de l'équipe : moyenne des titulaires, +3 si les 5 postes sont couverts. */
export function teamRating(roster: Player[], bonus = 0, lineup: number[] = []): number {
  const five = starters(roster, lineup);
  if (five.length === 0) return 0;
  const avg = five.reduce((sum, p) => sum + overall(p), 0) / 5;
  const balanced = new Set(five.map((p) => p.position)).size === 5 ? 3 : 0;
  return Math.round(avg + balanced + bonus);
}

/**
 * Une séance d'entraînement. Sans salle spécialisée (séance générale) : +1 au point faible et +1 au hasard
 * (`points` = 1 : seulement le point faible). Une séance ciblée donne ses points fixes (`gains`),
 * par exemple +3 Tir à la Salle de shoot.
 */
export function train(p: Player, rnd: () => number, gains: Partial<Record<StatKey, number>> = {}, points = 2): void {
  const focused = Object.entries(gains) as [StatKey, number][];
  if (focused.length) {
    for (const [k, v] of focused) p.stats[k] = clamp(p.stats[k] + v);
    return;
  }
  const weakest = STAT_KEYS.reduce((a, b) => (p.stats[a] <= p.stats[b] ? a : b));
  p.stats[weakest] = clamp(p.stats[weakest] + 1);
  if (points < 2) return;
  const other = pick(rnd, STAT_KEYS);
  p.stats[other] = clamp(p.stats[other] + 1);
}

/**
 * Vieillissement en fin de saison : les jeunes progressent, les plus de 31 ans déclinent.
 * Centre de récupération (1) : les vétérans déclinent deux fois moins ; à ★3 (2), plus du tout.
 * Centre de formation (1) : +1 de progression avant 24 ans ; à ★3 (2), +2.
 */
export function age(p: Player, rnd: () => number, care: { recovery?: boolean | number; academy?: boolean | number } = {}): void {
  p.age += 1;
  const recovery = Number(care.recovery ?? 0);
  const delta = p.age <= 24 ? (p.growth ?? 2) + Number(care.academy ?? 0) : p.age <= 30 ? 0 : recovery >= 2 ? 0 : recovery ? -1 : -2;
  if (delta === 0) return;
  for (const k of STAT_KEYS) if (rnd() < 0.6) p.stats[k] = clamp(p.stats[k] + delta);
}

/** Notes d'attaque et de défense des titulaires, et moyennes par caractéristique. */
export function teamProfile(five: Player[]): { off: number; def: number; stats: Record<StatKey, number> } {
  const stats = {} as Record<StatKey, number>;
  for (const k of STAT_KEYS) stats[k] = five.length ? Math.round(five.reduce((s, p) => s + p.stats[k], 0) / five.length) : 0;
  return {
    off: Math.round(stats.tir * 0.5 + stats.passe * 0.3 + stats.physique * 0.2),
    def: Math.round(stats.defense * 0.5 + stats.rebond * 0.3 + stats.physique * 0.2),
    stats,
  };
}
