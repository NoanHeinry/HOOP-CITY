import { overall, TIER_LEVEL, type Player } from './players';

/**
 * Salaires et contrats.
 * Un salaire est une part des revenus en dollars de la ville (0,015 = 1,5 %), fixée pour la durée du contrat.
 * La masse salariale est retirée des revenus ; au-delà du plafond, chaque point coûte double (taxe de luxe).
 */

/** Plafond salarial : part des revenus de la ville. */
export const SALARY_CAP = 0.2;
/** Au-delà du plafond, chaque point de masse salariale coûte ce multiple. */
export const LUXURY_TAX = 2;
/** Part maximale des revenus que l'équipe peut coûter (taxe comprise). */
export const MAX_PAYROLL_COST = 0.9;
/** Salaire d'un joueur au niveau moyen de sa ligue. */
export const BASE_SHARE = 0.015;
/** Chaque point de note au-dessus du niveau de la ligue augmente le salaire de 9 %. */
export const SHARE_GROWTH = 1.09;
/** Contrat rookie : salaire fixe, 3 saisons. */
export const ROOKIE_SHARE = 0.008;
export const ROOKIE_YEARS = 3;
export const MAX_YEARS = 4;
/** Supplément demandé par saison d'écart avec la durée préférée du joueur. */
export const LENGTH_PREMIUM = 0.12;
/** Indemnité de départ : part du salaire restant à payer si l'on libère un joueur sous contrat. */
export const BUYOUT_RATE = 0.5;

const round4 = (v: number) => Math.round(v * 10000) / 10000;

/** Valeur du joueur sur le marché : dépend de sa note par rapport au niveau de la ligue. */
export function marketShare(p: Player, tier: number): number {
  const level = TIER_LEVEL[Math.max(0, Math.min(TIER_LEVEL.length - 1, tier))];
  return round4(Math.max(0.003, Math.min(0.08, BASE_SHARE * Math.pow(SHARE_GROWTH, overall(p) - level))));
}

/**
 * Durée que le joueur préfère : un jeune qui progresse parie sur lui (contrat court),
 * un vétéran cherche la sécurité (contrat long).
 */
export function preferredYears(p: Player): number {
  return p.age <= 24 ? 1 : p.age <= 27 ? 2 : p.age <= 30 ? 3 : 4;
}

/** Salaire demandé pour un contrat de `years` saisons. */
export function demand(p: Player, tier: number, years: number): number {
  return round4(marketShare(p, tier) * (1 + LENGTH_PREMIUM * Math.abs(years - preferredYears(p))));
}

/** Évolution attendue de la note par saison : + pour un jeune, − après 30 ans. */
export function trend(p: Player): number {
  const next = p.age + 1;
  return next <= 24 ? (p.growth ?? 2) : next <= 30 ? 0 : -2;
}

/** Signe un contrat : salaire et durée. */
export function setContract(p: Player, share: number, years: number, rookie = false): void {
  p.salary = round4(share);
  p.contract = Math.max(1, Math.min(MAX_YEARS, Math.round(years)));
  if (rookie) p.rookie = true;
  else delete p.rookie;
  delete p.decision;
}

/** Masse salariale (part des revenus). */
export function payroll(roster: Player[]): number {
  return round4(roster.reduce((s, p) => s + (p.salary ?? 0), 0));
}

/** Ce que coûte une masse salariale, taxe de luxe comprise (part des revenus). */
export function payrollCost(share: number, cap = SALARY_CAP): number {
  return Math.min(MAX_PAYROLL_COST, Math.min(share, cap) + LUXURY_TAX * Math.max(0, share - cap));
}
