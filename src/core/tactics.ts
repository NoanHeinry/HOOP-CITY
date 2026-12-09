import { overall, STAT_KEYS, type Player, type StatKey } from './players';

/**
 * Tactique d'équipe : trois réglages (rythme, attaque, défense).
 * Chaque style adverse a un bon et un mauvais choix sur chaque axe (±2 de note par axe, ±5 au total),
 * et l'effectif s'accorde plus ou moins bien avec l'attaque et le rythme choisis.
 */

export type Pace = 'lent' | 'normal' | 'rapide';
export type Offense = 'raquette' | 'equilibree' | 'trois';
export type Defense = 'individuelle' | 'zone' | 'pressing';
export interface Tactic {
  pace: Pace;
  offense: Offense;
  defense: Defense;
}
export type Dim = keyof Tactic;
export const DIMS: Dim[] = ['pace', 'offense', 'defense'];
export const DIM_NAMES: Record<Dim, string> = { pace: 'Rythme', offense: 'Attaque', defense: 'Défense' };
export const OPTIONS: { [D in Dim]: Tactic[D][] } = {
  pace: ['lent', 'normal', 'rapide'],
  offense: ['raquette', 'equilibree', 'trois'],
  defense: ['individuelle', 'zone', 'pressing'],
};
export const OPTION_NAMES: Record<string, string> = {
  lent: 'Lent',
  normal: 'Normal',
  rapide: 'Rapide',
  raquette: 'Raquette',
  equilibree: 'Équilibrée',
  trois: '3 points',
  individuelle: 'Individuelle',
  zone: 'Zone',
  pressing: 'Pressing',
};
export const DEFAULT_TACTIC: Tactic = { pace: 'normal', offense: 'equilibree', defense: 'individuelle' };

/** Style de jeu d'un club adverse : ce qu'il fait le mieux. */
export type Style = 'tireurs' | 'physique' | 'rapide' | 'defensif';
export const STYLES: Style[] = ['tireurs', 'physique', 'rapide', 'defensif'];
export const STYLE_NAMES: Record<Style, string> = { tireurs: 'Tireurs', physique: 'Physique', rapide: 'Rapide', defensif: 'Défensif' };
/** Caractéristiques renforcées chez un club de ce style. */
export const STYLE_STATS: Record<Style, Partial<Record<StatKey, number>>> = {
  tireurs: { tir: 6 },
  physique: { rebond: 4, physique: 4 },
  rapide: { passe: 5, physique: 2 },
  defensif: { defense: 6 },
};
/** Comment joue un club de ce style (ses réglages). */
export const STYLE_TACTIC: Record<Style, Tactic> = {
  tireurs: { pace: 'normal', offense: 'trois', defense: 'individuelle' },
  physique: { pace: 'lent', offense: 'raquette', defense: 'individuelle' },
  rapide: { pace: 'rapide', offense: 'equilibree', defense: 'pressing' },
  defensif: { pace: 'lent', offense: 'equilibree', defense: 'zone' },
};

/** Pour chaque style adverse et chaque axe : [bon choix, mauvais choix]. */
export const COUNTER: Record<Style, { [D in Dim]: [Tactic[D], Tactic[D]] }> = {
  tireurs: { pace: ['lent', 'rapide'], offense: ['raquette', 'trois'], defense: ['individuelle', 'zone'] },
  physique: { pace: ['rapide', 'lent'], offense: ['trois', 'raquette'], defense: ['zone', 'pressing'] },
  rapide: { pace: ['lent', 'rapide'], offense: ['trois', 'raquette'], defense: ['zone', 'pressing'] },
  defensif: { pace: ['rapide', 'lent'], offense: ['raquette', 'trois'], defense: ['pressing', 'zone'] },
};
/** Pourquoi le bon choix marche (texte du coach). */
export const COUNTER_WHY: Record<Style, Record<Dim, string>> = {
  tireurs: {
    pace: 'un rythme lent leur laisse moins de tirs',
    offense: 'leurs joueurs sont légers sous le cercle',
    defense: 'l’individuelle colle leurs tireurs, la zone les laisse seuls',
  },
  physique: {
    pace: 'leurs grands s’épuisent quand ça court',
    offense: 'tu tires par-dessus leurs grands',
    defense: 'la zone ferme la raquette, le pressing provoque des fautes',
  },
  rapide: {
    pace: 'un rythme lent casse leurs contre-attaques',
    offense: 'leur défense légère laisse des tirs ouverts',
    defense: 'la zone protège le cercle, leur vitesse déborde le pressing',
  },
  defensif: {
    pace: 'tu attaques avant que leur défense se place',
    offense: 'ils ferment la ligne à 3 points, pas la raquette',
    defense: 'le pressing fait perdre des ballons à leurs meneurs',
  },
};

export const COUNTER_STEP = 2;
export const COUNTER_MAX = 5;
export const FIT_MAX = 4;

export interface TacticEdge {
  /** Bonus contre le style adverse, par axe puis total (borné à ±5). */
  counter: Record<Dim, number>;
  counterTotal: number;
  /** Accord entre la tactique et ton effectif, par axe puis total (borné à ±4). */
  fit: Record<Dim, number>;
  fitTotal: number;
  total: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const avgStat = (five: Player[], k: StatKey) => (five.length ? five.reduce((s, p) => s + p.stats[k], 0) / five.length : 0);

/**
 * Accord tactique / effectif :
 * - attaque à 3 points si ton Tir dépasse ton jeu intérieur (Rebond + Physique), raquette dans l'autre cas ;
 * - rythme rapide si ton Physique est au-dessus de tes autres qualités ;
 * - pressing seulement avec un banc solide (il use les titulaires).
 */
export function tacticFit(five: Player[], bench: Player[], t: Tactic): Record<Dim, number> {
  const tir = avgStat(five, 'tir');
  const inside = (avgStat(five, 'rebond') + avgStat(five, 'physique')) / 2;
  const shoot = clamp(Math.round((tir - inside) / 4), -2, 2);
  const mean = STAT_KEYS.reduce((s, k) => s + avgStat(five, k), 0) / STAT_KEYS.length;
  const run = clamp(Math.round((avgStat(five, 'physique') - mean) / 3), -2, 2);
  let press = 0;
  if (t.defense === 'pressing') {
    const top = [...bench].sort((a, b) => overall(b) - overall(a)).slice(0, 3);
    const fiveAvg = five.reduce((s, p) => s + overall(p), 0) / Math.max(1, five.length);
    const benchAvg = top.length === 3 ? top.reduce((s, p) => s + overall(p), 0) / 3 : 0;
    const gap = fiveAvg - benchAvg;
    press = gap <= 6 ? 1 : gap <= 12 ? 0 : -2;
  }
  return {
    pace: t.pace === 'rapide' ? run : 0,
    offense: t.offense === 'trois' ? shoot : t.offense === 'raquette' ? -shoot : 0,
    defense: press,
  };
}

export function tacticCounter(t: Tactic, style: Style): Record<Dim, number> {
  const c = COUNTER[style];
  const v = <D extends Dim>(d: D) => (t[d] === c[d][0] ? COUNTER_STEP : t[d] === c[d][1] ? -COUNTER_STEP : 0);
  return { pace: v('pace'), offense: v('offense'), defense: v('defense') };
}

/** Bonus (ou malus) de note qu'apporte la tactique contre un club de ce style. */
export function tacticEdge(five: Player[], bench: Player[], t: Tactic, style: Style | null): TacticEdge {
  const counter = style ? tacticCounter(t, style) : { pace: 0, offense: 0, defense: 0 };
  const fit = tacticFit(five, bench, t);
  const counterTotal = clamp(counter.pace + counter.offense + counter.defense, -COUNTER_MAX, COUNTER_MAX);
  const fitTotal = clamp(fit.pace + fit.offense + fit.defense, -FIT_MAX, FIT_MAX);
  return { counter, counterTotal, fit, fitTotal, total: counterTotal + fitTotal };
}

/** Toutes les tactiques possibles (27). */
export function allTactics(): Tactic[] {
  const out: Tactic[] = [];
  for (const pace of OPTIONS.pace) for (const offense of OPTIONS.offense) for (const defense of OPTIONS.defense) out.push({ pace, offense, defense });
  return out;
}

/** Meilleure tactique contre ce style ; à égalité, celle qui change le moins de réglages. */
export function bestTactic(five: Player[], bench: Player[], style: Style | null, current: Tactic = DEFAULT_TACTIC): Tactic {
  let best = current;
  let bestScore = tacticEdge(five, bench, current, style).total;
  let bestChanges = 0;
  for (const t of allTactics()) {
    const score = tacticEdge(five, bench, t, style).total;
    const changes = DIMS.filter((d) => t[d] !== current[d]).length;
    if (score > bestScore || (score === bestScore && changes < bestChanges)) {
      best = t;
      bestScore = score;
      bestChanges = changes;
    }
  }
  return best;
}

/** Style d'un effectif : sa qualité la plus marquée par rapport à un profil moyen. */
export function styleOfRoster(five: Player[]): Style {
  const s = (k: StatKey) => avgStat(five, k);
  const mean = STAT_KEYS.reduce((a, k) => a + s(k), 0) / STAT_KEYS.length;
  const scores: Record<Style, number> = {
    tireurs: s('tir') - mean,
    physique: (s('rebond') + s('physique')) / 2 - mean,
    rapide: s('passe') - mean + 1,
    defensif: s('defense') - mean,
  };
  return STYLES.reduce((a, b) => (scores[b] > scores[a] ? b : a));
}

export function sameTactic(a: Tactic, b: Tactic): boolean {
  return a.pace === b.pace && a.offense === b.offense && a.defense === b.defense;
}

export function isTactic(v: unknown): v is Tactic {
  const t = v as Tactic;
  return !!t && OPTIONS.pace.includes(t.pace) && OPTIONS.offense.includes(t.offense) && OPTIONS.defense.includes(t.defense);
}
