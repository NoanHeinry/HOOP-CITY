import { BALANCE, BUILDINGS, DISTRICTS, getBuilding, type BuildingId } from '../src/data/buildings';
import { contextOf, Game, MAX_ROSTER, multiplierOf, ratesOf } from '../src/core/game';
import { levelMultiplier, outputOf, reaches, starsOf } from '../src/core/adjacency';
import type { Placement } from '../src/core/grid';
import { overall, type Player } from '../src/core/players';
import { LEAGUES } from '../src/core/season';
import { demand, MAX_YEARS, SALARY_CAP, trend } from '../src/core/contracts';

/**
 * Deux façons de gérer l'équipe :
 * - « naif » : tactique par défaut, prolonge tout le monde, remplit l'effectif à 10 ;
 * - « malin » : suit le conseil du coach à chaque match, garde 8 joueurs, surveille le plafond,
 *   signe long les jeunes qui progressent et court (ou libère) ceux qui déclinent.
 */
export type Strategy = 'naif' | 'malin';
/** Placement : « malin » cherche la case au meilleur voisinage, « hasard » pose n'importe où. */
export type Placing = 'malin' | 'hasard';

/**
 * Joueur automatique : il joue « raisonnablement » (achète le meilleur rapport production/prix,
 * recrute, entraîne, débloque les quartiers, déménage quand ça double ses trophées)
 * et note quand chaque étape du jeu arrive. Sert à vérifier le rythme sur 100 h.
 */

export interface Milestone {
  t: number;
  label: string;
}

export interface HourSnapshot {
  hour: number;
  purchases: number;
  /** Plus longue attente sans rien pouvoir acheter dans l'heure (s). */
  longestWait: number;
  dollarsPerSec: number;
  fans: number;
  tier: string;
  rating: number;
  trophies: number;
  relocations: number;
  buildings: number;
  /** Améliorations de bâtiments achetées depuis le début. */
  levelUps: number;
  /** Trophées gagnés depuis le début (dépensés compris) et niveau de Marketing. */
  earned: number;
  marketing: number;
}

export interface SimResult {
  milestones: Milestone[];
  hours: HourSnapshot[];
  /** Attentes entre deux achats (s), pour la médiane. */
  waits: number[];
  /** Bilan de l'équipe sur toutes les villes : victoires, défaites, titres, saisons, masse salariale moyenne. */
  team: { wins: number; losses: number; titles: number; seasons: number; payroll: number };
}

/** Valeur d'1 fan/s exprimée en $/s (il rapporte la billetterie pendant des minutes). */
const FAN_VALUE = 6;

type Purchase = { kind: 'build'; id: BuildingId; x: number; z: number; ratio: number } | { kind: 'level'; placementId: number; target: number; ratio: number };

/** Valeur ($/s avant multiplicateur) de places en plus : seulement si des fans attendent une place. */
function seatValue(g: Game, seats: number): number {
  if (!seats) return 0;
  const free = g.state.fans - ratesOf(g.state).seats;
  return free > 0 ? Math.min(seats, free) * BALANCE.dollarsPerFan : 0;
}

/** Gain approché de voisinage quand `p` passe de `from` à `to` étoiles : ses voisins reçoivent +50 % de règle par étoile. */
function neighborGain(g: Game, p: Placement, from: number, to: number): number {
  if (to === from) return 0;
  let gain = 0;
  const after = { ...p, level: BALANCE.starLevels[to - 1] };
  for (const q of g.state.placements) {
    if (q === p) continue;
    const rule = getBuilding(q.buildingId).neighbors?.[p.buildingId];
    if (!rule || !reaches(after, q)) continue;
    const base = unitValue(g, q) * levelMultiplier(q.level);
    gain += base * rule * BALANCE.starNeighborBoost * (to - from);
  }
  return gain;
}

/** Production d'un bâtiment posé ramenée au niveau 1 (mémorisée tant que la ville ne change pas de forme). */
const unitCache = new Map<number, number>();
let unitCacheKey = '';
function unitValue(g: Game, p: Placement): number {
  let levels = 0;
  for (const q of g.state.placements) levels += q.level ?? 1;
  const key = `${g.state.placements.length}|${levels}`;
  if (unitCacheKey !== key) {
    unitCache.clear();
    unitCacheKey = key;
  }
  let v = unitCache.get(p.id);
  if (v === undefined) {
    const o = outputOf({ ...p, level: 1 }, g.state.placements, contextOf(g.state));
    v = o.dollarsPerSec + FAN_VALUE * o.fansPerSec;
    unitCache.set(p.id, v);
  }
  return v;
}

function bestPurchase(g: Game): Purchase | null {
  const mult = multiplierOf(g.state);
  const base = ratesOf(g.state).ticketsPerSec + g.state.placements.reduce((s, p) => s + getBuilding(p.buildingId).dollarsPerSec, 0);
  type Option = { id: BuildingId; cost: number; ratio: number };
  const options: Option[] = [];
  for (const b of BUILDINGS) {
    if (b.id === 'tree' || !g.isUnlocked(b.id)) continue;
    const cost = g.nextCost(b.id);
    let value = (b.dollarsPerSec + FAN_VALUE * b.fansPerSec + seatValue(g, b.seats ?? 0)) * mult;
    if (b.productionBonus) value += base * b.productionBonus * mult;
    if (b.teamRating && g.owned(b.id) < 5) value += 2 * (g.matchReward(true).dollars / 45) * 2;
    if (value <= 0) continue;
    options.push({ id: b.id, cost, ratio: value / cost });
  }
  // Améliorations : le meilleur gain par dollar parmi les bâtiments posés, acheté d'un bloc jusqu'au prochain palier.
  let level: { placementId: number; target: number; cost: number; ratio: number } | null = null;
  for (const p of g.state.placements) {
    const target = g.nextStarTarget(p.id);
    const lv = p.level ?? 1;
    if (target === null || target <= lv) continue;
    const { cost } = g.levelUpToCost(p.id, target);
    if (!cost) continue;
    const dlm = levelMultiplier(target) - levelMultiplier(lv);
    const radio = getBuilding(p.buildingId).productionBonus ? (base * getBuilding(p.buildingId).productionBonus! * 0.25 * (starsOf(target) - starsOf(lv))) : 0;
    const gain = radio + unitValue(g, p) * dlm + neighborGain(g, p, starsOf(lv), starsOf(target)) + seatValue(g, (getBuilding(p.buildingId).seats ?? 0) * dlm);
    const ratio = (gain * mult) / cost;
    if (ratio > 0 && (!level || ratio > level.ratio)) level = { placementId: p.id, target, cost, ratio };
  }
  // Achats possibles tout de suite (avec une place libre), du meilleur au moins bon rapport.
  const top = Math.max(level?.ratio ?? 0, ...options.filter((o) => hasRoom(g, o.id)).map((o) => o.ratio));
  if (top <= 0) return null;
  const affordable = options.filter((o) => o.cost <= g.state.dollars && o.ratio >= top * 0.5).sort((a, b) => b.ratio - a.ratio);
  for (const o of affordable) {
    if (level && level.ratio >= o.ratio) break;
    const spot = bestSpot(g, o.id);
    if (spot) return { kind: 'build', id: o.id, ...spot, ratio: o.ratio };
  }
  if (level && level.ratio >= top * 0.5) {
    // Palier entier si on peut se le payer, sinon un niveau de plus vers ce palier (comme un humain qui avance pas à pas).
    if (level.cost <= g.state.dollars) return { kind: 'level', placementId: level.placementId, target: level.target, ratio: level.ratio };
    const p = g.state.placements.find((x) => x.id === level.placementId)!;
    const one = g.levelUpCost(p.id);
    if (one !== null && one <= g.state.dollars) return { kind: 'level', placementId: p.id, target: Math.min(level.target, (p.level ?? 1) + 10), ratio: level.ratio };
  }
  return null;
}

/** Il reste au moins une place pour ce bâtiment dans un quartier ouvert. */
function hasRoom(g: Game, id: BuildingId): boolean {
  const size = getBuilding(id).size;
  for (const d of DISTRICTS) {
    if (!g.state.districts.includes(d.id)) continue;
    for (let x = d.x; x <= d.x + d.size - size; x++) for (let z = d.z; z <= d.z + d.size - size; z++) if (g.grid.canPlace(x, z, size)) return true;
  }
  return false;
}

let placing: Placing = 'malin';

/** La case libre qui donne le plus de bonus de voisinage (ou la première trouvée en partant d'un coin au hasard). */
function bestSpot(g: Game, id: BuildingId): { x: number; z: number } | null {
  if (placing === 'hasard') return randomSpot(g, id);
  const size = getBuilding(id).size;
  let best: { x: number; z: number; score: number } | null = null;
  for (const d of DISTRICTS) {
    if (!g.state.districts.includes(d.id)) continue;
    for (let x = d.x; x <= d.x + d.size - size; x++) {
      for (let z = d.z; z <= d.z + d.size - size; z++) {
        if (!g.grid.canPlace(x, z, size)) continue;
        const score = spotValue(g, id, x, z, size);
        if (!best || score > best.score) best = { x, z, score };
      }
    }
  }
  return best;
}

/** Production gagnée par la ville en posant `id` en (x, z) : lui-même + ce que gagnent ou perdent ses voisins. */
function spotValue(g: Game, id: BuildingId, x: number, z: number, size: number): number {
  const ctx = contextOf(g.state);
  const self = { buildingId: id, x, z, size, level: 1 };
  const all = [...g.state.placements, self];
  const val = (o: { dollarsPerSec: number; fansPerSec: number }) => o.dollarsPerSec + FAN_VALUE * o.fansPerSec;
  let v = val(outputOf(self, all, ctx));
  for (const q of g.state.placements) {
    if (!reaches(self, q) && !reaches(q, self)) continue;
    v += val(outputOf(q, all, ctx)) - val(outputOf(q, g.state.placements, ctx));
  }
  return v;
}

function randomSpot(g: Game, id: BuildingId): { x: number; z: number } | null {
  const size = getBuilding(id).size;
  const spots: { x: number; z: number }[] = [];
  for (const d of DISTRICTS) {
    if (!g.state.districts.includes(d.id)) continue;
    for (let x = d.x; x <= d.x + d.size - size; x++) for (let z = d.z; z <= d.z + d.size - size; z++) if (g.grid.canPlace(x, z, size)) spots.push({ x, z });
  }
  if (!spots.length) return null;
  return spots[(g.state.placements.length * 7919 + g.state.relocations * 31) % spots.length];
}

function manageTeam(g: Game, strategy: Strategy): void {
  if (!g.teamFounded()) return;
  const smart = strategy === 'malin';
  const maxRoster = smart ? 8 : MAX_ROSTER;
  // Tactique : le conseil du coach pour le prochain match.
  if (smart) g.applyAdvice();
  // Contrats qui se terminent (entre deux saisons).
  if (smart && g.contractsOpen()) decideContracts(g);
  // Draft : le meilleur jeune, en libérant le plus faible si l'effectif est plein.
  if (g.draftOpen()) {
    const d = g.state.draft!;
    if (g.state.roster.length >= maxRoster) releaseWorst(g);
    const best = [...d.pool].sort((a, b) => overall(b) + 2.5 * (b.growth ?? 2) - overall(a) - 2.5 * (a.growth ?? 2))[0];
    g.draftPick(g.state.roster.length < maxRoster ? (best?.id ?? null) : null);
  }
  // Agents libres nettement meilleurs que le plus faible titulaire.
  const worst = Math.min(...g.starters().map(overall));
  for (const p of [...g.state.freeAgents]) {
    if (overall(p) < worst + 3 || g.signCost(p) > g.state.dollars * 0.3) continue;
    if (smart) {
      // Pas au-delà du plafond : on libère d'abord le plus faible pour faire de la place.
      const room = SALARY_CAP - g.payroll() + (g.state.roster.length >= maxRoster ? weakestBench(g)?.salary ?? 0 : 0);
      if (g.offer(p, smartYears(p)).share > room) continue;
    }
    if (g.state.roster.length >= maxRoster) releaseWorst(g);
    if (g.state.roster.length >= MAX_ROSTER) continue;
    g.sign(p.id, smart ? smartYears(p) : undefined);
  }
  // Entraînement des titulaires tant que c'est bon marché.
  for (let i = 0; i < 10; i++) {
    const five = g.starters().sort((a, b) => overall(a) - overall(b));
    const p = five[0];
    if (!p || g.trainCost(p) > g.state.dollars * 0.05) break;
    g.train(p.id);
  }
}

/** Durée visée : long pour un jeune qui progresse (on bloque son prix), court pour un joueur qui décline. */
function smartYears(p: Player): number {
  const t = trend(p);
  return t > 0 ? MAX_YEARS : t < 0 ? 1 : 2;
}

function weakestBench(g: Game): Player | undefined {
  const ids = new Set(g.starters().map((p) => p.id));
  return g.state.roster.filter((p) => !ids.has(p.id)).sort((a, b) => overall(a) - overall(b))[0];
}

function decideContracts(g: Game): void {
  const five = new Set(g.starters().map((p) => p.id));
  const tier = g.nextTier();
  for (const p of g.expiring()) {
    if (p.decision !== undefined) continue;
    // Remplaçant qui décline, ou effectif trop large : on le laisse partir.
    if (!five.has(p.id) && (trend(p) < 0 || g.state.roster.length > 8)) {
      if (g.setDecision(p.id, 0)) continue;
    }
    // On choisit la durée la moins chère sur l'ensemble du contrat… en tenant compte de la progression.
    let best = 1;
    let bestCost = Infinity;
    for (let y = 1; y <= MAX_YEARS; y++) {
      // Un joueur qui progresse coûterait plus cher à chaque renouvellement : bloquer son prix vaut de l'or.
      const later = Math.pow(1.09, trend(p));
      let cost = 0;
      for (let k = 0; k < MAX_YEARS; k++) cost += k < y ? demand(p, tier, y) : demand(p, tier, 1) * Math.pow(later, k);
      if (cost < bestCost) {
        bestCost = cost;
        best = y;
      }
    }
    g.setDecision(p.id, best);
  }
  // Toujours au-dessus du plafond : on libère les remplaçants en fin de contrat, du plus faible au plus fort.
  const bench = g.expiring().filter((p) => !five.has(p.id) && p.decision !== 0).sort((a, b) => overall(a) - overall(b));
  for (const p of bench) {
    if (g.nextPayroll() <= SALARY_CAP) break;
    g.setDecision(p.id, 0);
  }
}

function releaseWorst(g: Game): void {
  const p = weakestBench(g);
  if (p) g.release(p.id);
}

/** Déménage quand ça rapporte au moins la moitié des trophées gagnés jusque-là (`earned`). */
function prestige(g: Game, earned: number): boolean {
  const gain = g.trophiesIfRelocating();
  if (gain < Math.max(1, Math.ceil(earned / 2))) return false;
  g.relocate();
  // Dépense : marketing d'abord, puis le reste.
  for (let spent = true; spent; ) {
    spent = false;
    for (const id of ['marketing', 'legacy', 'capital', 'night', 'scouts'] as const) {
      const cost = g.upgradeCost(id);
      if (cost !== null && cost <= g.state.trophies && g.buyUpgrade(id)) spent = true;
    }
  }
  return true;
}

export function simulate(hours = 100, dt = 1, decideEvery = 10, trace?: (t: number, g: Game) => void, strategy: Strategy = 'malin', seed?: number, place: Placing = 'malin', relocate = true): SimResult {
  placing = place;
  const g = new Game();
  let balls = 0;
  let ballSeen = false;
  if (seed !== undefined) g.state.rng = seed;
  const milestones: Milestone[] = [];
  const seen = new Set<string>();
  const mark = (t: number, label: string) => {
    if (seen.has(label)) return;
    seen.add(label);
    milestones.push({ t, label });
  };
  const hoursOut: HourSnapshot[] = [];
  const waits: number[] = [];
  let lastBuy = 0;
  let levelUps = 0;
  let earned = 0;
  let hourBuys = 0;
  let hourLongest = 0;
  let payrollSum = 0;
  let payrollN = 0;
  const team = { wins: 0, losses: 0, titles: 0, seasons: 0, payroll: 0 };
  const end = hours * 3600;
  for (let t = 0; t < end; t += dt) {
    g.tick(dt);
    // Ballons d'or : un humain en ramasse à peu près un sur deux.
    if (g.state.ball && !ballSeen) {
      ballSeen = true;
      if (balls++ % 2 === 0) g.collectBall();
    } else if (!g.state.ball) ballSeen = false;
    if (trace && t % 60 === 0) trace(t, g);
    if (t % decideEvery === 0) {
      for (let n = 0; n < 50; n++) {
        const buy = bestPurchase(g);
        if (!buy) break;
        if (buy.kind === 'level') {
          const n = g.levelUpTo(buy.placementId, buy.target);
          if (!n) break;
          levelUps += n;
        } else if (!g.build(buy.id, buy.x, buy.z).ok) break;
        waits.push(t - lastBuy);
        hourLongest = Math.max(hourLongest, t - lastBuy);
        lastBuy = t;
        hourBuys++;
        if (buy.kind === 'build') mark(t, `1er bâtiment : ${getBuilding(buy.id).name}`);
        else mark(t, '1re amélioration de bâtiment');
      }
      for (const d of g.districts()) if (!d.status.unlocked && d.status.canUnlock && g.unlockDistrict(d.def.id)) mark(t, `Quartier débloqué : ${d.def.name}`);
      manageTeam(g, strategy);
      const st = g.state;
      if (g.teamFounded()) mark(t, 'Équipe fondée');
      if (st.stats.wins > 0) mark(t, '1re victoire');
      if (st.stats.seasons > 0) mark(t, '1re saison terminée');
      if (st.stats.titles > 0) mark(t, '1er titre');
      for (let k = 1; k < LEAGUES.length; k++) if (st.tier >= k) mark(t, `Montée en ${LEAGUES[k]}`);
      if (g.owned('arena') > 0) mark(t, '1re arena');
      const gain = g.trophiesIfRelocating();
      const before = { ...st.stats };
      if (g.teamFounded()) {
        payrollSum += ratesOf(st).payroll;
        payrollN++;
      }
      if (relocate && prestige(g, earned)) {
        for (const k of ['wins', 'losses', 'titles', 'seasons'] as const) team[k] += before[k];
        earned += gain;
        mark(t, `Déménagement n° ${g.state.relocations}`);
      }
      if (g.state.objective >= 12) mark(t, 'Tous les objectifs guidés');
      for (const e of g.events) if (e.kind === 'star') mark(t, `1re étoile ${'★'.repeat(e.stars)}`);
      g.events.length = 0;
    }
    if ((t + dt) % 3600 === 0) {
      const r = g.state;
      hoursOut.push({
        hour: (t + dt) / 3600,
        purchases: hourBuys,
        longestWait: Math.max(hourLongest, t - lastBuy),
        dollarsPerSec: Math.round(ratesOf(r).dollarsPerSec),
        fans: Math.round(r.fans),
        tier: LEAGUES[r.tier],
        rating: g.teamFounded() ? g.rating() : 0,
        trophies: r.trophies,
        relocations: r.relocations,
        buildings: r.placements.length,
        levelUps,
        earned,
        marketing: r.upgrades.marketing,
      });
      hourBuys = 0;
      hourLongest = 0;
    }
  }
  for (const k of ['wins', 'losses', 'titles', 'seasons'] as const) team[k] += g.state.stats[k];
  team.payroll = payrollN ? payrollSum / payrollN : 0;
  return { milestones, hours: hoursOut, waits, team };
}
