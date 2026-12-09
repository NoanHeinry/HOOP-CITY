import { describe, expect, it } from 'vitest';
import { Game, MAX_ROSTER, ratesOf, TEAM_UNLOCK_FANS } from '../src/core/game';
import { demand, LUXURY_TAX, marketShare, payrollCost, preferredYears, ROOKIE_SHARE, ROOKIE_YEARS, SALARY_CAP } from '../src/core/contracts';
import { generatePlayer, POSITIONS, type Player } from '../src/core/players';
import { clubStyle, createSeason, ME } from '../src/core/season';
import { allTactics, bestTactic, COUNTER, DEFAULT_TACTIC, STYLES, tacticEdge, type Tactic } from '../src/core/tactics';
import { deserialize, serialize } from '../src/save/save';
import { createRandom } from '../src/utils/random';

function foundedGame(): Game {
  const g = new Game();
  g.state.fans = TEAM_UNLOCK_FANS;
  g.tick(0.1);
  return g;
}

function seasonOver(g: Game): void {
  for (let i = 0; i < 20 && g.state.season!.phase !== 'terminée'; i++) g.playMatch();
}

function team(level = 50): Player[] {
  const rnd = createRandom(3);
  return POSITIONS.map((pos, i) => generatePlayer(rnd, i + 1, level, pos));
}

describe('tactiques', () => {
  it('chaque style a sa propre meilleure tactique, qui vaut +5', () => {
    const five = team();
    const seen = new Set<string>();
    for (const style of STYLES) {
      const c = COUNTER[style];
      const best: Tactic = { pace: c.pace[0], offense: c.offense[0], defense: c.defense[0] };
      expect(tacticEdge(five, [], best, style).counterTotal).toBe(5);
      // La meilleure tactique d'ensemble (avec l'accord de l'effectif) fait au moins aussi bien.
      expect(tacticEdge(five, [], bestTactic(five, [], style), style).total).toBeGreaterThanOrEqual(tacticEdge(five, [], best, style).total);
      seen.add(`${best.pace}/${best.offense}/${best.defense}`);
    }
    expect(seen.size).toBe(STYLES.length);
  });

  it('aucune tactique fixe ne gagne contre tous les styles (en moyenne ≤ +1)', () => {
    const five = team();
    for (const t of allTactics()) {
      const avg = STYLES.reduce((s, st) => s + tacticEdge(five, [], t, st).counterTotal, 0) / STYLES.length;
      expect(avg).toBeLessThanOrEqual(1);
    }
  });

  it('le pire choix contre un style coûte −5', () => {
    const t: Tactic = { pace: COUNTER.tireurs.pace[1], offense: COUNTER.tireurs.offense[1], defense: COUNTER.tireurs.defense[1] };
    expect(tacticEdge(team(), [], t, 'tireurs').counterTotal).toBe(-5);
  });

  it('les clubs adverses ont un style, et chaque style est présent dans la ligue', () => {
    const s = createSeason(createRandom(11), 1, 1, 50);
    const styles = s.clubs.slice(1).map(clubStyle);
    for (const st of STYLES) expect(styles).toContain(st);
  });

  it('le conseil du coach améliore la note du prochain match et se règle d’un clic', () => {
    const g = foundedGame();
    const before = g.tacticEdge().total;
    const a = g.advice();
    expect(a).not.toBeNull();
    expect(a!.gain).toBeGreaterThan(0);
    expect(g.applyAdvice()).toBe(true);
    expect(g.tacticEdge().total).toBe(before + a!.gain);
    expect(g.advice()).toBeNull();
  });

  it('la tactique est sauvegardée', () => {
    const g = foundedGame();
    g.setTactic('pace', 'rapide');
    g.setTactic('defense', 'zone');
    const back = deserialize(serialize(g.state));
    expect(back.tactic).toEqual({ ...DEFAULT_TACTIC, pace: 'rapide', defense: 'zone' });
  });
});

describe('salaires et contrats', () => {
  it('un meilleur joueur coûte plus cher ; un jeune préfère un contrat court, un vétéran un long', () => {
    const [a] = team(48);
    const b = { ...a, stats: { ...a.stats, tir: a.stats.tir + 10 } };
    expect(marketShare(b, 1)).toBeGreaterThan(marketShare(a, 1));
    expect(preferredYears({ ...a, age: 21 })).toBe(1);
    expect(preferredYears({ ...a, age: 33 })).toBe(4);
    // S'éloigner de la durée préférée coûte un supplément.
    expect(demand({ ...a, age: 21 }, 1, 4)).toBeGreaterThan(demand({ ...a, age: 21 }, 1, 1));
  });

  it('les salaires sont retirés des revenus, et au-delà du plafond ils coûtent double', () => {
    expect(payrollCost(0.1)).toBeCloseTo(0.1);
    expect(payrollCost(SALARY_CAP + 0.05)).toBeCloseTo(SALARY_CAP + LUXURY_TAX * 0.05);
    const g = foundedGame();
    g.state.fans = 50_000;
    const r = ratesOf(g.state);
    expect(r.payroll).toBeGreaterThan(0);
    expect(r.dollarsPerSec).toBeCloseTo(r.grossPerSec * (1 - r.payrollCost));
  });

  it('l’équipe fondée a des contrats de 1 à 3 saisons', () => {
    const g = foundedGame();
    for (const p of g.state.roster) {
      expect(p.salary).toBeGreaterThan(0);
      expect(p.contract).toBeGreaterThanOrEqual(1);
      expect(p.contract).toBeLessThanOrEqual(3);
    }
  });

  it('au-delà du plafond, on ne peut plus signer d’agent libre', () => {
    const g = foundedGame();
    g.state.dollars = 1e12;
    for (const p of g.state.roster) p.salary = SALARY_CAP / 5;
    const fa = g.state.freeAgents[0];
    expect(g.sign(fa.id)).toBe('cap');
    for (const p of g.state.roster) p.salary = 0.01;
    expect(g.sign(fa.id, 2)).toBe('ok');
    expect(fa.contract).toBe(2);
    expect(fa.salary).toBeCloseTo(demand(fa, g.state.tier, 2));
  });

  it('libérer un joueur sous contrat coûte une indemnité', () => {
    const g = foundedGame();
    g.state.fans = 50_000;
    g.state.dollars = 1e12;
    g.sign(g.state.freeAgents[0].id);
    const p = g.state.roster[g.state.roster.length - 1];
    const cost = g.releaseCost(p);
    expect(cost).toBeGreaterThan(0);
    const before = g.state.dollars;
    expect(g.release(p.id)).toBe(true);
    expect(before - g.state.dollars).toBe(cost);
  });

  it('fin de saison : les contrats avancent, on prolonge ou on libère, sans choix le joueur prolonge', () => {
    const g = foundedGame();
    g.state.dollars = 1e12;
    g.state.fans = 50_000;
    // Un sixième joueur pour pouvoir en libérer un.
    g.state.freeAgents.forEach((p) => (p.stats = { tir: 1, defense: 1, passe: 1, rebond: 1, physique: 1 }));
    expect(g.sign(g.state.freeAgents[0].id)).toBe('ok');
    for (const p of g.state.roster) p.contract = 1;
    seasonOver(g);
    expect(g.contractsOpen()).toBe(true);
    const [a, b, c] = g.expiring();
    expect(g.setDecision(a.id, 4)).toBe(true);
    expect(g.setDecision(b.id, 0)).toBe(true);
    // Il faut garder au moins 5 joueurs.
    expect(g.setDecision(c.id, 0)).toBe(false);
    const askA = g.renewalDemand(a, 4);
    while (g.state.season!.phase === 'terminée') {
      if (g.draftOpen()) g.draftPick(null);
      g.playMatch();
    }
    expect(a.contract).toBe(4);
    expect(a.salary).toBeCloseTo(askA);
    expect(g.state.roster.some((p) => p.id === b.id)).toBe(false);
    expect(c.contract).toBe(preferredYears(c));
  });

  it('un joueur drafté signe un contrat rookie', () => {
    const g = foundedGame();
    seasonOver(g);
    const d = g.state.draft!;
    expect(g.draftPick(d.pool[0].id)).toBe('ok');
    const p = g.state.roster.find((x) => x.id === d.drafted.find((y) => y.id === x.id)?.id && x.rookie)!;
    expect(p.salary).toBe(ROOKIE_SHARE);
    expect(p.contract).toBe(ROOKIE_YEARS);
  });

  it('une partie d’avant les contrats en reçoit au chargement', () => {
    const g = foundedGame();
    for (const p of g.state.roster) {
      delete p.salary;
      delete p.contract;
    }
    const back = new Game(deserialize(serialize(g.state)));
    expect(back.state.roster.every((p) => (p.salary ?? 0) > 0 && (p.contract ?? 0) >= 1)).toBe(true);
    expect(back.state.roster.length).toBeLessThanOrEqual(MAX_ROSTER);
    expect(back.state.season?.clubs[ME]).toBeDefined();
  });
});
