import { DEFAULT_IDENTITY, sanitizeIdentity, type TeamIdentity } from './identity';
import { BALANCE, DISTRICTS, districtAt, evolutionName, getBuilding, getDistrict, STAR_BUILDINGS, type BuildingId, type DistrictId } from '../data/buildings';
import {
  brandBonus, cityOutput, giverBonus, matchNightBoost, neighborBonus, nextStarLevel, outputOf, reaches, starsOf, type CityContext, type NeighborBonus,
} from './adjacency';
import {
  ARENA_HOME_EDGE, BALLS_STAR_DISCOUNT, BASE_HOME_EDGE, isSession, RECOVERY_EXTRA_SESSIONS, sessionDef, SESSIONS, SPONSOR_HOME_EDGE, SPONSOR_TRAINING_DISCOUNT,
  SPONSOR_WIN_DOLLARS, SPONSOR_WIN_FANS, VIDEO_TACTIC_BONUS, type BrandId, type Session,
} from './facilities';
import { formatNumber } from '../utils/format';
import { ACHIEVEMENT_BONUS, ACHIEVEMENTS } from './achievements';
import { createRandom } from '../utils/random';
import { CityGrid, type Placement } from './grid';
import { OBJECTIVES } from './objectives';
import { age, generatePlayer, overall, POSITIONS, starters, teamRating, TIER_LEVEL, train, TRAININGS_PER_SEASON, type Player, type StatKey } from './players';
import { emptyUpgrades, trophiesFor, UPGRADES, type UpgradeId, type Upgrades } from './prestige';
import { bestAvailable, createDraft, myPickNumber, pickFor, runAiPicks, type Draft } from './draft';
import { gameScore, playerOfGame, type BoxLine, type Lineup } from './match';
import { AWARD_NAMES, clubStyle, createSeason, LEAGUES, matchupEdge, ME, makeRoomFor, myClubInfo, myRank, nextFixture, playNext, winner, type AwardKind, type Club, type GameRecord, type Season, type Stage } from './season';
import { bestTactic, DEFAULT_TACTIC, sameTactic, tacticEdge as edgeOf, type Dim, type Style, type Tactic, type TacticEdge } from './tactics';
import { BUYOUT_RATE, demand, marketShare, MAX_YEARS, payroll, payrollCost, preferredYears, ROOKIE_SHARE, ROOKIE_YEARS, SALARY_CAP, setContract } from './contracts';

/** Côté de la carte entière, en cases (plusieurs quartiers séparés par l'eau). */
export const GRID_SIZE = BALANCE.mapSize;
/** Fans nécessaires pour fonder l'équipe. */
export const TEAM_UNLOCK_FANS = 100;
/** Repos des joueurs entre deux matchs (s) : le match suivant n'est prêt qu'après. */
export const MATCH_INTERVAL = 45;
export const MAX_ROSTER = 10;
/** Durée d'une saison (14 journées et 2 tours de playoffs), pour les indemnités de départ. */
export const SEASON_SECONDS = 16 * MATCH_INTERVAL;
export const OFFLINE_BASE_HOURS = 8;

/** Tout ce qui doit être sauvegardé. */
export interface GameState {
  dollars: number;
  fans: number;
  /** Dollars et fans gagnés dans cette ville (le prestige se calcule sur les fans). */
  totalDollars: number;
  totalFans: number;
  placements: Placement[];
  /** Quartiers débloqués (le centre-ville l'est toujours). */
  districts: DistrictId[];
  /** Graine du hasard : avance à chaque tirage, pour des parties rejouables à l'identique. */
  rng: number;
  nextPlayerId: number;
  roster: Player[];
  /** Titulaires choisis à la main (5 identifiants, du meneur au pivot) ; vide = choix automatique. */
  lineup: number[];
  freeAgents: Player[];
  /** Réglages tactiques de ton équipe. */
  tactic: Tactic;
  /** Marque équipementier de l'équipe (null = aucune) et saison où elle a été choisie. */
  sponsor: BrandId | null;
  sponsorSeason: number;
  season: Season | null;
  /** Draft de fin de saison (gardée après coup pour voir les résultats). */
  draft: Draft | null;
  tier: number;
  /** Titres gagnés dans la ligue la plus haute, dans cette ville : chacun relève le niveau max des bâtiments. */
  topTitles: number;
  nextMatchIn: number;
  /** Bonus de production temporaire gagné par les victoires (0,2 = +20 %). */
  hype: number;
  winStreak: number;
  trophies: number;
  /** Succès débloqués (ids), gardés après un déménagement. */
  achievements: string[];
  /** Temps de jeu actif total (s), gardé après un déménagement. */
  playTime: number;
  upgrades: Upgrades;
  relocations: number;
  objective: number;
  stats: { wins: number; losses: number; seasons: number; titles: number };
  /** Palmarès : un résumé par saison terminée (gardé après un déménagement). */
  history: SeasonSummary[];
  /** Records de la franchise sur un match. */
  records: Partial<Record<RecordKey, FranchiseRecord>>;
  /** Album des évolutions : plus haute étoile atteinte par type de bâtiment, gardé après un déménagement. */
  album?: Partial<Record<BuildingId, number>>;
  /** Soir de match : la dernière rencontre est une victoire à domicile (jusqu'au match suivant). */
  matchNight?: boolean;
  /** Ballon d'or posé sur la carte (case, secondes avant qu'il disparaisse), et délai avant le prochain. */
  ball?: { x: number; z: number; ttl: number } | null;
  ballIn?: number;
  /** Folie des fans : production × 2 pendant ces secondes (gagnée avec un ballon d'or). */
  frenzy?: number;
  /** Identité de la franchise (ville, nom, couleurs, logo) ; null tant que le joueur ne l'a pas créée. */
  identity: TeamIdentity | null;
  /** Matchs joués tout seuls (option débloquée par la première montée, voir autoUnlocked). */
  autoPlay?: boolean;
  /** Étapes de l'intersaison déjà faites une fois à la main : avant, le jeu attend le joueur, sans compte à rebours. */
  learned?: Learned;
  /** Saison dont les contrats ont été validés à la main. */
  contractsDone?: number;
}

/** Ce que le joueur a déjà appris (gardé après un déménagement). */
export interface Learned {
  contracts?: boolean;
  draft?: boolean;
  /** Première intersaison terminée : ensuite, les comptes à rebours reprennent. */
  offseason?: boolean;
}

/** Ce qui retient la nouvelle saison pendant l'intersaison. */
export type OffseasonStep = 'contracts' | 'draft' | 'launch';

/** Bonus d'un ballon d'or ramassé. */
export type BallReward = { kind: 'dollars'; amount: number } | { kind: 'fans'; amount: number } | { kind: 'frenzy'; seconds: number };

/** Délai entre deux ballons d'or (s) et durée de vie d'un ballon. */
export const BALL_MIN = 120;
export const BALL_MAX = 240;
export const BALL_TTL = 25;
export const FRENZY_SECONDS = 30;

/** Contexte des effets d'étoiles et de l'album pour le calcul de la production. */
export function contextOf(state: GameState): CityContext {
  return { titles: state.stats?.titles ?? 0, matchNight: !!state.matchNight, album: state.album, sponsor: state.sponsor ?? null };
}

/** Bonus global de l'album : +10 % par colonne complète (tous les bâtiments à ★1, puis ★2…). */
export function albumBonus(album: Partial<Record<BuildingId, number>> | undefined): number {
  if (!album) return 0;
  const ids = STAR_BUILDINGS();
  let cols = 0;
  for (let k = 1; k <= 4; k++) if (ids.every((id) => (album[id] ?? 0) >= k)) cols++;
  return 0.1 * cols;
}

export type RecordKey = 'pts' | 'reb' | 'ast' | 'tpm' | 'stl' | 'blk' | 'team' | 'margin';
export const RECORD_NAMES: Record<RecordKey, string> = {
  pts: 'Points',
  reb: 'Rebonds',
  ast: 'Passes décisives',
  tpm: 'Paniers à 3 points',
  stl: 'Interceptions',
  blk: 'Contres',
  team: "Points d'équipe",
  margin: 'Plus large victoire',
};
export interface FranchiseRecord {
  value: number;
  /** Joueur (ou score du match pour les records d'équipe). */
  name: string;
  season: number;
  vs: string;
}

export interface SeasonSummary {
  number: number;
  tier: number;
  wins: number;
  losses: number;
  rank: number;
  /** Jusqu'où tu es allé. */
  result: 'champion' | 'finale' | 'demi-finale' | 'saison';
  champion: { name: string; abbr: string; color: string; mine: boolean };
  /** Score de la finale, côté champion d'abord. */
  final: string | null;
  awards: { kind: AwardKind; name: string; abbr: string; color: string; mine: boolean; line: string }[];
  /** Ton meilleur joueur de la saison. */
  best: { name: string; line: string } | null;
  /** Ton choix de draft à la fin de cette saison. */
  pick?: { no: number; name: string; grade: string } | null;
}

/** Ce que la carte « après-match » affiche. */
export interface MatchReport {
  game: GameRecord;
  /** Index du détail dans la saison. */
  detail: number;
  season: number;
  home: boolean;
  won: boolean;
  opp: Pick<Club, 'name' | 'nick' | 'abbr' | 'color'>;
  /** Joueur du match, et s'il est de ton équipe. */
  potm: BoxLine;
  potmMine: boolean;
  /** Ton meilleur joueur si le joueur du match est adverse. */
  best: BoxLine;
}

export type GameEvent =
  | { kind: 'match'; report: MatchReport; rewardFans: number; rewardDollars: number }
  | { kind: 'season'; text: string }
  | { kind: 'draft'; text: string }
  | { kind: 'objective'; text: string; reward: number }
  | { kind: 'achievement'; id: string; name: string; text: string }
  | { kind: 'team'; text: string }
  /** Le prochain match est prêt et attend que le joueur le lance. */
  | { kind: 'ready'; text: string }
  | { kind: 'star'; text: string; placementId: number; buildingId: BuildingId; stars: number; name: string; dollars: number; fans: number; firstTime: boolean };

export type BuildResult = { ok: true; placement: Placement } | { ok: false; reason: 'locked' | 'money' | 'space' };

/** Ce que changerait un bâtiment posé ici : son propre bonus et celui qu'il donne à ses voisins. */
export interface PlacementPreview {
  self: NeighborBonus;
  /** Voisins qui lui donnent ce bonus. */
  sources: Placement[];
  /** Bonus du quartier (argent ou fans), 0 hors quartier. */
  district: { dollars: number; fans: number; name: string } | null;
  /** Voisins qui gagneraient un bonus grâce à lui. */
  boosts: { placement: Placement; bonus: number }[];
}

export interface DistrictStatus {
  unlocked: boolean;
  /** Conditions qui manquent encore (texte), argent compris. */
  missing: string[];
  canUnlock: boolean;
}

/** Prix du prochain exemplaire : prix de base × 1,15^(nombre déjà construit). */
export function costOf(id: BuildingId, owned: number): number {
  const def = getBuilding(id);
  return Math.ceil(def.baseCost * Math.pow(def.costGrowth ?? BALANCE.costGrowth, owned));
}

export interface Rates {
  /** Revenus nets : salaires des joueurs déduits. */
  dollarsPerSec: number;
  fansPerSec: number;
  multiplier: number;
  /** Revenus de la ville avant salaires. */
  grossPerSec: number;
  /** Masse salariale (part des revenus) et ce qu'elle coûte vraiment, taxe de luxe comprise. */
  payroll: number;
  payrollCost: number;
  /** Places de spectateurs, et billetterie (fans assis × prix, avant multiplicateur). */
  seats: number;
  ticketsPerSec: number;
}

/** Multiplicateur global : marketing (prestige) × radios × hype des victoires. */
export function multiplierOf(state: GameState): number {
  let radio = 0;
  let monuments = 0;
  for (const p of state.placements) {
    const stars = starsOf(p.level);
    // Radio : son bonus grandit de 25 % par étoile (8 % → 16 % à ★4).
    radio += (getBuilding(p.buildingId).productionBonus ?? 0) * (1 + 0.25 * stars);
    if (stars >= 4) monuments++;
  }
  return (
    (1 + 0.25 * state.upgrades.marketing) *
    (1 + radio) *
    (1 + state.hype) *
    (1 + ACHIEVEMENT_BONUS * (state.achievements?.length ?? 0)) *
    (1 + BALANCE.monumentBonus * monuments + albumBonus(state.album)) *
    (state.frenzy && state.frenzy > 0 ? 2 : 1)
  );
}

/**
 * Production par seconde : bâtiments (avec bonus de voisinage et de quartier)
 * + billetterie (chaque fan rapporte un peu d'argent), le tout × multiplicateur global.
 */
export function ratesOf(state: GameState): Rates {
  const city = cityOutput(state.placements, contextOf(state));
  // Billetterie : seuls les fans qui trouvent une place paient (playgrounds, bars, gymnases, arenas).
  const tickets = Math.min(state.fans, city.seats) * BALANCE.dollarsPerFan;
  const dollarsPerSec = tickets + city.dollarsPerSec;
  const multiplier = multiplierOf(state);
  const gross = dollarsPerSec * multiplier;
  // Les salaires ne comptent qu'une fois l'équipe fondée (la légende gardée attend sans être payée).
  const pay = state.season ? payroll(state.roster) : 0;
  const cost = payrollCost(pay);
  return { dollarsPerSec: gross * (1 - cost), fansPerSec: city.fansPerSec * multiplier, multiplier, grossPerSec: gross, payroll: pay, payrollCost: cost, seats: city.seats, ticketsPerSec: tickets };
}

export function newGameState(keep?: Pick<GameState, 'trophies' | 'upgrades' | 'relocations' | 'rng' | 'objective'> & Partial<Pick<GameState, 'history' | 'records' | 'achievements' | 'playTime' | 'album' | 'identity' | 'learned'>>): GameState {
  const upgrades = keep?.upgrades ?? emptyUpgrades();
  return {
    dollars: BALANCE.startDollars + 500 * upgrades.capital,
    fans: 0,
    totalDollars: 0,
    totalFans: 0,
    placements: [],
    districts: ['centre'],
    rng: keep?.rng ?? 20261208,
    nextPlayerId: 1,
    roster: [],
    lineup: [],
    freeAgents: [],
    tactic: { ...DEFAULT_TACTIC },
    sponsor: null,
    sponsorSeason: 0,
    season: null,
    draft: null,
    tier: 0,
    topTitles: 0,
    nextMatchIn: MATCH_INTERVAL,
    hype: 0,
    winStreak: 0,
    trophies: keep?.trophies ?? 0,
    achievements: keep?.achievements ?? [],
    playTime: keep?.playTime ?? 0,
    upgrades,
    relocations: keep?.relocations ?? 0,
    objective: keep?.objective ?? 0,
    stats: { wins: 0, losses: 0, seasons: 0, titles: 0 },
    history: keep?.history ?? [],
    records: keep?.records ?? {},
    album: keep?.album ?? {},
    matchNight: false,
    ball: null,
    ballIn: BALL_MIN,
    frenzy: 0,
    identity: keep?.identity ?? null,
    learned: keep?.learned ?? {},
  };
}

/**
 * Le jeu sans affichage : état, règles et écoulement du temps.
 * Tout se teste sans navigateur (voir tests/).
 */
export class Game {
  state: GameState;
  readonly grid: CityGrid;
  /** Événements à afficher (matchs, objectifs…) ; l'interface les vide. */
  readonly events: GameEvent[] = [];
  /** Augmente à chaque changement notable : l'interface ne redessine que dans ce cas. */
  revision = 0;

  constructor(state: GameState = newGameState()) {
    this.state = state;
    this.grid = new CityGrid(GRID_SIZE, GRID_SIZE);
    this.grid.setUsable((x, z) => this.isBuildable(x, z));
    // Reconstruit la grille à partir des bâtiments sauvegardés.
    const saved = state.placements;
    state.placements = [];
    for (const p of saved) {
      const placed = this.grid.place(p.buildingId, p.x, p.z, p.size, p.rotation);
      if (placed) {
        if (p.level && p.level > 1) placed.level = p.level;
        state.placements.push(placed);
      }
    }
    // Saison d'une ancienne version (sans statistiques ni effectifs adverses) : on la recommence.
    const s = state.season as Season | null;
    if (s && !Array.isArray(s.games)) state.season = createSeason(this.rnd(), s.number, s.tier, this.rating(), this.identity());
    // Partie d'avant les contrats : chaque joueur reçoit un contrat au prix du marché (1 à 3 saisons).
    if (state.season) for (const p of state.roster) if (p.salary === undefined) setContract(p, marketShare(p, state.tier), 1 + (Math.abs(p.id) % 3));
  }

  /** Nouveau tirage aléatoire reproductible. */
  private rnd(): () => number {
    this.state.rng = (this.state.rng + 0x9e3779b9) >>> 0;
    return createRandom(this.state.rng);
  }

  private changed(): void {
    this.revision++;
  }

  // ---------- Ville ----------

  owned(id: BuildingId): number {
    return this.state.placements.filter((p) => p.buildingId === id).length;
  }

  nextCost(id: BuildingId): number {
    return costOf(id, this.owned(id));
  }

  isUnlocked(id: BuildingId): boolean {
    return this.state.fans >= getBuilding(id).unlockFans || this.owned(id) > 0;
  }

  canAfford(id: BuildingId): boolean {
    return this.state.dollars >= this.nextCost(id);
  }

  build(id: BuildingId, x: number, z: number, rotation = 0): BuildResult {
    if (!this.isUnlocked(id)) return { ok: false, reason: 'locked' };
    const cost = this.nextCost(id);
    if (this.state.dollars < cost) return { ok: false, reason: 'money' };
    const first = this.owned(id) === 0;
    const placement = this.grid.place(id, x, z, getBuilding(id).size, rotation);
    if (!placement) return { ok: false, reason: 'space' };
    this.state.dollars -= cost;
    // Plan de Monument : le premier exemplaire d'un type déjà monté à ★4 arrive directement à ★1.
    if (first && this.hasPlan(id)) placement.level = Math.min(BALANCE.starLevels[0], this.maxLevel());
    this.state.placements.push(placement);
    this.changed();
    this.checkObjectives();
    return { ok: true, placement };
  }

  /** Niveau maximum des bâtiments : il monte avec la ligue (10, 25, 50, 75, 100) puis avec chaque titre dans la plus haute. */
  maxLevel(tier = this.state.tier): number {
    const t = BALANCE.tierMaxLevel;
    return t[Math.min(tier, t.length - 1)] + BALANCE.maxLevelPerTitle * (this.state.topTitles ?? 0);
  }

  /** Le joueur a le plan de Monument de ce bâtiment (★4 atteint dans une ville précédente ou celle-ci). */
  hasPlan(id: BuildingId): boolean {
    return (this.state.album?.[id] ?? 0) >= 4;
  }

  /** Prix d'un niveau à partir de `level` (sans vérifier le plafond). */
  levelPrice(id: BuildingId, level: number): number {
    return Math.ceil(getBuilding(id).baseCost * BALANCE.upgradeCostFactor * Math.pow(BALANCE.upgradeGrowth, level - 1));
  }

  /** Prix pour passer un bâtiment posé au niveau suivant (null : arbre ou niveau max de la ligue). */
  levelUpCost(placementId: number): number | null {
    const p = this.state.placements.find((x) => x.id === placementId);
    if (!p) return null;
    const def = getBuilding(p.buildingId);
    if (!def.evolutions || (p.level ?? 1) >= this.maxLevel()) return null;
    return this.levelPrice(p.buildingId, p.level ?? 1);
  }

  /** Niveaux achetables d'un coup jusqu'à `target` (plafonné par la ligue), et leur prix total. */
  levelUpToCost(placementId: number, target: number): { levels: number; cost: number } {
    const p = this.state.placements.find((x) => x.id === placementId);
    if (!p || !getBuilding(p.buildingId).evolutions) return { levels: 0, cost: 0 };
    const to = Math.min(target, this.maxLevel());
    let cost = 0;
    for (let l = p.level ?? 1; l < to; l++) cost += this.levelPrice(p.buildingId, l);
    return { levels: Math.max(0, to - (p.level ?? 1)), cost };
  }

  /** Cible du bouton « Jusqu'à ★ » : le prochain palier, ou le niveau max s'il vient avant. */
  nextStarTarget(placementId: number): number | null {
    const p = this.state.placements.find((x) => x.id === placementId);
    if (!p) return null;
    const next = nextStarLevel(p.level ?? 1);
    return Math.min(next ?? this.maxLevel(), this.maxLevel());
  }

  levelUp(placementId: number): boolean {
    return this.levelUpTo(placementId, (this.state.placements.find((x) => x.id === placementId)?.level ?? 1) + 1) > 0;
  }

  /**
   * Monte un bâtiment niveau par niveau jusqu'à `target`, tant que l'argent suit.
   * Chaque nouvelle étoile verse sa prime d'inauguration. Renvoie le nombre de niveaux gagnés.
   */
  levelUpTo(placementId: number, target: number): number {
    const p = this.state.placements.find((x) => x.id === placementId);
    if (!p) return 0;
    let gained = 0;
    while ((p.level ?? 1) < target) {
      const cost = this.levelUpCost(p.id);
      if (cost === null || this.state.dollars < cost) break;
      this.state.dollars -= cost;
      this.raise(p);
      gained++;
    }
    if (gained) {
      this.changed();
      this.checkObjectives();
    }
    return gained;
  }

  /** +1 niveau ; à chaque nouvelle étoile : prime, album, annonce. */
  private raise(p: Placement): void {
    const before = starsOf(p.level);
    p.level = (p.level ?? 1) + 1;
    const stars = starsOf(p.level);
    if (stars === before) return;
    const album = (this.state.album ??= {});
    const firstTime = (album[p.buildingId] ?? 0) < stars;
    if (firstTime) album[p.buildingId] = stars;
    const o = this.outputOf(p);
    const prime = Math.ceil(o.dollarsPerSec * BALANCE.inaugurationSeconds);
    const fans = Math.ceil(o.fansPerSec * BALANCE.inaugurationSeconds);
    this.gain(prime, fans);
    const name = evolutionName(p.buildingId, stars);
    const extra = fans ? ` et ${formatNumber(fans)} fans` : '';
    const text = `${'★'.repeat(stars)} ${getBuilding(p.buildingId).name} devient ${name} ! Prime d'inauguration : ${formatNumber(prime)} $${extra}.`;
    this.events.push({ kind: 'star', text, placementId: p.id, buildingId: p.buildingId, stars, name, dollars: prime, fans, firstTime });
  }

  /** Améliore d'un niveau tous les bâtiments de ce type, du moins cher au plus cher, tant que l'argent suit. */
  levelUpAll(id: BuildingId): { count: number; spent: number } {
    const list = this.state.placements
      .filter((p) => p.buildingId === id)
      .map((p) => ({ p, cost: this.levelUpCost(p.id) }))
      .filter((x): x is { p: Placement; cost: number } => x.cost !== null)
      .sort((a, b) => a.cost - b.cost);
    let count = 0;
    let spent = 0;
    for (const { p, cost } of list) {
      if (this.state.dollars < cost) break;
      this.state.dollars -= cost;
      this.raise(p);
      count++;
      spent += cost;
    }
    if (count) {
      this.changed();
      this.checkObjectives();
    }
    return { count, spent };
  }

  /** Bâtiments de ce type encore améliorables et prix total d'un niveau pour tous. */
  levelUpAllCost(id: BuildingId): { count: number; cost: number } {
    let count = 0;
    let cost = 0;
    for (const p of this.state.placements) {
      if (p.buildingId !== id) continue;
      const c = this.levelUpCost(p.id);
      if (c === null) continue;
      count++;
      cost += c;
    }
    return { count, cost };
  }

  /** Production actuelle d'un bâtiment posé (voisinage, quartier, niveau et multiplicateur global compris). */
  outputOf(p: Placement, level = p.level ?? 1): { dollarsPerSec: number; fansPerSec: number } {
    const o = outputOf({ ...p, level }, this.state.placements, contextOf(this.state));
    const m = multiplierOf(this.state);
    return { dollarsPerSec: o.dollarsPerSec * m, fansPerSec: o.fansPerSec * m };
  }

  /** Démolit et rembourse la moitié du prix payé pour le dernier exemplaire. */
  demolish(placementId: number): { placement: Placement; refund: number } | null {
    const placement = this.grid.remove(placementId);
    if (!placement) return null;
    this.state.placements = this.state.placements.filter((p) => p.id !== placementId);
    const refund = Math.floor(costOf(placement.buildingId, this.owned(placement.buildingId)) * BALANCE.refundRate);
    this.state.dollars += refund;
    this.changed();
    return { placement, refund };
  }

  rates(): Rates {
    return ratesOf(this.state);
  }

  /** La case appartient à un quartier débloqué. */
  isBuildable(x: number, z: number): boolean {
    const d = districtAt(x, z);
    return !!d && this.state.districts.includes(d.id);
  }

  /** Bonus propre à la marque d'une boutique posée (Campus, titres, équipementier), et l'effet du soir de match. */
  brandBonusOf(p: Placement): { bonus: number; night: number } {
    const ctx = contextOf(this.state);
    return { bonus: brandBonus(p.buildingId, districtAt(p.x, p.z)?.id, ctx, p.level), night: matchNightBoost(p.buildingId, ctx, p.level) };
  }

  /** Bonus de voisinage actuel d'un bâtiment posé. */
  bonusOf(p: Placement): NeighborBonus {
    return neighborBonus(p, this.state.placements);
  }

  /** Aperçu des bonus si on posait `id` à (x, z) : pour l'hologramme de placement. */
  preview(id: BuildingId, x: number, z: number): PlacementPreview {
    const size = getBuilding(id).size;
    const self = { buildingId: id, x, z, size };
    const d = districtAt(x, z);
    const boosts: PlacementPreview['boosts'] = [];
    const sources: Placement[] = [];
    const rules = getBuilding(id).neighbors ?? {};
    for (const p of this.state.placements) {
      if (rules[p.buildingId] && reaches(p, self) && !sources.some((q) => q.buildingId === p.buildingId)) sources.push(p);
      const rule = getBuilding(p.buildingId).neighbors?.[id];
      // Un bâtiment neuf n'a pas d'étoile : il ne donne qu'à ceux qu'il touche, et seulement s'ils n'ont pas déjà mieux.
      if (!rule || !reaches(self, p)) continue;
      const mine = giverBonus(rule, self);
      const have = this.state.placements.filter((q) => q.buildingId === id && q !== p && reaches(q, p)).reduce((m, q) => Math.max(m, giverBonus(rule, q)), 0);
      if (mine > have) boosts.push({ placement: p, bonus: mine - have });
    }
    return {
      self: neighborBonus(self, this.state.placements),
      sources,
      district: d && (d.dollarsBonus || d.fansBonus) ? { dollars: d.dollarsBonus ?? 0, fans: d.fansBonus ?? 0, name: d.name } : null,
      boosts,
    };
  }

  // ---------- Quartiers ----------

  districtStatus(id: DistrictId): DistrictStatus {
    const d = getDistrict(id);
    const unlocked = this.state.districts.includes(id);
    const missing: string[] = [];
    if (!unlocked) {
      if (d.wins && this.state.stats.wins < d.wins) missing.push(`${d.wins} victoires (${this.state.stats.wins}/${d.wins})`);
      if (d.tier && this.state.tier < d.tier) missing.push(`atteindre la ${LEAGUES[d.tier]}`);
      if (this.state.dollars < d.cost) missing.push(`${d.cost.toLocaleString('fr-FR')} $`);
    }
    return { unlocked, missing, canUnlock: !unlocked && missing.length === 0 };
  }

  unlockDistrict(id: DistrictId): boolean {
    if (!this.districtStatus(id).canUnlock) return false;
    this.state.dollars -= getDistrict(id).cost;
    this.state.districts.push(id);
    this.changed();
    this.checkObjectives();
    return true;
  }

  /** Quartiers dans l'ordre de la carte, avec leur état. */
  districts(): { def: (typeof DISTRICTS)[number]; status: DistrictStatus }[] {
    return DISTRICTS.map((def) => ({ def, status: this.districtStatus(def.id) }));
  }

  // ---------- Temps ----------

  /** Fait avancer le temps de `dt` secondes. */
  tick(dt: number): void {
    this.state.playTime = (this.state.playTime ?? 0) + dt;
    const r = ratesOf(this.state);
    this.gain(r.dollarsPerSec * dt, r.fansPerSec * dt);
    // La hype retombe doucement (-1 % de bonus toutes les 6 s).
    if (this.state.hype > 0) this.state.hype = Math.max(0, this.state.hype - dt / 600);
    if (this.state.frenzy && this.state.frenzy > 0) this.state.frenzy = Math.max(0, this.state.frenzy - dt);
    this.tickBall(dt);
    if (!this.teamFounded() && this.state.fans >= TEAM_UNLOCK_FANS) this.foundTeam();
    const d = this.state.draft;
    // La première draft n'a pas de compte à rebours : le jeu attend ton choix.
    if (d && !d.done && this.learned().draft) {
      d.timer -= dt;
      if (d.timer <= 0) this.autoDraft();
    }
    this.tickMatches(dt);
    this.checkObjectives();
    this.achievementClock += dt;
    if (this.achievementClock >= 1) {
      this.achievementClock = 0;
      this.checkAchievements();
    }
  }

  private achievementClock = 0;

  // ---------- Matchs lancés à la main ----------

  /**
   * Les joueurs se reposent MATCH_INTERVAL secondes, puis le match attend le joueur
   * (ou se joue tout seul si les matchs automatiques sont débloqués et activés).
   * Rien ne bouge tant que l'équipe n'a pas d'identité. Entre deux saisons, tout reste automatique.
   */
  private tickMatches(dt: number): void {
    const s = this.state.season;
    // Première intersaison guidée : le temps des matchs ne s'écoule pas, le joueur lance la saison.
    if (!s || this.state.identity === null || this.offseasonStep()) return;
    const wasResting = this.state.nextMatchIn > 0;
    this.state.nextMatchIn = Math.max(0, this.state.nextMatchIn - dt);
    if (this.state.nextMatchIn > 0) return;
    if (s.phase === 'terminée' || this.autoOn()) {
      this.playMatch();
      return;
    }
    if (wasResting) {
      const opp = this.nextOpponent();
      this.events.push({ kind: 'ready', text: opp ? `Match prêt contre les ${opp.nick}` : 'Match prêt' });
      this.changed();
    }
  }

  /** Les matchs automatiques se débloquent à la première montée de ligue (et restent après un déménagement). */
  autoUnlocked(): boolean {
    return this.state.tier > 0 || this.state.stats.titles > 0 || this.state.relocations > 0;
  }

  autoOn(): boolean {
    return !!this.state.autoPlay && this.autoUnlocked();
  }

  setAutoPlay(on: boolean): boolean {
    if (on && !this.autoUnlocked()) return false;
    this.state.autoPlay = on;
    this.changed();
    return true;
  }

  /** Pourquoi le prochain match ne peut pas encore se jouer (null = il est prêt). */
  matchBlocker(): 'team' | 'identity' | 'offseason' | 'draft' | 'rest' | null {
    const s = this.state.season;
    if (!s) return 'team';
    if (this.state.identity === null) return 'identity';
    if (this.draftOpen()) return 'draft';
    if (s.phase === 'terminée') return 'offseason';
    if (this.state.nextMatchIn > 0) return 'rest';
    return null;
  }

  matchReady(): boolean {
    return this.matchBlocker() === null;
  }

  /** Le joueur lance son match (depuis l'avant-match). */
  playNextMatch(): boolean {
    if (!this.matchReady()) return false;
    this.playMatch();
    return true;
  }

  // ---------- Ballons d'or ----------

  /** Fait apparaître un ballon d'or sur un bâtiment au hasard toutes les 2 à 4 minutes ; il reste 25 s. */
  private tickBall(dt: number): void {
    const st = this.state;
    if (st.ball) {
      st.ball.ttl -= dt;
      if (st.ball.ttl <= 0) {
        st.ball = null;
        this.changed();
      }
      return;
    }
    if (st.placements.length < 3) return;
    st.ballIn = (st.ballIn ?? BALL_MIN) - dt;
    if (st.ballIn > 0) return;
    const r = this.rnd();
    const p = st.placements[Math.floor(r() * st.placements.length)];
    st.ball = { x: p.x + Math.floor(r() * p.size), z: p.z + Math.floor(r() * p.size), ttl: BALL_TTL };
    st.ballIn = BALL_MIN + r() * (BALL_MAX - BALL_MIN);
    this.changed();
  }

  /** Ramasse le ballon d'or : 2 min de production, des fans, ou la folie des fans (× 2 pendant 30 s). */
  collectBall(): BallReward | null {
    const st = this.state;
    if (!st.ball) return null;
    st.ball = null;
    const r = this.rnd()();
    const rates = ratesOf({ ...st, frenzy: 0 });
    let reward: BallReward;
    if (r < 0.45) reward = { kind: 'dollars', amount: Math.ceil(Math.max(50, rates.dollarsPerSec * 120)) };
    else if (r < 0.75) reward = { kind: 'fans', amount: Math.ceil(Math.max(20, rates.fansPerSec * 180)) };
    else reward = { kind: 'frenzy', seconds: FRENZY_SECONDS };
    if (reward.kind === 'dollars') this.gain(reward.amount, 0);
    else if (reward.kind === 'fans') this.gain(0, reward.amount);
    else st.frenzy = (st.frenzy ?? 0) + reward.seconds;
    this.changed();
    return reward;
  }

  /** Débloque les succès atteints (vérifié une fois par seconde, et après un match). */
  checkAchievements(): void {
    const got = this.state.achievements;
    for (const a of ACHIEVEMENTS) {
      if (got.includes(a.id) || !a.check(this)) continue;
      got.push(a.id);
      this.events.push({ kind: 'achievement', id: a.id, name: a.name, text: a.text });
      this.changed();
    }
  }

  private gain(dollars: number, fans: number): void {
    this.state.dollars += dollars;
    this.state.totalDollars += dollars;
    this.state.fans += fans;
    this.state.totalFans += fans;
  }

  // ---------- Outils développeur (menu dev, voir src/core/dev.ts) ----------

  /** Ajoute de l'argent et des fans comme s'ils avaient été gagnés (compte pour le prestige). */
  devGrant(dollars: number, fans: number): void {
    this.gain(dollars, fans);
    if (!this.teamFounded() && this.state.fans >= TEAM_UNLOCK_FANS) this.foundTeam();
    this.changed();
  }

  /** Change de ligue tout de suite : la saison en cours repart de zéro dans la nouvelle ligue. */
  devSetTier(tier: number): void {
    this.state.tier = Math.max(0, Math.min(LEAGUES.length - 1, tier));
    const s = this.state.season;
    if (s) {
      this.state.season = createSeason(this.rnd(), s.number, this.state.tier, this.rating(), this.identity());
      this.state.draft = null;
      this.state.nextMatchIn = MATCH_INTERVAL;
    }
    this.changed();
  }

  /** Gains pendant l'absence : production normale, plafonnée (8 h + bonus), sans matchs. */
  applyOffline(seconds: number): { seconds: number; dollars: number; fans: number } {
    const cap = (OFFLINE_BASE_HOURS + 4 * this.state.upgrades.night) * 3600;
    const s = Math.max(0, Math.min(seconds, cap));
    const r = ratesOf({ ...this.state, hype: 0, matchNight: false });
    const dollars = r.dollarsPerSec * s;
    const fans = r.fansPerSec * s;
    this.gain(dollars, fans);
    this.changed();
    return { seconds: s, dollars, fans };
  }

  // ---------- Identité ----------

  /** Identité affichée (celle par défaut tant que le joueur n'a pas créé la sienne). */
  identity(): TeamIdentity {
    return this.state.identity ?? DEFAULT_IDENTITY;
  }

  /** Enregistre l'identité choisie dans l'éditeur ; la saison en cours prend le nouveau nom. */
  setIdentity(raw: TeamIdentity): void {
    const id = sanitizeIdentity(raw)!;
    const first = this.state.identity === null;
    this.state.identity = id;
    // Équipe tout juste créée : le premier match est prêt tout de suite.
    if (first && this.state.season && this.state.season.games.length === 0) this.state.nextMatchIn = 0;
    const info = myClubInfo(id);
    if (this.state.season) {
      Object.assign(this.state.season.clubs[ME], info);
      makeRoomFor(this.state.season, id);
    }
    if (this.state.draft) Object.assign(this.state.draft.clubs[ME], { name: info.name, nick: info.nick, abbr: info.abbr, color: info.color });
    this.changed();
  }

  // ---------- Équipe ----------

  /** L'équipe joue (une saison est en cours). Avant, l'effectif peut déjà contenir la légende gardée au déménagement. */
  teamFounded(): boolean {
    return this.state.season !== null;
  }

  private newPlayer(level: number, position?: (typeof POSITIONS)[number]): Player {
    return generatePlayer(this.rnd(), this.state.nextPlayerId++, level, position);
  }

  private foundTeam(): void {
    // La légende gardée au déménagement (bonus « Légende de la franchise ») rejoint les nouveaux.
    const founders = POSITIONS.map((pos) => this.newPlayer(TIER_LEVEL[0] - 4, pos));
    founders.forEach((p, i) => setContract(p, marketShare(p, 0), 1 + (i % 3)));
    for (const p of this.state.roster) if (p.salary === undefined) setContract(p, Math.min(0.04, marketShare(p, 0)), 2);
    this.state.roster = [...this.state.roster, ...founders];
    this.autoLineup();
    this.refreshFreeAgents();
    // Après un déménagement, la numérotation des saisons continue (palmarès commun).
    const last = this.state.history[this.state.history.length - 1];
    this.state.season = createSeason(this.rnd(), (last?.number ?? 0) + 1, this.state.tier, this.rating(), this.identity());
    this.state.nextMatchIn = MATCH_INTERVAL;
    // Sans identité (première ville), l'éditeur s'ouvre et le premier match attend qu'elle soit créée.
    if (this.state.identity) this.state.nextMatchIn = 0;
    this.events.push({ kind: 'team', text: `Ton équipe est fondée ! Ton premier match de ${LEAGUES[0]} est prêt : lance-le depuis la Franchise.` });
    this.changed();
  }

  refreshFreeAgents(): void {
    const level = TIER_LEVEL[this.state.tier] + 4 * this.state.upgrades.scouts;
    this.state.freeAgents = Array.from({ length: 4 }, () => this.newPlayer(level));
    this.changed();
  }

  trainingCenters(): number {
    return this.owned('training');
  }

  rating(): number {
    let bonus = 0;
    let academy = 0;
    for (const p of this.state.placements) {
      bonus += getBuilding(p.buildingId).teamRating ?? 0;
      // Académie (centre d'entraînement ★3) : +1 de plus, au-delà du plafond de 5.
      if (p.buildingId === 'training' && starsOf(p.level) >= 3) academy++;
    }
    return teamRating(this.state.roster, Math.min(bonus, 5) + Math.min(academy, 3), this.state.lineup);
  }

  trainCost(p: Player): number {
    const discount =
      Math.max(0.4, 1 - 0.15 * this.trainingCenters()) *
      (this.sponsorOf() === 'balls' ? SPONSOR_TRAINING_DISCOUNT : 1) *
      // Méga Panier Percé (★3) : 10 % de moins.
      (this.hasStar('balls', 3) ? BALLS_STAR_DISCOUNT : 1);
    // Plus cher en montant de ligue : l'argent y rentre aussi plus vite.
    return Math.ceil(15 * Math.pow(1.12, overall(p) - 30) * Math.pow(2, this.state.tier) * discount);
  }

  /** Séances par joueur et par saison : une de plus avec un Centre de récupération, une de plus avec un gymnase ★3. */
  trainingsPerSeason(): number {
    return TRAININGS_PER_SEASON + (this.has('recovery') ? RECOVERY_EXTRA_SESSIONS : 0) + (this.hasStar('gym', 3) ? 1 : 0);
  }

  /** Au moins un bâtiment de ce type a atteint ces étoiles dans la ville. */
  hasStar(id: BuildingId, stars: number): boolean {
    return this.state.placements.some((p) => p.buildingId === id && starsOf(p.level) >= stars);
  }

  /** Séances d'entraînement qui restent à ce joueur cette saison. */
  trainingsLeft(p: Player): number {
    return Math.max(0, this.trainingsPerSeason() - (p.trained ?? 0));
  }

  /** Séance débloquée par les salles de la ville (la générale l'est toujours). */
  sessionOpen(id: Session): boolean {
    const b = sessionDef(id).building;
    return b === null || this.has(b);
  }

  sessions(): { id: Session; open: boolean }[] {
    return SESSIONS.map((x) => ({ id: x.id, open: this.sessionOpen(x.id) }));
  }

  /** Points d'une séance : ceux de la salle, +1 sur sa caractéristique phare quand elle a ★3. */
  sessionGains(id: Session): Partial<Record<StatKey, number>> {
    const def = sessionDef(id);
    const gains = { ...def.gains };
    if (def.building && def.star && this.hasStar(def.building, 3)) gains[def.star] = (gains[def.star] ?? 0) + 1;
    return gains;
  }

  /** Niveau d'une salle pour l'équipe : 0 absente, 1 posée, 2 à ★3. */
  private care(id: BuildingId): number {
    return this.hasStar(id, 3) ? 2 : this.has(id) ? 1 : 0;
  }

  train(playerId: number, session: Session = 'generale'): boolean {
    const p = this.state.roster.find((x) => x.id === playerId);
    if (!p || this.trainingsLeft(p) === 0) return false;
    if (!isSession(session) || !this.sessionOpen(session)) return false;
    const cost = this.trainCost(p);
    if (this.state.dollars < cost) return false;
    this.state.dollars -= cost;
    p.trained = (p.trained ?? 0) + 1;
    train(p, this.rnd(), this.sessionGains(session));
    // Playground légendaire (★3) : les moins de 24 ans gagnent +1 de plus.
    if (p.age < 24 && this.hasStar('playground', 3)) train(p, this.rnd(), {}, 1);
    this.changed();
    return true;
  }

  // ---------- Ville et équipe ----------

  /** La ville compte au moins un bâtiment de ce type. */
  has(id: BuildingId): boolean {
    return this.state.placements.some((p) => p.buildingId === id);
  }

  /** Équipementier en vigueur : il faut garder au moins une boutique de la marque. */
  sponsorOf(): BrandId | null {
    const b = this.state.sponsor;
    return b && this.has(b) ? b : null;
  }

  /** On choisit l'équipementier une fois par saison (le premier choix est libre). */
  canChangeSponsor(): boolean {
    const n = this.state.season?.number ?? 0;
    return !this.state.sponsor || this.state.sponsorSeason !== n;
  }

  setSponsor(brand: BrandId | null): 'ok' | 'shop' | 'season' {
    if (brand === this.state.sponsor) return 'ok';
    if (brand && !this.has(brand)) return 'shop';
    if (!this.canChangeSponsor()) return 'season';
    this.state.sponsor = brand;
    this.state.sponsorSeason = this.state.season?.number ?? 0;
    this.changed();
    return 'ok';
  }

  /** Avantage du terrain de ton équipe : +3, +5 avec une Arena, +1 si Semelle d'Or t'équipe. */
  homeEdge(): number {
    return (this.has('arena') ? ARENA_HOME_EDGE : BASE_HOME_EDGE) + (this.sponsorOf() === 'sneakers' ? SPONSOR_HOME_EDGE : 0);
  }

  signCost(p: Player): number {
    return Math.ceil(20 * Math.pow(1.08, overall(p)) * Math.pow(2, this.state.tier));
  }

  /** Durée et salaire proposés à un agent libre : sa durée préférée, au prix du marché. */
  offer(p: Player, years = preferredYears(p)): { years: number; share: number } {
    return { years, share: demand(p, this.state.tier, years) };
  }

  /** Place sous le plafond pour signer un agent libre (au-delà, seuls les rookies de la draft peuvent arriver). */
  capRoom(): number {
    return SALARY_CAP - this.payroll();
  }

  sign(playerId: number, years?: number): 'ok' | 'money' | 'full' | 'missing' | 'cap' {
    const i = this.state.freeAgents.findIndex((x) => x.id === playerId);
    if (i < 0) return 'missing';
    if (this.state.roster.length >= MAX_ROSTER) return 'full';
    const p = this.state.freeAgents[i];
    if (this.offer(p, years).share > this.capRoom() + 1e-9) return 'cap';
    const cost = this.signCost(p);
    if (this.state.dollars < cost) return 'money';
    this.state.dollars -= cost;
    this.state.freeAgents.splice(i, 1);
    const o = this.offer(p, years);
    setContract(p, o.share, o.years);
    this.state.roster.push(p);
    this.changed();
    return 'ok';
  }

  /** Les 5 titulaires actuels, dans l'ordre des postes. */
  starters(): Player[] {
    return starters(this.state.roster, this.state.lineup);
  }

  /**
   * Échange deux joueurs : un remplaçant prend la place d'un titulaire,
   * ou deux titulaires échangent leurs postes.
   */
  swap(a: number, b: number): boolean {
    const ids = this.starters().map((p) => p.id);
    const ia = ids.indexOf(a);
    const ib = ids.indexOf(b);
    if (a === b || (ia < 0 && ib < 0) || !this.state.roster.some((p) => p.id === a) || !this.state.roster.some((p) => p.id === b)) return false;
    if (ia >= 0 && ib >= 0) [ids[ia], ids[ib]] = [ids[ib], ids[ia]];
    else if (ia >= 0) ids[ia] = b;
    else ids[ib] = a;
    this.state.lineup = ids;
    this.changed();
    return true;
  }

  /** Revient à la composition automatique (le meilleur à chaque poste). */
  autoLineup(): void {
    this.state.lineup = [];
    this.changed();
  }

  /** Indemnité pour libérer un joueur sous contrat : la moitié du salaire qu'il reste à lui verser. */
  releaseCost(p: Player): number {
    if (!this.state.season || p.salary === undefined) return 0;
    const s = this.state.season;
    // Saison finie : seuls les contrats qui continuent comptent.
    const seasons = s.phase === 'terminée' ? (p.contract ?? 1) - 1 : (p.contract ?? 1) - (s.games.length ? 0.5 : 0);
    return Math.ceil(BUYOUT_RATE * p.salary * this.rates().grossPerSec * SEASON_SECONDS * Math.max(0, seasons));
  }

  release(playerId: number): boolean {
    if (this.state.roster.length <= 5) return false;
    const p = this.state.roster.find((x) => x.id === playerId);
    if (!p) return false;
    const cost = this.releaseCost(p);
    if (this.state.dollars < cost) return false;
    this.state.dollars -= cost;
    this.state.roster = this.state.roster.filter((x) => x.id !== playerId);
    this.changed();
    return true;
  }

  // ---------- Salaires et contrats ----------

  /** Masse salariale actuelle (part des revenus). */
  payroll(): number {
    return payroll(this.state.roster);
  }

  salaryCap(): number {
    return SALARY_CAP;
  }

  /** Ce que coûte un salaire, en dollars par minute, avec les revenus actuels de la ville. */
  perMinute(share: number): number {
    return share * this.rates().grossPerSec * 60;
  }

  /** Ligue de la saison prochaine (montée si l'équipe vient d'être championne). */
  nextTier(): number {
    const s = this.state.season;
    const up = s?.phase === 'terminée' && s.champion === ME && this.state.tier < LEAGUES.length - 1;
    return this.state.tier + (up ? 1 : 0);
  }

  /** Joueurs dans la dernière saison de leur contrat. */
  expiring(): Player[] {
    return this.state.roster.filter((p) => (p.contract ?? 1) <= 1);
  }

  /** Les contrats qui se terminent se décident entre la fin de la saison et la suivante. */
  contractsOpen(): boolean {
    return this.state.season?.phase === 'terminée' && this.expiring().length > 0;
  }

  /** Salaire demandé pour prolonger de `years` saisons (au niveau de la ligue de la saison prochaine). */
  renewalDemand(p: Player, years = preferredYears(p)): number {
    return demand(p, this.nextTier(), years);
  }

  /** Choix pour un contrat qui se termine : prolonger `years` saisons, ou 0 pour libérer (gratuit). */
  setDecision(playerId: number, years: number): boolean {
    const p = this.state.roster.find((x) => x.id === playerId);
    if (!p || (p.contract ?? 1) > 1 || years < 0 || years > MAX_YEARS) return false;
    if (years === 0) {
      const staying = this.state.roster.filter((x) => x !== p && x.decision !== 0).length;
      if (staying < 5) return false;
    }
    p.decision = Math.round(years);
    this.changed();
    return true;
  }

  /** Masse salariale de la saison prochaine, d'après les choix faits (sans choix : prolongation à la demande du joueur). */
  nextPayroll(): number {
    let total = 0;
    for (const p of this.state.roster) {
      if ((p.contract ?? 1) > 1) total += p.salary ?? 0;
      else if (p.decision !== 0) total += this.renewalDemand(p, p.decision || preferredYears(p));
    }
    return total;
  }

  /** Fin de saison : les contrats avancent d'une saison, ceux qui se terminent sont prolongés ou libérés. */
  private settleContracts(): void {
    let renewed = 0;
    let released = 0;
    const tier = this.nextTier();
    const keep: Player[] = [];
    for (const p of this.state.roster) {
      const left = p.contract ?? 1;
      if (left > 1) {
        p.contract = left - 1;
        keep.push(p);
      } else if (p.decision === 0) {
        released++;
      } else {
        const years = p.decision || preferredYears(p);
        setContract(p, demand(p, tier, years), years);
        renewed++;
        keep.push(p);
      }
    }
    this.state.roster = keep;
    if (renewed || released) {
      const parts = [renewed ? `${renewed} prolongé${renewed > 1 ? 's' : ''}` : '', released ? `${released} libéré${released > 1 ? 's' : ''}` : ''].filter(Boolean);
      this.events.push({ kind: 'team', text: `Contrats : ${parts.join(', ')}. Masse salariale : ${Math.round(this.payroll() * 1000) / 10} % des revenus.` });
    }
  }

  // ---------- Tactique ----------

  setTactic<D extends Dim>(dim: D, value: Tactic[D]): void {
    if (this.state.tactic[dim] === value) return;
    this.state.tactic = { ...this.state.tactic, [dim]: value };
    this.changed();
  }

  /** Prochain adversaire de ton équipe (null hors saison). */
  nextOpponent(): Club | null {
    const s = this.state.season;
    const fx = s ? nextFixture(s) : null;
    return s && fx ? s.clubs[fx.opp] : null;
  }

  opponentStyle(): Style | null {
    const c = this.nextOpponent();
    return c ? clubStyle(c) : null;
  }

  /** Effet de ta tactique contre le prochain adversaire (ou sans adversaire : l'accord avec ton effectif seul). */
  tacticEdge(tactic: Tactic = this.state.tactic): TacticEdge {
    const c = this.nextOpponent();
    const me = { ...this.lineup(), tactic };
    if (c) return matchupEdge(me, c);
    return edgeOf(me.players.slice(0, 5), me.players.slice(5), tactic, null);
  }

  /** Conseil du coach pour le prochain match : la meilleure tactique, si elle fait mieux que la tienne. */
  advice(): { tactic: Tactic; gain: number } | null {
    const c = this.nextOpponent();
    if (!c) return null;
    const me = this.lineup();
    const best = bestTactic(me.players.slice(0, 5), me.players.slice(5), clubStyle(c), this.state.tactic);
    if (sameTactic(best, this.state.tactic)) return null;
    const gain = matchupEdge({ ...me, tactic: best }, c).total - matchupEdge(me, c).total;
    return gain > 0 ? { tactic: best, gain } : null;
  }

  applyAdvice(): boolean {
    const a = this.advice();
    if (!a) return false;
    this.state.tactic = { ...a.tactic };
    this.changed();
    return true;
  }

  // ---------- Saison ----------

  /** Récompense d'une victoire : grandit avec le niveau de la ligue. */
  matchReward(won: boolean): { fans: number; dollars: number } {
    // Dôme (arena ★3) : +20 % de récompense par match.
    const m = Math.pow(3, this.state.tier) * (this.hasStar('arena', 3) ? 1.2 : 1);
    // Chaîne de la franchise (radio ★3) : +25 % de fans par match.
    const f = this.hasStar('radio', 3) ? 1.25 : 1;
    const sponsor = this.sponsorOf();
    const fans = sponsor === 'street' ? SPONSOR_WIN_FANS : 1;
    const dollars = sponsor === 'retro' ? SPONSOR_WIN_DOLLARS : 1;
    return won ? { fans: 25 * m * f * fans, dollars: 60 * m * dollars } : { fans: 6 * m * f, dollars: 10 * m };
  }

  /** Tes 5 titulaires puis ton banc, avec la note d'équipe (bonus des bâtiments compris). */
  lineup(): Lineup {
    const five = this.starters();
    const bench = this.state.roster.filter((p) => !five.includes(p)).sort((a, b) => overall(b) - overall(a));
    return {
      players: [...five, ...bench],
      rating: this.rating(),
      tactic: this.state.tactic,
      homeBonus: this.homeEdge() - BASE_HOME_EDGE,
      tacticBonus: this.has('video') ? VIDEO_TACTIC_BONUS : 0,
    };
  }

  playMatch(): void {
    const s = this.state.season;
    if (!s) return;
    this.state.nextMatchIn = MATCH_INTERVAL;
    if (s.phase === 'terminée') {
      // La nouvelle saison attend la fin de la draft.
      if (this.draftOpen()) {
        this.state.nextMatchIn = Math.max(1, this.state.draft!.timer + 1);
        return;
      }
      this.endSeason();
      return;
    }
    const wasRegular = s.phase === 'saison';
    const d = playNext(s, this.rnd(), this.lineup());
    if (d !== null) this.afterMatch(s, d);
    if (wasRegular && s.phase !== 'saison') this.rewardAwards(s);
    if ((s.phase as Season['phase']) === 'terminée') {
      const stage = this.reached(s);
      const text =
        s.champion === ME
          ? `Champion de ${LEAGUES[s.tier]} !`
          : stage === 'saison'
            ? `Saison terminée à la ${myRank(s)}e place : pas de playoffs cette fois.`
            : `Éliminé en ${stage}.`;
      this.events.push({ kind: 'season', text });
      this.state.nextMatchIn = MATCH_INTERVAL / 3;
      this.openDraft(s);
    } else if (wasRegular && s.phase === 'playoffs') {
      this.events.push({ kind: 'season', text: `Qualifié pour les playoffs (${myRank(s)}e) !` });
    }
    this.changed();
  }

  /** Récompenses, série de victoires, records et carte d'après-match. */
  private afterMatch(s: Season, d: number): void {
    const detail = s.details[d];
    const g = s.games[detail.game];
    const home = g.home === ME;
    const won = winner(g) === ME;
    const opp = s.clubs[home ? g.away : g.home];
    const reward = this.matchReward(won);
    this.gain(reward.dollars, reward.fans);
    if (won) {
      this.state.stats.wins++;
      this.state.winStreak++;
      // Fan zone (bar ★3) : +20 % de hype par victoire.
      const hype = 0.05 * Math.min(this.state.winStreak, 4) * (this.hasStar('bar', 3) ? 1.2 : 1);
      this.state.hype = Math.min(0.5, this.state.hype + hype);
    } else {
      this.state.stats.losses++;
      this.state.winStreak = 0;
    }
    this.state.matchNight = home && won;
    const mine = detail.box[home ? 0 : 1];
    const best = [...mine].sort((a, b) => gameScore(b) - gameScore(a))[0];
    const potm = playerOfGame({ score: [g.hs, g.as], box: detail.box });
    this.updateRecords(s, mine, home ? [g.hs, g.as] : [g.as, g.hs], opp.name);
    this.events.push({
      kind: 'match',
      report: { game: g, detail: d, season: s.number, home, won, opp: { name: opp.name, nick: opp.nick, abbr: opp.abbr, color: opp.color }, potm: potm.line, potmMine: won, best },
      rewardFans: reward.fans,
      rewardDollars: reward.dollars,
    });
  }

  private updateRecords(s: Season, mine: BoxLine[], [us, them]: [number, number], vs: string): void {
    const rec = this.state.records;
    const beat = (key: RecordKey, value: number, name: string, announce: number) => {
      const old = rec[key];
      if (old && old.value >= value) return;
      rec[key] = { value, name, season: s.number, vs };
      if (old && value >= announce) this.events.push({ kind: 'team', text: `Record de la franchise : ${value} ${RECORD_NAMES[key].toLowerCase()} pour ${name} !` });
    };
    for (const key of ['pts', 'reb', 'ast', 'tpm', 'stl', 'blk'] as const) {
      const top = [...mine].sort((a, b) => b[key] - a[key])[0];
      if (top) beat(key, top[key], top.name, { pts: 30, reb: 15, ast: 12, tpm: 7, stl: 6, blk: 6 }[key]);
    }
    beat('team', us, `${us}-${them}`, 999);
    if (us > them) beat('margin', us - them, `${us}-${them}`, 999);
  }

  /** Trophées individuels de fin de saison régulière : un bonus de fans si l'un de tes joueurs gagne. */
  private rewardAwards(s: Season): void {
    for (const a of s.awards ?? []) {
      const top = a.entries[0];
      if (!top || top.club !== ME) continue;
      const fans = Math.round(this.matchReward(true).fans * (a.kind === 'mvp' ? 6 : 3));
      this.gain(0, fans);
      this.events.push({ kind: 'season', text: `${top.name} : ${AWARD_NAMES[a.kind].title} de la saison ! +${fans} fans` });
    }
  }

  /** Tour atteint par ton équipe dans la saison. */
  private reached(s: Season): Stage | 'champion' {
    if (s.champion === ME) return 'champion';
    const b = s.bracket;
    if (!b || !b.seeds.includes(ME)) return 'saison';
    return b.final !== null && (s.games[b.final].home === ME || s.games[b.final].away === ME) ? 'finale' : 'demi-finale';
  }

  // ---------- Intersaison guidée ----------

  learned(): Learned {
    return this.state.learned ?? {};
  }

  private learn(key: keyof Learned): void {
    this.state.learned = { ...this.learned(), [key]: true };
  }

  /** Première intersaison : le jeu attend le joueur à chaque étape, sans compte à rebours. */
  guidedOffseason(): boolean {
    return this.state.season?.phase === 'terminée' && !this.learned().offseason;
  }

  /**
   * Ce qui retient la nouvelle saison : contrats à valider (la première fois), draft ouverte,
   * ou (la première fois) le bouton « Lancer la saison ». null = rien, le temps s'écoule.
   */
  offseasonStep(): OffseasonStep | null {
    const s = this.state.season;
    if (s?.phase !== 'terminée') return null;
    const first = !this.learned().offseason;
    if (first && this.contractsOpen() && this.state.contractsDone !== s.number) return 'contracts';
    if (this.draftOpen()) return 'draft';
    return first ? 'launch' : null;
  }

  /** Bouton « Valider » de l'écran Contrats. */
  confirmContracts(): void {
    const s = this.state.season;
    if (!s) return;
    this.state.contractsDone = s.number;
    this.learn('contracts');
    this.changed();
  }

  /** Bouton « Lancer la saison » : termine l'intersaison si plus rien ne la retient. */
  launchSeason(): boolean {
    const step = this.offseasonStep();
    if (step === 'contracts' || step === 'draft') return false;
    if (this.state.season?.phase !== 'terminée') return false;
    this.endSeason();
    return true;
  }

  // ---------- Draft ----------

  draftOpen(): boolean {
    return !!this.state.draft && !this.state.draft.done;
  }

  private openDraft(s: Season): void {
    const d = createDraft(s, this.rnd(), () => this.state.nextPlayerId++, this.has('academy'));
    runAiPicks(d, this.rnd());
    this.state.draft = d;
    this.events.push({ kind: 'draft', text: `La draft est ouverte : tu as le ${myPickNumber(d)}${myPickNumber(d) === 1 ? 'er' : 'e'} choix. Choisis ton jeune joueur dans Recrutement.` });
  }

  /** Ton choix de draft (null = passer ton tour). */
  draftPick(playerId: number | null): 'ok' | 'full' | 'missing' | 'closed' {
    const d = this.state.draft;
    if (!d || d.done) return 'closed';
    if (playerId !== null && this.state.roster.length >= MAX_ROSTER) return 'full';
    const p = pickFor(d, playerId);
    if (playerId !== null && !p) return 'missing';
    if (p) {
      setContract(p, ROOKIE_SHARE, ROOKIE_YEARS, true);
      this.state.roster.push(p);
    }
    runAiPicks(d, this.rnd());
    this.learn('draft');
    // La nouvelle saison démarre peu après.
    this.state.nextMatchIn = Math.min(this.state.nextMatchIn, 8);
    this.changed();
    return 'ok';
  }

  /** Temps écoulé : le meilleur jeune disponible, ou on passe si l'effectif est complet. */
  private autoDraft(): void {
    const d = this.state.draft!;
    const full = this.state.roster.length >= MAX_ROSTER;
    const p = full ? null : bestAvailable(d);
    this.draftPick(p?.id ?? null);
    this.events.push({ kind: 'draft', text: p ? `Draft : ${p.name} (potentiel ${p.grade}) choisi automatiquement.` : 'Draft : effectif complet, ton tour est passé.' });
  }

  private summarize(s: Season): SeasonSummary {
    const champ = s.clubs[s.champion ?? 0];
    const fin = s.bracket?.final != null ? s.games[s.bracket.final] : null;
    const mineLines = Object.values(s.stats).filter((l) => l.club === ME && l.gp > 0);
    const best = mineLines.sort((a, b) => b.pts / b.gp - a.pts / a.gp)[0];
    const f1 = (v: number) => v.toFixed(1).replace('.', ',');
    return {
      number: s.number,
      tier: s.tier,
      wins: s.clubs[ME].wins,
      losses: s.clubs[ME].losses,
      rank: myRank(s),
      result: this.reached(s),
      champion: { name: champ.name, abbr: champ.abbr, color: champ.color, mine: s.champion === ME },
      final: fin ? `${Math.max(fin.hs, fin.as)}-${Math.min(fin.hs, fin.as)}` : null,
      awards: (s.awards ?? []).map((a) => {
        const e = a.entries[0];
        const c = s.clubs[e.club];
        return { kind: a.kind, name: e.name, abbr: c.abbr, color: c.color, mine: e.club === ME, line: e.line };
      }),
      pick: (() => {
        const d = this.state.draft;
        const mine = d && d.season === s.number ? d.picks.find((x) => x.club === ME) : null;
        const p = mine && mine.player !== null ? d!.drafted.find((x) => x.id === mine.player) : null;
        return mine ? (p ? { no: mine.no, name: p.name, grade: p.grade ?? 'C' } : null) : undefined;
      })(),
      best: best ? { name: best.name, line: `${f1(best.pts / best.gp)} pts · ${f1(best.reb / best.gp)} reb · ${f1(best.ast / best.gp)} pd` } : null,
    };
  }

  /** Fin de saison : titre → montée, vieillissement, nouveaux agents libres, nouvelle saison. */
  private endSeason(): void {
    const s = this.state.season!;
    this.learn('offseason');
    this.state.stats.seasons++;
    this.state.history.push(this.summarize(s));
    if (this.state.history.length > 50) this.state.history.shift();
    this.settleContracts();
    const champion = s.champion === ME;
    if (champion) {
      this.state.stats.titles++;
      const bonus = 500 * Math.pow(4, s.tier);
      this.gain(bonus, bonus / 4);
      if (this.state.tier < LEAGUES.length - 1) {
        this.state.tier++;
        this.events.push({ kind: 'season', text: `Montée en ${LEAGUES[this.state.tier]} ! Prime de ${formatNumber(bonus)} $, bâtiments améliorables jusqu'au niveau ${this.maxLevel()}.` });
      } else {
        this.state.topTitles = (this.state.topTitles ?? 0) + 1;
        this.events.push({ kind: 'season', text: `Champion de ${LEAGUES[this.state.tier]} ! Prime de ${formatNumber(bonus)} $, bâtiments améliorables jusqu'au niveau ${this.maxLevel()}.` });
      }
    }
    const rnd = this.rnd();
    const care = { recovery: this.care('recovery'), academy: this.care('academy') };
    for (const p of this.state.roster) {
      age(p, rnd, care);
      delete p.trained;
    }
    this.refreshFreeAgents();
    this.state.season = createSeason(this.rnd(), s.number + 1, this.state.tier, this.rating(), this.identity());
    this.state.nextMatchIn = MATCH_INTERVAL;
    this.changed();
  }

  // ---------- Prestige ----------

  trophiesIfRelocating(): number {
    return trophiesFor(this.state.totalFans);
  }

  /** Déménage la franchise : on repart de zéro avec des trophées et ses bonus permanents. */
  relocate(): number {
    const gained = this.trophiesIfRelocating();
    if (gained < 1) return 0;
    const old = this.state;
    const best = [...old.roster].sort((a, b) => overall(b) - overall(a))[0];
    this.state = newGameState({ trophies: old.trophies + gained, upgrades: old.upgrades, relocations: old.relocations + 1, rng: old.rng, objective: old.objective, history: old.history, records: old.records, achievements: old.achievements, playTime: old.playTime, album: old.album, identity: old.identity, learned: old.learned });
    this.state.nextPlayerId = old.nextPlayerId;
    if (old.upgrades.legacy > 0 && best) {
      // La légende signe un nouveau contrat dans sa nouvelle ville (au moment où l'équipe est fondée).
      delete best.salary;
      delete best.contract;
      delete best.rookie;
      delete best.decision;
      this.state.roster = [best];
    }
    for (const p of [...this.grid.all()]) this.grid.remove(p.id);
    this.changed();
    this.checkObjectives();
    return gained;
  }

  upgradeCost(id: UpgradeId): number | null {
    const def = UPGRADES.find((u) => u.id === id)!;
    const level = this.state.upgrades[id];
    return level >= def.max ? null : def.cost(level);
  }

  buyUpgrade(id: UpgradeId): boolean {
    const cost = this.upgradeCost(id);
    if (cost === null || this.state.trophies < cost) return false;
    this.state.trophies -= cost;
    this.state.upgrades[id]++;
    if (id === 'capital') this.state.dollars += 500;
    this.changed();
    return true;
  }

  // ---------- Objectifs ----------

  currentObjective() {
    return OBJECTIVES[this.state.objective] ?? null;
  }

  private checkObjectives(): void {
    let o = this.currentObjective();
    while (o) {
      const [done, total] = o.progress(this);
      if (done < total) return;
      this.state.dollars += o.reward;
      this.events.push({ kind: 'objective', text: o.text, reward: o.reward });
      this.state.objective++;
      this.changed();
      o = this.currentObjective();
    }
  }
}
