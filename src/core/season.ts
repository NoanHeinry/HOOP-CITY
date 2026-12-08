import names from '../data/names.json';
import { TIER_LEVEL } from './players';

export const LEAGUES = ['Ligue de quartier', 'Ligue régionale', 'Nationale B', 'Nationale A', 'Ligue Urbaine de Basket'];
export const TEAM_NAME = names.teamName;
/** Index 0 = l'équipe du joueur. */
export const ME = 0;

export interface Club {
  name: string;
  rating: number;
  wins: number;
  losses: number;
}

export interface MatchResult {
  home: number;
  away: number;
  homeScore: number;
  awayScore: number;
  stage: 'saison' | 'demi-finale' | 'finale';
}

export interface Season {
  number: number;
  tier: number;
  clubs: Club[];
  /** Matchs aller-retour : rounds[i] = paires [domicile, extérieur]. */
  rounds: [number, number][][];
  round: number;
  phase: 'saison' | 'playoffs' | 'terminée';
  /** Prochain match des playoffs pour l'équipe du joueur, s'il y en a un. */
  playoffOpponent: number | null;
  playoffStage: 'demi-finale' | 'finale' | null;
  champion: number | null;
  results: MatchResult[];
}

/** Calendrier « en cercle » : chaque équipe rencontre toutes les autres, à l'aller puis au retour. */
function roundRobin(n: number): [number, number][][] {
  const ids = Array.from({ length: n }, (_, i) => i);
  const rounds: [number, number][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [number, number][] = [];
    for (let i = 0; i < n / 2; i++) pairs.push(r % 2 === 0 ? [ids[i], ids[n - 1 - i]] : [ids[n - 1 - i], ids[i]]);
    rounds.push(pairs);
    ids.splice(1, 0, ids.pop()!);
  }
  return [...rounds, ...rounds.map((pairs) => pairs.map(([a, b]) => [b, a] as [number, number]))];
}

export function createSeason(rnd: () => number, number: number, tier: number, myRating: number): Season {
  const used = new Set<string>();
  const clubs: Club[] = [{ name: TEAM_NAME, rating: myRating, wins: 0, losses: 0 }];
  while (clubs.length < 8) {
    const name = `${names.nicknames[Math.floor(rnd() * names.nicknames.length)]} de ${names.cities[Math.floor(rnd() * names.cities.length)]}`;
    if (used.has(name)) continue;
    used.add(name);
    const rating = Math.round(TIER_LEVEL[tier] + (rnd() - 0.4) * 14);
    clubs.push({ name, rating, wins: 0, losses: 0 });
  }
  return { number, tier, clubs, rounds: roundRobin(8), round: 0, phase: 'saison', playoffOpponent: null, playoffStage: null, champion: null, results: [] };
}

/** Probabilité de victoire : 10 points d'écart ≈ 75 % de chances, +3 à domicile. */
export function winChance(rating: number, opponent: number, home: boolean): number {
  return 1 / (1 + Math.pow(10, (opponent - rating - (home ? 3 : -3)) / 16));
}

export function simulate(rnd: () => number, homeRating: number, awayRating: number): [number, number] {
  const homeWins = rnd() < winChance(homeRating, awayRating, true);
  const base = 88 + Math.floor(rnd() * 22);
  const margin = 1 + Math.floor(rnd() * 16);
  return homeWins ? [base + margin, base] : [base, base + margin];
}

export function standings(s: Season): number[] {
  return s.clubs
    .map((_, i) => i)
    .sort((a, b) => s.clubs[b].wins - s.clubs[a].wins || s.clubs[b].rating - s.clubs[a].rating);
}

/**
 * Joue la prochaine journée (ou le prochain match de playoffs) et renvoie le match de l'équipe du joueur.
 * `myRating` est la note actuelle de l'équipe du joueur.
 */
export function playNext(s: Season, rnd: () => number, myRating: number): MatchResult | null {
  s.clubs[ME].rating = myRating;
  if (s.phase === 'saison') {
    let mine: MatchResult | null = null;
    for (const [h, a] of s.rounds[s.round]) {
      const [hs, as] = simulate(rnd, s.clubs[h].rating, s.clubs[a].rating);
      const res: MatchResult = { home: h, away: a, homeScore: hs, awayScore: as, stage: 'saison' };
      s.clubs[hs > as ? h : a].wins++;
      s.clubs[hs > as ? a : h].losses++;
      if (h === ME || a === ME) {
        mine = res;
        s.results.push(res);
      }
    }
    s.round++;
    if (s.round >= s.rounds.length) startPlayoffs(s);
    return mine;
  }
  if (s.phase === 'playoffs' && s.playoffOpponent !== null && s.playoffStage) {
    const opp = s.playoffOpponent;
    const [hs, as] = simulate(rnd, myRating, s.clubs[opp].rating);
    const res: MatchResult = { home: ME, away: opp, homeScore: hs, awayScore: as, stage: s.playoffStage };
    s.results.push(res);
    const won = hs > as;
    if (s.playoffStage === 'demi-finale' && won) {
      // L'autre demi-finale se joue entre les 2 équipes restantes du top 4.
      const top = standings(s).slice(0, 4).filter((i) => i !== ME && i !== opp);
      const [a, b] = top;
      const [sa, sb] = simulate(rnd, s.clubs[a].rating, s.clubs[b].rating);
      s.playoffOpponent = sa > sb ? a : b;
      s.playoffStage = 'finale';
    } else {
      s.champion = won ? ME : opp;
      s.phase = 'terminée';
      s.playoffOpponent = null;
      s.playoffStage = null;
    }
    return res;
  }
  return null;
}

function startPlayoffs(s: Season): void {
  const order = standings(s);
  const rank = order.indexOf(ME);
  if (rank > 3) {
    // Éliminé : le champion est tiré entre les deux premiers.
    s.phase = 'terminée';
    s.champion = order[0];
    return;
  }
  s.phase = 'playoffs';
  s.playoffStage = 'demi-finale';
  s.playoffOpponent = order[3 - rank]; // 1er contre 4e, 2e contre 3e
}

export function myRank(s: Season): number {
  return standings(s).indexOf(ME) + 1;
}
