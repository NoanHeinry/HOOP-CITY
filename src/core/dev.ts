/**
 * Outils du menu développeur : tricher pour tester un ajout sans attendre.
 * Rien ici n'est accessible au joueur hors mode développeur (voir devEnabled dans src/ui/devMenu.ts).
 */
import { DISTRICTS } from '../data/buildings';
import { bestAvailable } from './draft';
import { MAX_ROSTER, ratesOf, TEAM_UNLOCK_FANS, type Game } from './game';
import { LEAGUES } from './season';

/** Production de la ville pendant `seconds` secondes, versée d'un coup (sans matchs). */
export function produce(game: Game, seconds: number): { dollars: number; fans: number } {
  const r = ratesOf(game.state);
  const dollars = r.dollarsPerSec * seconds;
  const fans = r.fansPerSec * seconds;
  game.devGrant(dollars, fans);
  return { dollars, fans };
}

/** Fonde l'équipe tout de suite (donne les fans qui manquent). */
export function foundTeam(game: Game): boolean {
  if (game.teamFounded()) return false;
  game.devGrant(0, Math.max(0, TEAM_UNLOCK_FANS - game.state.fans));
  return game.teamFounded();
}

export function addTrophies(game: Game, n: number): void {
  game.state.trophies += n;
  game.revision++;
}

/** Débloque tous les quartiers, sans condition ni prix. */
export function unlockDistricts(game: Game): number {
  let n = 0;
  for (const d of DISTRICTS) {
    if (game.state.districts.includes(d.id)) continue;
    game.state.districts.push(d.id);
    n++;
  }
  game.revision++;
  return n;
}

export function changeTier(game: Game, delta: number): string {
  game.devSetTier(game.state.tier + delta);
  return LEAGUES[game.state.tier];
}

/** Monte tous les bâtiments posés au niveau max de la ligue (l'argent est offert). Renvoie les niveaux gagnés. */
export function maxBuildings(game: Game): number {
  let levels = 0;
  for (const p of game.state.placements) {
    // On avance exactement le prix : les primes d'inauguration des étoiles restent acquises.
    game.state.dollars += game.levelUpToCost(p.id, game.maxLevel()).cost;
    levels += game.levelUpTo(p.id, game.maxLevel());
  }
  return levels;
}

/** Ballon d'or tout de suite sur un bâtiment au hasard. */
export function spawnBall(game: Game): boolean {
  const list = game.state.placements;
  if (!list.length) return false;
  const p = list[Math.floor(Math.random() * list.length)];
  game.state.ball = { x: p.x, z: p.z, ttl: 25 };
  game.revision++;
  return true;
}

export function frenzy(game: Game, seconds = 30): void {
  game.state.frenzy = (game.state.frenzy ?? 0) + seconds;
  game.revision++;
}

/** Plus d'attente : le repos entre deux matchs se termine (le match est prêt), le chrono de la draft aussi. */
export function skipWait(game: Game): void {
  game.state.nextMatchIn = Math.min(game.state.nextMatchIn, 0.05);
  if (game.state.draft && !game.state.draft.done) game.state.draft.timer = Math.min(game.state.draft.timer, 0.05);
  game.revision++;
}

/** Joue tous les matchs jusqu'à la fin de la saison (playoffs compris). Renvoie le nombre de matchs joués. */
export function finishSeason(game: Game): number {
  let n = 0;
  while (game.state.season && game.state.season.phase !== 'terminée' && n < 80) {
    game.playMatch();
    n++;
  }
  return n;
}

/** Finit la saison, valide les contrats, fait la draft (meilleur jeune dispo) et lance la saison suivante. */
export function nextSeason(game: Game): boolean {
  const s = game.state.season;
  if (!s) return false;
  const number = s.number;
  finishSeason(game);
  if (game.offseasonStep() === 'contracts') game.confirmContracts();
  const d = game.state.draft;
  if (d && !d.done) {
    const p = game.state.roster.length < MAX_ROSTER ? bestAvailable(d) : null;
    game.draftPick(p?.id ?? null);
  }
  if (!game.launchSeason()) for (let i = 0; i < 3 && game.state.season && game.state.season.number === number; i++) game.playMatch();
  return (game.state.season?.number ?? number) > number;
}

/** Les joueurs peuvent de nouveau s'entraîner cette saison. */
export function resetTrainings(game: Game): void {
  for (const p of game.state.roster) delete p.trained;
  game.revision++;
}
