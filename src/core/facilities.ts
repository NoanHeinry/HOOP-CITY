import type { BuildingId } from '../data/buildings';
import type { StatKey } from './players';

/**
 * Ce que la ville apporte à l'équipe : séances d'entraînement débloquées par les salles,
 * marques (boutiques et équipementier), avantage du terrain et soirs de match.
 */

// ---------- Séances d'entraînement ----------

export type Session = 'generale' | 'tir' | 'physique' | 'lecture';

export interface SessionDef {
  id: Session;
  name: string;
  /** Effet, en une ligne. */
  text: string;
  /** Points gagnés par caractéristique : 3 pour une séance ciblée, contre 2 au hasard pour la générale. */
  gains: Partial<Record<StatKey, number>>;
  /** Salle qui débloque la séance (aucune pour la générale). */
  building: BuildingId | null;
  /** Caractéristique qui gagne +1 de plus quand la salle a ★3. */
  star?: StatKey;
}

export const SESSIONS: SessionDef[] = [
  { id: 'generale', name: 'Générale', text: '+1 au point faible, +1 au hasard', gains: {}, building: null },
  { id: 'tir', name: 'Tir', text: '+3 Tir', gains: { tir: 3 }, building: 'shooting', star: 'tir' },
  { id: 'physique', name: 'Physique', text: '+2 Physique, +1 Rebond', gains: { physique: 2, rebond: 1 }, building: 'weights', star: 'physique' },
  { id: 'lecture', name: 'Lecture du jeu', text: '+1 Passe, +2 Défense', gains: { passe: 1, defense: 2 }, building: 'video', star: 'defense' },
];

export const isSession = (v: unknown): v is Session => SESSIONS.some((s) => s.id === v);

export function sessionDef(id: Session): SessionDef {
  return SESSIONS.find((s) => s.id === id)!;
}

/** Séance de plus par joueur et par saison avec un Centre de récupération. */
export const RECOVERY_EXTRA_SESSIONS = 1;
/** Salle vidéo : +1 de note quand ta tactique contre bien l'adversaire. */
export const VIDEO_TACTIC_BONUS = 1;

// ---------- Avantage du terrain ----------

/** Avantage du terrain de base (celui des clubs adverses aussi). */
export const BASE_HOME_EDGE = 3;
/** Avec une Arena dans la ville. */
export const ARENA_HOME_EDGE = 5;

// ---------- Marques ----------

export type BrandId = 'balls' | 'street' | 'sneakers' | 'retro';
export const BRANDS: BrandId[] = ['balls', 'street', 'sneakers', 'retro'];
export const isBrand = (v: unknown): v is BrandId => BRANDS.includes(v as BrandId);

/** Équipementier : ses boutiques gagnent +25 %, et l'équipe reçoit un avantage propre à la marque. */
export const SPONSOR_SHOP_BONUS = 0.25;
export const SPONSOR_PERK: Record<BrandId, string> = {
  balls: 'entraînement 20 % moins cher',
  street: '+20 % de fans par victoire',
  sneakers: '+1 de note à domicile',
  retro: 'primes de victoire +25 %',
};
export const SPONSOR_TRAINING_DISCOUNT = 0.8;
export const SPONSOR_WIN_FANS = 1.2;
export const SPONSOR_WIN_DOLLARS = 1.25;
export const SPONSOR_HOME_EDGE = 1;
/** Panier Percé ★3 : entraînement 10 % moins cher. */
export const BALLS_STAR_DISCOUNT = 0.9;

/** Bitume sur le Campus, Rétro 98 par titre gagné dans la ville (plafonné). */
export const STREET_CAMPUS_BONUS = 0.25;
export const RETRO_PER_TITLE = 0.05;
export const RETRO_MAX = 0.5;
/** ★3 : Bitume +50 % sur le Campus, Rétro 98 +10 % par titre (plafond +100 %). */
export const STREET_CAMPUS_STAR = 0.5;
export const RETRO_PER_TITLE_STAR = 0.1;
export const RETRO_MAX_STAR = 1;

// ---------- Soir de match ----------

/** Après une victoire à domicile, bars et boutiques rapportent plus jusqu'au match suivant. */
export const MATCH_NIGHT_BOOST = 1.5;
/** Semelle d'Or : les soirs de victoire, les fans s'arrachent les baskets. */
export const MATCH_NIGHT_SNEAKERS = 2;
/** Semelle d'Or ★3 : ×3. */
export const MATCH_NIGHT_SNEAKERS_STAR = 3;
