import { BALANCE, DISTRICTS, districtAt, getBuilding, getDistrict, type BuildingId, type DistrictId } from '../data/buildings';
import { cityOutput, neighborBonus, outputOf, touches, type NeighborBonus } from './adjacency';
import { formatNumber } from '../utils/format';
import { ACHIEVEMENT_BONUS, ACHIEVEMENTS } from './achievements';
import { createRandom } from '../utils/random';
import { CityGrid, type Placement } from './grid';
import { OBJECTIVES } from './objectives';
import { age, generatePlayer, overall, POSITIONS, starters, teamRating, TIER_LEVEL, train, TRAININGS_PER_SEASON, type Player } from './players';
import { emptyUpgrades, trophiesFor, UPGRADES, type UpgradeId, type Upgrades } from './prestige';
import { bestAvailable, createDraft, myPickNumber, pickFor, runAiPicks, type Draft } from './draft';
import { gameScore, playerOfGame, type BoxLine, type Lineup } from './match';
import { AWARD_NAMES, createSeason, LEAGUES, ME, myRank, playNext, winner, type AwardKind, type Club, type GameRecord, type Season, type Stage } from './season';

/** Côté de la carte entière, en cases (plusieurs quartiers séparés par l'eau). */
export const GRID_SIZE = BALANCE.mapSize;
/** Fans nécessaires pour fonder l'équipe. */
export const TEAM_UNLOCK_FANS = 100;
/** Secondes entre deux matchs. */
export const MATCH_INTERVAL = 45;
export const MAX_ROSTER = 10;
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
  | { kind: 'team'; text: string };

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
  dollarsPerSec: number;
  fansPerSec: number;
  multiplier: number;
}

/** Multiplicateur global : marketing (prestige) × radios × hype des victoires. */
export function multiplierOf(state: GameState): number {
  let radio = 0;
  for (const p of state.placements) radio += getBuilding(p.buildingId).productionBonus ?? 0;
  return (1 + 0.25 * state.upgrades.marketing) * (1 + radio) * (1 + state.hype) * (1 + ACHIEVEMENT_BONUS * (state.achievements?.length ?? 0));
}

/**
 * Production par seconde : bâtiments (avec bonus de voisinage et de quartier)
 * + billetterie (chaque fan rapporte un peu d'argent), le tout × multiplicateur global.
 */
export function ratesOf(state: GameState): Rates {
  const city = cityOutput(state.placements);
  const dollarsPerSec = state.fans * BALANCE.dollarsPerFan + city.dollarsPerSec;
  const multiplier = multiplierOf(state);
  return { dollarsPerSec: dollarsPerSec * multiplier, fansPerSec: city.fansPerSec * multiplier, multiplier };
}

export function newGameState(keep?: Pick<GameState, 'trophies' | 'upgrades' | 'relocations' | 'rng' | 'objective'> & Partial<Pick<GameState, 'history' | 'records' | 'achievements' | 'playTime'>>): GameState {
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
    if (s && !Array.isArray(s.games)) state.season = createSeason(this.rnd(), s.number, s.tier, this.rating());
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
    const placement = this.grid.place(id, x, z, getBuilding(id).size, rotation);
    if (!placement) return { ok: false, reason: 'space' };
    this.state.dollars -= cost;
    this.state.placements.push(placement);
    this.changed();
    this.checkObjectives();
    return { ok: true, placement };
  }

  /** Niveau maximum des bâtiments : il monte avec la ligue de l'équipe (5, 10, 15…) puis avec chaque titre dans la plus haute. */
  maxLevel(): number {
    return BALANCE.levelsPerTier * (this.state.tier + 1 + (this.state.topTitles ?? 0));
  }

  /** Prix pour passer un bâtiment posé au niveau suivant (null : arbre ou niveau max de la ligue). */
  levelUpCost(placementId: number): number | null {
    const p = this.state.placements.find((x) => x.id === placementId);
    if (!p) return null;
    const def = getBuilding(p.buildingId);
    if (def.id === 'tree' || (p.level ?? 1) >= this.maxLevel()) return null;
    return Math.ceil(def.baseCost * BALANCE.upgradeCostFactor * Math.pow(BALANCE.upgradeGrowth, (p.level ?? 1) - 1));
  }

  levelUp(placementId: number): boolean {
    const cost = this.levelUpCost(placementId);
    const p = this.state.placements.find((x) => x.id === placementId);
    if (cost === null || !p || this.state.dollars < cost) return false;
    this.state.dollars -= cost;
    p.level = (p.level ?? 1) + 1;
    this.changed();
    this.checkObjectives();
    return true;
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
      p.level = (p.level ?? 1) + 1;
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
    const o = outputOf({ ...p, level }, this.state.placements);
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
      if (!touches(self, p)) continue;
      if (rules[p.buildingId] && !sources.some((q) => q.buildingId === p.buildingId)) sources.push(p);
      const rule = getBuilding(p.buildingId).neighbors?.[id];
      // Le voisin ne gagne rien s'il a déjà un voisin du même type.
      if (rule && !this.bonusOf(p).from.includes(id)) boosts.push({ placement: p, bonus: rule });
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
    if (!this.teamFounded() && this.state.fans >= TEAM_UNLOCK_FANS) this.foundTeam();
    const d = this.state.draft;
    if (d && !d.done) {
      d.timer -= dt;
      if (d.timer <= 0) this.autoDraft();
    }
    if (this.state.season) {
      this.state.nextMatchIn -= dt;
      if (this.state.nextMatchIn <= 0) this.playMatch();
    }
    this.checkObjectives();
    this.achievementClock += dt;
    if (this.achievementClock >= 1) {
      this.achievementClock = 0;
      this.checkAchievements();
    }
  }

  private achievementClock = 0;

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

  /** Gains pendant l'absence : production normale, plafonnée (8 h + bonus), sans matchs. */
  applyOffline(seconds: number): { seconds: number; dollars: number; fans: number } {
    const cap = (OFFLINE_BASE_HOURS + 4 * this.state.upgrades.night) * 3600;
    const s = Math.max(0, Math.min(seconds, cap));
    const r = ratesOf({ ...this.state, hype: 0 });
    const dollars = r.dollarsPerSec * s;
    const fans = r.fansPerSec * s;
    this.gain(dollars, fans);
    this.changed();
    return { seconds: s, dollars, fans };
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
    this.state.roster = [...this.state.roster, ...POSITIONS.map((pos) => this.newPlayer(TIER_LEVEL[0] - 4, pos))];
    this.autoLineup();
    this.refreshFreeAgents();
    // Après un déménagement, la numérotation des saisons continue (palmarès commun).
    const last = this.state.history[this.state.history.length - 1];
    this.state.season = createSeason(this.rnd(), (last?.number ?? 0) + 1, this.state.tier, this.rating());
    this.state.nextMatchIn = MATCH_INTERVAL;
    this.events.push({ kind: 'team', text: `Ton équipe est fondée ! Premier match de ${LEAGUES[0]} dans ${MATCH_INTERVAL} s.` });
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
    for (const p of this.state.placements) bonus += getBuilding(p.buildingId).teamRating ?? 0;
    return teamRating(this.state.roster, Math.min(bonus, 5), this.state.lineup);
  }

  trainCost(p: Player): number {
    const discount = Math.max(0.4, 1 - 0.15 * this.trainingCenters());
    // Plus cher en montant de ligue : l'argent y rentre aussi plus vite.
    return Math.ceil(15 * Math.pow(1.12, overall(p) - 30) * Math.pow(2, this.state.tier) * discount);
  }

  /** Séances d'entraînement qui restent à ce joueur cette saison. */
  trainingsLeft(p: Player): number {
    return Math.max(0, TRAININGS_PER_SEASON - (p.trained ?? 0));
  }

  train(playerId: number): boolean {
    const p = this.state.roster.find((x) => x.id === playerId);
    if (!p || this.trainingsLeft(p) === 0) return false;
    const cost = this.trainCost(p);
    if (this.state.dollars < cost) return false;
    this.state.dollars -= cost;
    p.trained = (p.trained ?? 0) + 1;
    train(p, this.rnd());
    this.changed();
    return true;
  }

  signCost(p: Player): number {
    return Math.ceil(20 * Math.pow(1.08, overall(p)) * Math.pow(2, this.state.tier));
  }

  sign(playerId: number): 'ok' | 'money' | 'full' | 'missing' {
    const i = this.state.freeAgents.findIndex((x) => x.id === playerId);
    if (i < 0) return 'missing';
    if (this.state.roster.length >= MAX_ROSTER) return 'full';
    const p = this.state.freeAgents[i];
    const cost = this.signCost(p);
    if (this.state.dollars < cost) return 'money';
    this.state.dollars -= cost;
    this.state.freeAgents.splice(i, 1);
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

  release(playerId: number): boolean {
    if (this.state.roster.length <= 5) return false;
    this.state.roster = this.state.roster.filter((p) => p.id !== playerId);
    this.changed();
    return true;
  }

  // ---------- Saison ----------

  /** Récompense d'une victoire : grandit avec le niveau de la ligue. */
  matchReward(won: boolean): { fans: number; dollars: number } {
    const m = Math.pow(3, this.state.tier);
    return won ? { fans: 25 * m, dollars: 60 * m } : { fans: 6 * m, dollars: 10 * m };
  }

  /** Tes 5 titulaires puis ton banc, avec la note d'équipe (bonus des bâtiments compris). */
  lineup(): Lineup {
    const five = this.starters();
    const bench = this.state.roster.filter((p) => !five.includes(p)).sort((a, b) => overall(b) - overall(a));
    return { players: [...five, ...bench], rating: this.rating() };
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
      this.state.hype = Math.min(0.5, this.state.hype + 0.05 * Math.min(this.state.winStreak, 4));
    } else {
      this.state.stats.losses++;
      this.state.winStreak = 0;
    }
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

  // ---------- Draft ----------

  draftOpen(): boolean {
    return !!this.state.draft && !this.state.draft.done;
  }

  private openDraft(s: Season): void {
    const d = createDraft(s, this.rnd(), () => this.state.nextPlayerId++);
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
    if (p) this.state.roster.push(p);
    runAiPicks(d, this.rnd());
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
    this.state.stats.seasons++;
    this.state.history.push(this.summarize(s));
    if (this.state.history.length > 50) this.state.history.shift();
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
    for (const p of this.state.roster) {
      age(p, rnd);
      delete p.trained;
    }
    this.refreshFreeAgents();
    this.state.season = createSeason(this.rnd(), s.number + 1, this.state.tier, this.rating());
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
    this.state = newGameState({ trophies: old.trophies + gained, upgrades: old.upgrades, relocations: old.relocations + 1, rng: old.rng, objective: old.objective, history: old.history, records: old.records, achievements: old.achievements, playTime: old.playTime });
    this.state.nextPlayerId = old.nextPlayerId;
    if (old.upgrades.legacy > 0 && best) this.state.roster = [best];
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
