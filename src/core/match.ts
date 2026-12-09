import { overall, type Player, type Position } from './players';
import type { Tactic } from './tactics';

/**
 * Moteur de match action par action : chaque possession produit un tir, une perte de balle
 * ou des lancers francs, avec le joueur qui l'a tenté, sa position sur le terrain,
 * la passe décisive, le contre et le rebond. Le score sort de la somme des actions.
 */

/** 0 = équipe à domicile, 1 = équipe à l'extérieur. */
export type Side = 0 | 1;

/** Ligne de statistiques d'un joueur pour un match (ou cumulée sur une saison). */
export interface BoxLine {
  id: number;
  name: string;
  pos: Position;
  min: number;
  pts: number;
  reb: number;
  oreb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  pf: number;
}

export const EV = { two: 0, three: 1, ft: 2, tov: 3 } as const;

/**
 * Une action, compacte pour la sauvegarde :
 * [temps (s depuis le début), équipe, joueur, type, points marqués, x, y, a1, a2, score domicile, score extérieur]
 * - tir réussi : a1 = passeur (0 si aucun)
 * - tir manqué : a1 = contreur (0 si aucun), a2 = rebondeur (id ; 0 si rebond d'équipe)
 * - lancers francs : points = réussis, a1 = tentés
 * - perte de balle : a1 = intercepteur (0 si aucun)
 * x et y en demi-pieds : panier en (50, 10,5) sur un demi-terrain de 100 × 94.
 */
export type Ev = [number, Side, number, number, number, number, number, number, number, number, number];

export interface Lineup {
  /** Les 5 titulaires d'abord, puis les remplaçants. */
  players: Player[];
  rating: number;
  /** Réglages tactiques : changent le rythme, la part de tirs à 3 points et les pertes de balle. */
  tactic?: Tactic;
  /** Avantage du terrain en plus (ou en moins) de celui de base, quand cette équipe reçoit (Arena, équipementier). */
  homeBonus?: number;
  /** Bonus quand la tactique contre bien l'adversaire (Salle vidéo). */
  tacticBonus?: number;
}

/** Durée moyenne d'une possession selon le rythme choisi. */
const PACE_TIME = { lent: 1.12, normal: 1, rapide: 0.88 } as const;

export interface GameSim {
  score: [number, number];
  /** Points par période (4 quart-temps puis prolongations éventuelles). */
  periods: [number[], number[]];
  box: [BoxLine[], BoxLine[]];
  log: Ev[] | null;
}

export const PERIOD_SECONDS = 720;
export const OT_SECONDS = 300;

/** Début de la période n (0 = 1er quart-temps). */
export function periodStart(n: number): number {
  return n < 4 ? n * PERIOD_SECONDS : 4 * PERIOD_SECONDS + (n - 4) * OT_SECONDS;
}
export function periodOf(t: number): number {
  if (t < 4 * PERIOD_SECONDS) return Math.min(3, Math.floor(t / PERIOD_SECONDS));
  return 4 + Math.floor((t - 4 * PERIOD_SECONDS) / OT_SECONDS);
}
export function periodName(n: number): string {
  return n < 4 ? `Q${n + 1}` : n === 4 ? 'Prol.' : `Prol. ${n - 3}`;
}
/** Temps restant dans la période, façon « 5:41 ». */
export function clock(t: number): string {
  const n = periodOf(t);
  const end = periodStart(n) + (n < 4 ? PERIOD_SECONDS : OT_SECONDS);
  const left = Math.max(0, Math.round(end - t));
  return `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}

export function emptyLine(p: Pick<Player, 'id' | 'name' | 'position'>): BoxLine {
  return { id: p.id, name: p.name, pos: p.position, min: 0, pts: 0, reb: 0, oreb: 0, ast: 0, stl: 0, blk: 0, tov: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0, pf: 0 };
}

/** Évaluation façon « Game Score » : résume un match en un nombre. */
export function gameScore(l: BoxLine): number {
  return l.pts + 0.4 * l.fgm - 0.7 * l.fga - 0.4 * (l.fta - l.ftm) + 0.7 * l.oreb + 0.3 * (l.reb - l.oreb) + l.stl + 0.7 * l.ast + 0.7 * l.blk - 0.4 * l.pf - l.tov;
}

/** Écart de note qui vaut 1 % de réussite en plus au tir (calibré : 10 points ≈ 75 % de victoires). */
const SHOT_EDGE = 0.0025;
/**
 * Poids du talent dans la répartition des tirs, rebonds et passes : 
 * chaque point d'écart avec la moyenne de l'équipe compte, quel que soit le niveau de la ligue.
 */
const edgeWeight = (v: number, avg: number, scale = 22) => Math.exp((v - avg) / scale);
const HOME_EDGE = 3;
/** Part des tirs à 3 points, d'aller au cercle, et volume de jeu selon le poste. */
const THREE_RATE: Record<Position, number> = { MEN: 0.42, ARR: 0.46, AIL: 0.4, AF: 0.26, PIV: 0.08 };
const RIM_RATE: Record<Position, number> = { MEN: 0.3, ARR: 0.28, AIL: 0.38, AF: 0.5, PIV: 0.66 };
const USAGE: Record<Position, number> = { MEN: 1.05, ARR: 1.15, AIL: 1.05, AF: 0.95, PIV: 0.9 };
const HANDLE: Record<Position, number> = { MEN: 1.7, ARR: 1.25, AIL: 1, AF: 0.8, PIV: 0.7 };
const REB: Record<Position, number> = { MEN: 0.65, ARR: 0.75, AIL: 0.95, AF: 1.15, PIV: 1.3 };
const BLK: Record<Position, number> = { MEN: 0.3, ARR: 0.4, AIL: 0.7, AF: 1.2, PIV: 2 };
const PASS: Record<Position, number> = { MEN: 2, ARR: 1.2, AIL: 1, AF: 0.8, PIV: 0.65 };

interface OnCourt {
  p: Player;
  line: BoxLine;
  /** Part du temps passé sur le terrain (0 à 1). */
  share: number;
  usage: number;
}

interface TeamLive {
  side: Side;
  tactic: Tactic | undefined;
  live: OnCourt[];
  avg: Record<'tir' | 'defense' | 'passe' | 'rebond' | 'physique', number>;
}

/** Temps de jeu : les titulaires jouent plus, les remplaçants se partagent le reste. */
function minutes(n: number, rnd: () => number): number[] {
  const bench = [24, 20, 16];
  const raw = Array.from({ length: n }, (_, i) => (i < 5 ? 30 : bench[i - 5] ?? 10) * (0.9 + rnd() * 0.2));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((m) => Math.min(48, (m * 240) / sum));
}

function prepare(side: Side, team: Lineup, rnd: () => number): TeamLive {
  const players = team.players.slice(0, 8);
  const mins = minutes(players.length, rnd);
  const live: OnCourt[] = players.map((p, i) => ({ p, line: emptyLine(p), share: mins[i] / 48, usage: 0 }));
  const avg = { tir: 0, defense: 0, passe: 0, rebond: 0, physique: 0 };
  for (const k of Object.keys(avg) as (keyof typeof avg)[]) avg[k] = live.reduce((s, x) => s + x.p.stats[k] * x.share, 0) / 5;
  const ovr = live.reduce((s, x) => s + overall(x.p) * x.share, 0) / 5;
  for (const x of live) {
    x.line.min = mins[live.indexOf(x)];
    x.usage = x.share * edgeWeight(x.p.stats.tir, avg.tir, 45) * edgeWeight(overall(x.p), ovr, 40) * USAGE[x.p.position];
  }
  return { side, tactic: team.tactic, live, avg };
}

function pick(rnd: () => number, list: OnCourt[], weight: (x: OnCourt) => number, not?: OnCourt): OnCourt {
  let total = 0;
  for (const x of list) if (x !== not) total += Math.max(0, weight(x));
  let r = rnd() * total;
  for (const x of list) {
    if (x === not) continue;
    r -= Math.max(0, weight(x));
    if (r <= 0) return x;
  }
  return list.find((x) => x !== not) ?? list[0];
}

const rel = (v: number, avg: number) => v / Math.max(1, avg);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Position d'un tir sur le demi-terrain (en pieds, panier en 25 ; 5,25). */
function spot(rnd: () => number, zone: 'rim' | 'mid' | 'three'): [number, number] {
  let x: number;
  let y: number;
  if (zone === 'three' && rnd() < 0.24) {
    x = rnd() < 0.5 ? 0.6 + rnd() * 2 : 47.4 + rnd() * 2;
    y = 1 + rnd() * 12;
  } else {
    const d = zone === 'rim' ? 0.5 + rnd() * 5.5 : zone === 'mid' ? 8 + rnd() * 13.5 : 24 + rnd() * 3.5;
    const a = zone === 'three' ? 0.42 + rnd() * (Math.PI - 0.84) : zone === 'mid' ? 0.15 + rnd() * (Math.PI - 0.3) : 0.05 + rnd() * (Math.PI - 0.1);
    x = clamp(25 + d * Math.cos(a), zone === 'mid' ? 3.5 : 0.5, zone === 'mid' ? 46.5 : 49.5);
    y = clamp(5.25 + d * Math.sin(a), 0.5, 46);
  }
  return [Math.round(x * 2), Math.round(y * 2)];
}

/**
 * Joue un match complet. `log` = true garde toutes les actions (pour l'écran du match),
 * sinon seules les statistiques sont calculées (matchs des autres équipes).
 */
export function playGame(rnd: () => number, home: Lineup, away: Lineup, log = false): GameSim {
  const teams: [TeamLive, TeamLive] = [prepare(0, home, rnd), prepare(1, away, rnd)];
  const edge = home.rating - away.rating + HOME_EDGE;
  const pace = ((PACE_TIME[home.tactic?.pace ?? 'normal'] + PACE_TIME[away.tactic?.pace ?? 'normal']) / 2);
  const score: [number, number] = [0, 0];
  const periods: [number[], number[]] = [[0], [0]];
  const events: Ev[] | null = log ? [] : null;
  let period = 0;
  let t = 0;
  let end = PERIOD_SECONDS;
  let side: Side = rnd() < 0.5 ? 0 : 1;
  const first = side;

  const add = (s: Side, pts: number) => {
    score[s] += pts;
    periods[s][period] += pts;
  };
  const push = (e: number[]) => {
    if (events) events.push([...e, score[0], score[1]] as Ev);
  };

  const possession = (o: Side) => {
    const off = teams[o];
    const def = teams[(1 - o) as Side];
    const adv = o === 0 ? edge : -edge;
    // Perte de balle : plus fréquente face à une bonne défense, moins avec de bons passeurs.
    const press = def.tactic?.defense === 'pressing';
    const tovRate = 0.128 - adv * 0.0012 + (def.avg.defense - off.avg.passe) * 0.0012 + (press ? 0.025 : 0);
    if (rnd() < tovRate) {
      const h = pick(rnd, off.live, (x) => x.share * HANDLE[x.p.position] * (1.6 - rel(x.p.stats.passe, off.avg.passe) * 0.6));
      h.line.tov++;
      let thief = 0;
      if (rnd() < (press ? 0.7 : 0.55)) {
        const s = pick(rnd, def.live, (x) => x.share * edgeWeight(x.p.stats.defense, def.avg.defense) * HANDLE[x.p.position]);
        s.line.stl++;
        thief = s.p.id;
      }
      push([t, o, h.p.id, EV.tov, 0, 0, 0, thief, 0]);
      return;
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      const sh = pick(rnd, off.live, (x) => x.usage);
      const putback = attempt > 0 && rnd() < 0.55;
      const style = off.tactic?.offense;
      const threeMul = (style === 'trois' ? 1.3 : style === 'raquette' ? 0.7 : 1) * (def.tactic?.defense === 'zone' ? 1.1 : 1);
      const threeRate = clamp((THREE_RATE[sh.p.position] + (sh.p.stats.tir - off.avg.tir) * 0.008) * threeMul, 0.02, 0.75) * (putback ? 0.25 : 1);
      const rimRate = Math.min(0.9, RIM_RATE[sh.p.position] * (style === 'raquette' ? 1.25 : 1));
      const zone = rnd() < threeRate ? 'three' : putback || rnd() < rimRate ? 'rim' : 'mid';
      // Tactiques : plus de tirs à 3 points (un peu plus contestés), plus de jeu au cercle (raquette encombrée),
      // ou un pressing qui, une fois passé, laisse des tirs ouverts.
      const base = (zone === 'three' ? (style === 'trois' ? 0.342 : 0.352) : zone === 'rim' ? (style === 'raquette' ? 0.58 : 0.6) : 0.415) + (press ? 0.015 : 0);
      const skill = (sh.p.stats.tir - off.avg.tir) * (zone === 'rim' ? 0.0015 : 0.003) + (zone === 'rim' ? (sh.p.stats.physique - off.avg.physique) * 0.002 : 0);
      const prob = clamp(base + skill + adv * SHOT_EDGE, 0.15, 0.85);
      const foulRate = zone === 'three' ? 0.016 : zone === 'rim' ? 0.25 : 0.08;
      const fouled = rnd() < foulRate;
      const made = rnd() < prob * (fouled ? 0.55 : 1);
      const [x, y] = spot(rnd, zone);
      const three = zone === 'three';
      const shoot = (n: number) => {
        const ftp = clamp(0.76 + (sh.p.stats.tir - off.avg.tir) * 0.006 + (sh.p.stats.tir - 50) * 0.001, 0.45, 0.95);
        let m = 0;
        for (let i = 0; i < n; i++) if (rnd() < ftp) m++;
        sh.line.ftm += m;
        sh.line.fta += n;
        sh.line.pts += m;
        add(o, m);
        push([t, o, sh.p.id, EV.ft, m, 0, 0, n, 0]);
        return m === n;
      };
      if (fouled) pick(rnd, def.live, (x) => x.share * (1 + BLK[x.p.position] * 0.3)).line.pf++;
      if (made) {
        const pts = three ? 3 : 2;
        sh.line.fgm++;
        sh.line.fga++;
        if (three) sh.line.tpm++, sh.line.tpa++;
        sh.line.pts += pts;
        add(o, pts);
        let helper = 0;
        if (!putback && rnd() < (three ? 0.84 : zone === 'rim' ? 0.58 : 0.46)) {
          const a = pick(rnd, off.live, (x) => x.share * edgeWeight(x.p.stats.passe, off.avg.passe) * PASS[x.p.position], sh);
          a.line.ast++;
          helper = a.p.id;
        }
        push([t, o, sh.p.id, three ? EV.three : EV.two, pts, x, y, helper, 0]);
        if (fouled) shoot(1);
        return;
      }
      if (fouled) {
        // Faute sur un tir manqué : pas de tir compté, des lancers francs.
        shoot(three ? 3 : 2);
        return;
      }
      sh.line.fga++;
      if (three) sh.line.tpa++;
      let blocker = 0;
      if (!three && rnd() < (zone === 'rim' ? 0.3 : 0.1) * clamp(1 + (def.avg.physique - off.avg.physique) * 0.02, 0.6, 1.4)) {
        const b = pick(rnd, def.live, (x) => x.share * edgeWeight(x.p.stats.defense + x.p.stats.physique, def.avg.defense + def.avg.physique, 40) * BLK[x.p.position]);
        b.line.blk++;
        blocker = b.p.id;
      }
      const orb = clamp(0.22 + (off.avg.rebond - def.avg.rebond) * 0.005 + adv * 0.001, 0.1, 0.4);
      const offensive = rnd() < orb;
      const reb = offensive ? off : def;
      let rebounder = 0;
      if (rnd() < 0.94) {
        const r = pick(rnd, reb.live, (x) => x.share * edgeWeight(x.p.stats.rebond, reb.avg.rebond, 35) * REB[x.p.position]);
        r.line.reb++;
        if (offensive) r.line.oreb++;
        rebounder = r.p.id;
      }
      push([t, o, sh.p.id, three ? EV.three : EV.two, 0, x, y, blocker, rebounder]);
      if (!offensive) return;
      t = Math.min(end - 0.5, t + 2 + rnd() * 5);
    }
  };

  for (;;) {
    if (t >= end - 0.5) {
      period++;
      if (period >= 4 && score[0] !== score[1]) break;
      periods[0].push(0);
      periods[1].push(0);
      t = periodStart(period);
      end = t + (period < 4 ? PERIOD_SECONDS : OT_SECONDS);
      // Possession alternée à chaque période.
      side = (period % 2 === 0 ? first : 1 - first) as Side;
    }
    t = Math.min(end - 0.5, t + (7 + rnd() * 17) * pace);
    possession(side);
    side = (1 - side) as Side;
  }
  // Les prolongations ajoutent du temps de jeu à chacun.
  const extra = periods[0].length - 4;
  for (const team of teams) {
    for (const x of team.live) x.line.min = Math.round(x.line.min * (1 + (extra * OT_SECONDS) / (4 * PERIOD_SECONDS)));
  }
  return { score, periods, box: [teams[0].live.map((x) => x.line), teams[1].live.map((x) => x.line)], log: events };
}

/** Joueur du match : meilleure évaluation dans l'équipe qui gagne. */
export function playerOfGame(sim: Pick<GameSim, 'score' | 'box'>): { side: Side; line: BoxLine } {
  const side: Side = sim.score[0] >= sim.score[1] ? 0 : 1;
  const line = [...sim.box[side]].sort((a, b) => gameScore(b) - gameScore(a))[0];
  return { side, line };
}
