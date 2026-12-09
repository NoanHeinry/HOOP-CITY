import { BALANCE, BUILDINGS, DISTRICTS, getBuilding, type BuildingId } from '../src/data/buildings';
import { Game, MAX_ROSTER, multiplierOf, ratesOf } from '../src/core/game';
import { levelMultiplier, outputOf } from '../src/core/adjacency';
import type { Placement } from '../src/core/grid';
import { overall } from '../src/core/players';
import { LEAGUES } from '../src/core/season';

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
}

/** Valeur d'1 fan/s exprimée en $/s (il rapporte la billetterie pendant des minutes). */
const FAN_VALUE = 6;

type Purchase = { kind: 'build'; id: BuildingId; x: number; z: number; ratio: number } | { kind: 'level'; placementId: number; ratio: number };

/** Production d'un bâtiment posé ramenée au niveau 1 (mémorisée tant que la ville ne change pas de forme). */
const unitCache = new Map<number, number>();
let unitCacheKey = -1;
function unitValue(g: Game, p: Placement): number {
  if (unitCacheKey !== g.state.placements.length) {
    unitCache.clear();
    unitCacheKey = g.state.placements.length;
  }
  let v = unitCache.get(p.id);
  if (v === undefined) {
    const o = outputOf({ ...p, level: 1 }, g.state.placements);
    v = o.dollarsPerSec + FAN_VALUE * o.fansPerSec;
    unitCache.set(p.id, v);
  }
  return v;
}

function bestPurchase(g: Game): Purchase | null {
  const mult = multiplierOf(g.state);
  const base = g.state.fans * BALANCE.dollarsPerFan + g.state.placements.reduce((s, p) => s + getBuilding(p.buildingId).dollarsPerSec, 0);
  type Option = { id: BuildingId; cost: number; ratio: number };
  const options: Option[] = [];
  for (const b of BUILDINGS) {
    if (b.id === 'tree' || !g.isUnlocked(b.id)) continue;
    const cost = g.nextCost(b.id);
    let value = (b.dollarsPerSec + FAN_VALUE * b.fansPerSec) * mult;
    if (b.productionBonus) value += base * b.productionBonus * mult;
    if (b.teamRating && g.owned(b.id) < 5) value += 2 * (g.matchReward(true).dollars / 45) * 2;
    if (value <= 0) continue;
    options.push({ id: b.id, cost, ratio: value / cost });
  }
  // Améliorations : le meilleur gain par dollar parmi les bâtiments posés.
  let level: { placementId: number; cost: number; ratio: number } | null = null;
  for (const p of g.state.placements) {
    const cost = g.levelUpCost(p.id);
    if (cost === null) continue;
    const lv = p.level ?? 1;
    const ratio = (unitValue(g, p) * (levelMultiplier(lv + 1) - levelMultiplier(lv)) * mult) / cost;
    if (ratio > 0 && (!level || ratio > level.ratio)) level = { placementId: p.id, cost, ratio };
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
  if (level && level.cost <= g.state.dollars && level.ratio >= top * 0.5) return { kind: 'level', placementId: level.placementId, ratio: level.ratio };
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

/** La case libre qui donne le plus de bonus de voisinage. */
function bestSpot(g: Game, id: BuildingId): { x: number; z: number } | null {
  const size = getBuilding(id).size;
  let best: { x: number; z: number; score: number } | null = null;
  for (const d of DISTRICTS) {
    if (!g.state.districts.includes(d.id)) continue;
    for (let x = d.x; x <= d.x + d.size - size; x++) {
      for (let z = d.z; z <= d.z + d.size - size; z++) {
        if (!g.grid.canPlace(x, z, size)) continue;
        const p = g.preview(id, x, z);
        const score = p.self.bonus + p.boosts.reduce((s, b) => s + b.bonus, 0) + (p.district ? 0.15 : 0);
        if (!best || score > best.score) best = { x, z, score };
      }
    }
  }
  return best;
}

function manageTeam(g: Game): void {
  if (!g.teamFounded()) return;
  // Draft : le meilleur jeune, en libérant le plus faible si l'effectif est plein.
  if (g.draftOpen()) {
    const d = g.state.draft!;
    if (g.state.roster.length >= MAX_ROSTER) releaseWorst(g);
    const best = [...d.pool].sort((a, b) => overall(b) + 2.5 * (b.growth ?? 2) - overall(a) - 2.5 * (a.growth ?? 2))[0];
    g.draftPick(best?.id ?? null);
  }
  // Agents libres nettement meilleurs que le plus faible titulaire.
  const worst = Math.min(...g.starters().map(overall));
  for (const p of [...g.state.freeAgents]) {
    if (overall(p) < worst + 3 || g.signCost(p) > g.state.dollars * 0.3) continue;
    if (g.state.roster.length >= MAX_ROSTER) releaseWorst(g);
    g.sign(p.id);
  }
  // Entraînement des titulaires tant que c'est bon marché.
  for (let i = 0; i < 10; i++) {
    const five = g.starters().sort((a, b) => overall(a) - overall(b));
    const p = five[0];
    if (!p || g.trainCost(p) > g.state.dollars * 0.05) break;
    g.train(p.id);
  }
}

function releaseWorst(g: Game): void {
  const ids = new Set(g.starters().map((p) => p.id));
  const bench = g.state.roster.filter((p) => !ids.has(p.id)).sort((a, b) => overall(a) - overall(b));
  if (bench[0]) g.release(bench[0].id);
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

export function simulate(hours = 100, dt = 1, decideEvery = 10, trace?: (t: number, g: Game) => void): SimResult {
  const g = new Game();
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
  const end = hours * 3600;
  for (let t = 0; t < end; t += dt) {
    g.tick(dt);
    if (trace && t % 60 === 0) trace(t, g);
    if (t % decideEvery === 0) {
      for (let n = 0; n < 50; n++) {
        const buy = bestPurchase(g);
        if (!buy) break;
        if (buy.kind === 'level') {
          if (!g.levelUp(buy.placementId)) break;
          levelUps++;
        } else if (!g.build(buy.id, buy.x, buy.z).ok) break;
        waits.push(t - lastBuy);
        hourLongest = Math.max(hourLongest, t - lastBuy);
        lastBuy = t;
        hourBuys++;
        if (buy.kind === 'build') mark(t, `1er bâtiment : ${getBuilding(buy.id).name}`);
        else mark(t, '1re amélioration de bâtiment');
      }
      for (const d of g.districts()) if (!d.status.unlocked && d.status.canUnlock && g.unlockDistrict(d.def.id)) mark(t, `Quartier débloqué : ${d.def.name}`);
      manageTeam(g);
      const st = g.state;
      if (g.teamFounded()) mark(t, 'Équipe fondée');
      if (st.stats.wins > 0) mark(t, '1re victoire');
      if (st.stats.seasons > 0) mark(t, '1re saison terminée');
      if (st.stats.titles > 0) mark(t, '1er titre');
      for (let k = 1; k < LEAGUES.length; k++) if (st.tier >= k) mark(t, `Montée en ${LEAGUES[k]}`);
      if (g.owned('arena') > 0) mark(t, '1re arena');
      const gain = g.trophiesIfRelocating();
      if (prestige(g, earned)) {
        earned += gain;
        mark(t, `Déménagement n° ${g.state.relocations}`);
      }
      if (g.state.objective >= 12) mark(t, 'Tous les objectifs guidés');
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
  return { milestones, hours: hoursOut, waits };
}
