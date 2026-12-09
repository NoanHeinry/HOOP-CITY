import names from '../data/names.json';
import { generatePlayer, overall, TIER_LEVEL, type Player } from './players';
import { ME, standings, type Season } from './season';

/**
 * Draft annuelle : à la fin de chaque saison, les 8 clubs choisissent chacun un jeune joueur,
 * le moins bien classé en premier. Les jeunes sont moins forts que les titulaires,
 * mais progressent vite pendant leurs premières saisons (potentiel A+ à C).
 */

export const DRAFT_SECONDS = 90;
export const POOL_SIZE = 12;

export type Grade = 'A+' | 'A' | 'B' | 'C';
/** Progression par saison jusqu'à 24 ans, selon le potentiel. */
export const GRADE_GROWTH: Record<Grade, number> = { 'A+': 5, A: 4, B: 3, C: 2 };

export interface DraftClub {
  name: string;
  nick: string;
  abbr: string;
  color: string;
  /** Classement de la saison terminée (1 = premier). */
  rank: number;
}

export interface DraftPick {
  /** Numéro du choix (1 = premier choix). */
  no: number;
  club: number;
  /** Id du joueur choisi ; null = tour passé (effectif complet). */
  player: number | null;
}

export interface Draft {
  season: number;
  tier: number;
  clubs: DraftClub[];
  /** Ordre de passage : index des clubs, du premier au dernier choix. */
  order: number[];
  pool: Player[];
  /** Joueurs choisis (dans l'ordre), pour l'affichage des résultats. */
  drafted: Player[];
  picks: DraftPick[];
  /** Secondes avant le choix automatique de ton équipe. */
  timer: number;
  done: boolean;
}

const ORIGINS = ['Lycée de', 'Académie de', 'Université de', 'Club de', 'Centre de formation de'];

/** Note d'un jeune ; le Centre de formation de la ville fait sortir de meilleurs profils. */
function gradeOf(rnd: () => number, academy = false): Grade {
  const r = academy ? rnd() * 0.8 : rnd();
  return r < 0.1 ? 'A+' : r < 0.35 ? 'A' : r < 0.7 ? 'B' : 'C';
}

/** Les jeunes de la draft : 19 à 21 ans, un peu sous le niveau de la ligue, avec un potentiel. */
export function createDraft(s: Season, rnd: () => number, nextId: () => number, academy = false): Draft {
  const order = [...standings(s)].reverse();
  const level = TIER_LEVEL[s.tier] - 5;
  const pool: Player[] = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const p = generatePlayer(rnd, nextId(), level);
    const grade = gradeOf(rnd, academy);
    p.age = 19 + Math.floor(rnd() * 3);
    p.grade = grade;
    p.growth = GRADE_GROWTH[grade];
    p.origin = `${ORIGINS[Math.floor(rnd() * ORIGINS.length)]} ${names.cities[Math.floor(rnd() * names.cities.length)]}`;
    pool.push(p);
  }
  const ranks = standings(s);
  return {
    season: s.number,
    tier: s.tier,
    clubs: s.clubs.map((c, i) => ({ name: c.name, nick: c.nick, abbr: c.abbr, color: c.color, rank: ranks.indexOf(i) + 1 })),
    order,
    pool,
    drafted: [],
    picks: [],
    timer: DRAFT_SECONDS,
    done: false,
  };
}

/** Valeur d'un jeune aux yeux d'un club : niveau actuel et marge de progression. */
export function prospectValue(p: Player): number {
  return overall(p) + 2.5 * (p.growth ?? 2);
}

export function onTheClock(d: Draft): number | null {
  return d.done ? null : d.order[d.picks.length] ?? null;
}

export function myPickNumber(d: Draft): number {
  return d.order.indexOf(ME) + 1;
}

function take(d: Draft, club: number, p: Player | null): void {
  if (p) {
    d.pool.splice(d.pool.indexOf(p), 1);
    p.drafted = { season: d.season, pick: d.picks.length + 1 };
    d.drafted.push(p);
  }
  d.picks.push({ no: d.picks.length + 1, club, player: p?.id ?? null });
  if (d.picks.length >= d.order.length) d.done = true;
}

/** Les clubs adverses choisissent jusqu'à ton tour (ou jusqu'à la fin). */
export function runAiPicks(d: Draft, rnd: () => number): void {
  while (!d.done && onTheClock(d) !== ME) {
    const club = onTheClock(d)!;
    // Le meilleur jeune, avec un peu d'hésitation entre les trois premiers.
    const ranked = [...d.pool].sort((a, b) => prospectValue(b) - prospectValue(a));
    const p = ranked[Math.min(ranked.length - 1, Math.floor(rnd() * rnd() * 3))];
    take(d, club, p ?? null);
  }
}

/** Ton choix ; `null` = passer ton tour. Renvoie le joueur choisi. */
export function pickFor(d: Draft, playerId: number | null): Player | null {
  if (onTheClock(d) !== ME) return null;
  const p = playerId === null ? null : (d.pool.find((x) => x.id === playerId) ?? null);
  if (playerId !== null && !p) return null;
  take(d, ME, p);
  return p;
}

/** Choix automatique si tu n'as pas choisi à temps : le jeune le mieux noté. */
export function bestAvailable(d: Draft): Player | null {
  return [...d.pool].sort((a, b) => prospectValue(b) - prospectValue(a))[0] ?? null;
}

export function draftedBy(d: Draft, pick: DraftPick): Player | undefined {
  return pick.player === null ? undefined : d.drafted.find((p) => p.id === pick.player);
}
