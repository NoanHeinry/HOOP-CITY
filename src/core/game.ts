import { BALANCE, DISTRICTS, districtAt, getBuilding, getDistrict, type BuildingId, type DistrictId } from '../data/buildings';
import { cityOutput, neighborBonus, touches, type NeighborBonus } from './adjacency';
import { createRandom } from '../utils/random';
import { CityGrid, type Placement } from './grid';
import { OBJECTIVES } from './objectives';
import { age, generatePlayer, overall, POSITIONS, starters, teamRating, TIER_LEVEL, train, type Player } from './players';
import { emptyUpgrades, trophiesFor, UPGRADES, type UpgradeId, type Upgrades } from './prestige';
import { createSeason, LEAGUES, ME, myRank, playNext, type MatchResult, type Season } from './season';

/** Côté de la carte entière, en cases (plusieurs quartiers séparés par l'eau). */
export const GRID_SIZE = BALANCE.mapSize;
/** Fans nécessaires pour fonder l'équipe. */
export const TEAM_UNLOCK_FANS = 100;
/** Secondes entre deux matchs. */
export const MATCH_INTERVAL = 45;
export const MAX_ROSTER = 8;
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
  tier: number;
  nextMatchIn: number;
  /** Bonus de production temporaire gagné par les victoires (0,2 = +20 %). */
  hype: number;
  winStreak: number;
  trophies: number;
  upgrades: Upgrades;
  relocations: number;
  objective: number;
  stats: { wins: number; losses: number; seasons: number; titles: number };
}

export type GameEvent =
  | { kind: 'match'; result: MatchResult; won: boolean; opponent: string; rewardFans: number; rewardDollars: number }
  | { kind: 'season'; text: string }
  | { kind: 'objective'; text: string; reward: number }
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
  return Math.ceil(getBuilding(id).baseCost * Math.pow(BALANCE.costGrowth, owned));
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
  return (1 + 0.25 * state.upgrades.marketing) * (1 + radio) * (1 + state.hype);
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

export function newGameState(keep?: Pick<GameState, 'trophies' | 'upgrades' | 'relocations' | 'rng' | 'objective'>): GameState {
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
    tier: 0,
    nextMatchIn: MATCH_INTERVAL,
    hype: 0,
    winStreak: 0,
    trophies: keep?.trophies ?? 0,
    upgrades,
    relocations: keep?.relocations ?? 0,
    objective: keep?.objective ?? 0,
    stats: { wins: 0, losses: 0, seasons: 0, titles: 0 },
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
      if (placed) state.placements.push(placed);
    }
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
    const r = ratesOf(this.state);
    this.gain(r.dollarsPerSec * dt, r.fansPerSec * dt);
    // La hype retombe doucement (-1 % de bonus toutes les 6 s).
    if (this.state.hype > 0) this.state.hype = Math.max(0, this.state.hype - dt / 600);
    if (!this.teamFounded() && this.state.fans >= TEAM_UNLOCK_FANS) this.foundTeam();
    if (this.state.season) {
      this.state.nextMatchIn -= dt;
      if (this.state.nextMatchIn <= 0) this.playMatch();
    }
    this.checkObjectives();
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

  teamFounded(): boolean {
    return this.state.roster.length > 0;
  }

  private newPlayer(level: number, position?: (typeof POSITIONS)[number]): Player {
    return generatePlayer(this.rnd(), this.state.nextPlayerId++, level, position);
  }

  private foundTeam(): void {
    this.state.roster = POSITIONS.map((pos) => this.newPlayer(TIER_LEVEL[0] - 4, pos));
    this.refreshFreeAgents();
    this.state.season = createSeason(this.rnd(), 1, this.state.tier, this.rating());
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
    return Math.ceil(15 * Math.pow(1.1, overall(p) - 30) * discount);
  }

  train(playerId: number): boolean {
    const p = this.state.roster.find((x) => x.id === playerId);
    if (!p) return false;
    const cost = this.trainCost(p);
    if (this.state.dollars < cost) return false;
    this.state.dollars -= cost;
    train(p, this.rnd());
    this.changed();
    return true;
  }

  signCost(p: Player): number {
    return Math.ceil(20 * Math.pow(1.08, overall(p)));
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

  playMatch(): void {
    const s = this.state.season;
    if (!s) return;
    this.state.nextMatchIn = MATCH_INTERVAL;
    if (s.phase === 'terminée') {
      this.endSeason();
      return;
    }
    const res = playNext(s, this.rnd(), this.rating());
    if (res) {
      const meHome = res.home === ME;
      const won = meHome ? res.homeScore > res.awayScore : res.awayScore > res.homeScore;
      const opponent = s.clubs[meHome ? res.away : res.home].name;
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
      this.events.push({ kind: 'match', result: res, won, opponent, rewardFans: reward.fans, rewardDollars: reward.dollars });
    }
    if ((s.phase as Season['phase']) === 'terminée') {
      const text =
        s.champion === ME
          ? `Champion de ${LEAGUES[s.tier]} !`
          : res?.stage === 'saison'
            ? `Saison terminée à la ${myRank(s)}e place : pas de playoffs cette fois.`
            : `Éliminé en ${res?.stage ?? 'playoffs'}.`;
      this.events.push({ kind: 'season', text });
      this.state.nextMatchIn = MATCH_INTERVAL / 3;
    } else if (s.phase === 'playoffs' && res?.stage === 'saison') {
      this.events.push({ kind: 'season', text: `Qualifié pour les playoffs (${myRank(s)}e) !` });
    }
    this.changed();
  }

  /** Fin de saison : titre → montée, vieillissement, nouveaux agents libres, nouvelle saison. */
  private endSeason(): void {
    const s = this.state.season!;
    this.state.stats.seasons++;
    const champion = s.champion === ME;
    if (champion) {
      this.state.stats.titles++;
      const bonus = 500 * Math.pow(4, s.tier);
      this.gain(bonus, bonus / 4);
      if (this.state.tier < LEAGUES.length - 1) {
        this.state.tier++;
        this.events.push({ kind: 'season', text: `Montée en ${LEAGUES[this.state.tier]} ! Prime de ${bonus} $.` });
      }
    }
    const rnd = this.rnd();
    for (const p of this.state.roster) age(p, rnd);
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
    this.state = newGameState({ trophies: old.trophies + gained, upgrades: old.upgrades, relocations: old.relocations + 1, rng: old.rng, objective: old.objective });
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
