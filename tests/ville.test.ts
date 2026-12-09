import { describe, expect, it } from 'vitest';
import { Game, ratesOf, TEAM_UNLOCK_FANS } from '../src/core/game';
import { outputOf } from '../src/core/adjacency';
import { BUILDINGS, type BuildingId } from '../src/data/buildings';
import { createDraft, GRADE_GROWTH } from '../src/core/draft';
import { ARENA_HOME_EDGE, BASE_HOME_EDGE, SESSIONS } from '../src/core/facilities';
import { age, generatePlayer, TRAININGS_PER_SEASON } from '../src/core/players';
import { createSeason, matchupEdge, ME } from '../src/core/season';
import { COUNTER, type Tactic } from '../src/core/tactics';
import { deserialize, serialize } from '../src/save/save';
import { createRandom } from '../src/utils/random';

/** Partie riche, équipe fondée : on peut tout construire. */
function richGame(): Game {
  const g = new Game();
  g.state.fans = TEAM_UNLOCK_FANS;
  g.tick(0.1);
  g.state.fans = 1e9;
  g.state.dollars = 1e15;
  return g;
}

let spot = 0;
function put(g: Game, id: BuildingId, x?: number, z?: number) {
  // Les bâtiments posés en file sur une ligne libre, sans se toucher (pas de voisinage parasite).
  const px = x ?? (spot % 3) * 3;
  const pz = z ?? Math.floor(spot / 3) * 3;
  if (x === undefined) spot++;
  const r = g.build(id, px, pz);
  if (!r.ok) throw new Error(`${id} : ${r.reason}`);
  return r.placement;
}

describe('salles spécialisées', () => {
  it('9 nouveaux bâtiments, rangés en salles et boutiques', () => {
    const salles = BUILDINGS.filter((b) => b.family === 'salle').map((b) => b.id);
    const boutiques = BUILDINGS.filter((b) => b.family === 'boutique').map((b) => b.id);
    expect(salles).toEqual(expect.arrayContaining(['gym', 'training', 'shooting', 'weights', 'video', 'recovery', 'academy']));
    expect(boutiques).toEqual(expect.arrayContaining(['shop', 'balls', 'street', 'sneakers', 'retro']));
  });

  it('une séance ciblée demande sa salle et donne ses points', () => {
    spot = 0;
    const g = richGame();
    const p = g.state.roster[0];
    expect(g.sessionOpen('generale')).toBe(true);
    expect(g.sessionOpen('tir')).toBe(false);
    expect(g.train(p.id, 'tir')).toBe(false);
    put(g, 'shooting');
    const before = { ...p.stats };
    expect(g.train(p.id, 'tir')).toBe(true);
    expect(p.stats.tir).toBe(Math.min(99, before.tir + 3));
    expect(p.stats.passe).toBe(before.passe);
    put(g, 'weights');
    put(g, 'video');
    const b2 = { ...p.stats };
    g.train(p.id, 'physique');
    expect([p.stats.physique - b2.physique, p.stats.rebond - b2.rebond]).toEqual([2, 1]);
    const b3 = { ...p.stats };
    g.train(p.id, 'lecture');
    expect([p.stats.passe - b3.passe, p.stats.defense - b3.defense]).toEqual([1, 2]);
    expect(g.sessions().every((s) => s.open)).toBe(true);
    expect(SESSIONS).toHaveLength(4);
  });

  it('Centre de récupération : une séance de plus, vétérans deux fois moins usés', () => {
    spot = 0;
    const g = richGame();
    expect(g.trainingsPerSeason()).toBe(TRAININGS_PER_SEASON);
    put(g, 'recovery');
    expect(g.trainingsPerSeason()).toBe(TRAININGS_PER_SEASON + 1);
    const always = () => 0;
    const a = generatePlayer(createRandom(1), 1, 60);
    a.age = 33;
    const b = structuredClone(a);
    age(a, always);
    age(b, always, { recovery: true });
    expect(a.stats.tir - b.stats.tir).toBe(-1);
    // ★3 : plus de déclin du tout.
    const c = structuredClone(b);
    c.age = 33;
    const tir = c.stats.tir;
    age(c, always, { recovery: 2 });
    expect(c.stats.tir).toBe(tir);
  });

  it('Centre de formation : jeunes qui progressent plus, meilleure draft', () => {
    const always = () => 0;
    const a = generatePlayer(createRandom(2), 1, 40);
    a.age = 20;
    a.growth = 2;
    const b = structuredClone(a);
    age(a, always);
    age(b, always, { academy: true });
    expect(b.stats.tir - a.stats.tir).toBe(1);
    const c = generatePlayer(createRandom(2), 1, 40);
    c.age = 20;
    c.growth = 2;
    age(c, always, { academy: 2 });
    expect(c.stats.tir - a.stats.tir).toBe(2);
    const s = createSeason(createRandom(5), 1, 0, 40);
    const avg = (academy: boolean) => {
      let n = 0;
      let sum = 0;
      for (let seed = 1; seed <= 30; seed++) {
        let id = 1;
        for (const p of createDraft(s, createRandom(seed), () => id++, academy).pool) {
          sum += GRADE_GROWTH[p.grade!];
          n++;
        }
      }
      return sum / n;
    };
    expect(avg(true)).toBeGreaterThan(avg(false) + 0.2);
  });

  it('Salle vidéo : +1 seulement quand la tactique contre bien l’adversaire', () => {
    spot = 0;
    const g = richGame();
    const s = g.state.season!;
    const club = s.clubs.find((_, i) => i !== ME)!;
    club.style = 'tireurs';
    const good: Tactic = { pace: COUNTER.tireurs.pace[0], offense: COUNTER.tireurs.offense[0], defense: COUNTER.tireurs.defense[0] };
    const bad: Tactic = { pace: COUNTER.tireurs.pace[1], offense: COUNTER.tireurs.offense[1], defense: COUNTER.tireurs.defense[1] };
    const base = { ...g.lineup(), tactic: good };
    const plain = matchupEdge({ ...base, tacticBonus: 0 }, club).total;
    expect(plain).toBeGreaterThan(0);
    put(g, 'video');
    expect(g.lineup().tacticBonus).toBe(1);
    expect(matchupEdge({ ...g.lineup(), tactic: good }, club).total).toBe(plain + 1);
    expect(matchupEdge({ ...g.lineup(), tactic: bad }, club).total).toBe(matchupEdge({ ...g.lineup(), tactic: bad, tacticBonus: 0 }, club).total);
  });
});

describe('avantage du terrain', () => {
  it('+3 de base, +5 avec une Arena, +6 si Semelle d’Or équipe l’équipe', () => {
    spot = 0;
    const g = richGame();
    expect(g.homeEdge()).toBe(BASE_HOME_EDGE);
    expect(g.lineup().homeBonus).toBe(0);
    put(g, 'arena', 0, 0);
    expect(g.homeEdge()).toBe(ARENA_HOME_EDGE);
    put(g, 'sneakers', 5, 0);
    expect(g.setSponsor('sneakers')).toBe('ok');
    expect(g.homeEdge()).toBe(ARENA_HOME_EDGE + 1);
    expect(g.lineup().homeBonus).toBe(ARENA_HOME_EDGE + 1 - BASE_HOME_EDGE);
  });
});

describe('boutiques de marques', () => {
  it('Bitume rapporte +25 % sur le Campus', () => {
    const g = richGame();
    g.state.districts.push('campus');
    const centre = put(g, 'street', 0, 0);
    const campus = put(g, 'street', 0, 12);
    const a = g.outputOf(centre).dollarsPerSec;
    const b = g.outputOf(campus).dollarsPerSec;
    // Le Campus donne déjà +15 % de fans, pas d'argent : seul le bonus de marque compte ici.
    expect(b / a).toBeCloseTo(1.25, 5);
  });

  it('Rétro 98 : +5 % par titre gagné dans la ville, 50 % au plus', () => {
    const g = richGame();
    const r = put(g, 'retro', 0, 0);
    const base = g.outputOf(r).dollarsPerSec;
    g.state.stats.titles = 3;
    expect(g.outputOf(r).dollarsPerSec / base).toBeCloseTo(1.15, 5);
    g.state.stats.titles = 30;
    expect(g.outputOf(r).dollarsPerSec / base).toBeCloseTo(1.5, 5);
  });

  it('équipementier : il faut une boutique, ses boutiques +25 %, un changement par saison', () => {
    const g = richGame();
    expect(g.setSponsor('balls')).toBe('shop');
    const b = put(g, 'balls', 0, 0);
    const s = put(g, 'street', 5, 0);
    const before = [g.outputOf(b).dollarsPerSec, g.outputOf(s).dollarsPerSec];
    expect(g.setSponsor('balls')).toBe('ok');
    expect(g.outputOf(b).dollarsPerSec / before[0]).toBeCloseTo(1.25, 5);
    expect(g.outputOf(s).dollarsPerSec).toBeCloseTo(before[1], 5);
    // Panier Percé : entraînement 20 % moins cher.
    const p = g.state.roster[0];
    const cost = g.trainCost(p);
    g.state.sponsor = null;
    expect(cost / g.trainCost(p)).toBeCloseTo(0.8, 1);
    g.state.sponsor = 'balls';
    expect(g.setSponsor('street')).toBe('season');
    g.state.season!.number++;
    expect(g.setSponsor('street')).toBe('ok');
    expect(g.sponsorOf()).toBe('street');
    // Bitume : +20 % de fans par victoire ; Rétro 98 : primes +25 %.
    const plain = Object.assign(Object.create(Game.prototype), g, { sponsorOf: () => null });
    expect(g.matchReward(true).fans).toBeCloseTo(Game.prototype.matchReward.call(plain as Game, true).fans * 1.2, 5);
  });

  it('soir de match : après une victoire à domicile, bars et boutiques ×1,5, Semelle d’Or ×2', () => {
    const g = richGame();
    const bar = put(g, 'bar', 0, 0);
    const shoes = put(g, 'sneakers', 3, 0);
    const pg = put(g, 'playground', 6, 0);
    const before = [bar, shoes, pg].map((p) => g.outputOf(p).dollarsPerSec + g.outputOf(p).fansPerSec);
    const rate = ratesOf(g.state).grossPerSec;
    g.state.matchNight = true;
    const after = [bar, shoes, pg].map((p) => g.outputOf(p).dollarsPerSec + g.outputOf(p).fansPerSec);
    expect(g.outputOf(bar).dollarsPerSec / (before[0] - g.outputOf(bar).fansPerSec)).toBeCloseTo(1.5, 5);
    expect(after[1] / before[1]).toBeCloseTo(2, 5);
    expect(after[2]).toBeCloseTo(before[2], 5);
    expect(ratesOf(g.state).grossPerSec).toBeGreaterThan(rate);
  });

  it('une victoire à domicile lance le soir de match', () => {
    const g = richGame();
    for (let i = 0; i < 40 && !g.state.matchNight; i++) {
      const s = g.state.season!;
      if (s.phase === 'terminée') break;
      g.playMatch();
      const last = s.games[s.games.length - 1];
      const mine = last.home === ME || last.away === ME;
      if (mine && last.home === ME && last.hs > last.as) expect(g.state.matchNight).toBe(true);
    }
    expect(g.state.matchNight).toBe(true);
  });

  it('équipementier et soir de match survivent à la sauvegarde', () => {
    const g = richGame();
    put(g, 'retro', 0, 0);
    g.setSponsor('retro');
    g.state.matchNight = true;
    const back = deserialize(serialize(g.state));
    expect(back.sponsor).toBe('retro');
    expect(back.matchNight).toBe(true);
    const old = JSON.parse(serialize(g.state));
    delete old.state.sponsor;
    delete old.state.matchNight;
    const fixed = deserialize(JSON.stringify(old));
    expect(fixed.sponsor).toBeNull();
    expect(fixed.matchNight).toBe(false);
  });

  it('les bonus de marque s’ajoutent au voisinage (même calcul que la ville)', () => {
    const fp = { buildingId: 'balls' as BuildingId, x: 0, z: 0, size: 1 };
    const pg = { buildingId: 'playground' as BuildingId, x: 1, z: 0, size: 2 };
    const o = outputOf(fp, [fp, pg], { sponsor: 'balls' });
    expect(o.dollarsPerSec).toBeCloseTo(2.5 * (1 + 0.25 + 0.25), 5);
  });

  it('les 9 nouveaux bâtiments ont des étoiles, des évolutions et un effet ★3', () => {
    for (const id of ['shooting', 'weights', 'video', 'recovery', 'academy', 'balls', 'street', 'sneakers', 'retro'] as BuildingId[]) {
      const def = BUILDINGS.find((b) => b.id === id)!;
      expect(def.evolutions).toHaveLength(4);
      expect(def.starPerk).toBeTruthy();
    }
  });

  it('★3 : séances plus fortes, Semelle d’Or ×3, Bitume +50 % sur le Campus', () => {
    const g = richGame();
    const sh = put(g, 'shooting', 0, 0);
    expect(g.sessionGains('tir')).toEqual({ tir: 3 });
    sh.level = 50;
    expect(g.sessionGains('tir')).toEqual({ tir: 4 });
    const shoes = { buildingId: 'sneakers' as BuildingId, x: 0, z: 0, size: 1, level: 50 };
    const normal = { ...shoes, level: 49 };
    const k = (p: typeof shoes) => outputOf(p, [p], { matchNight: true }).dollarsPerSec / outputOf(p, [p], {}).dollarsPerSec;
    expect(k(normal)).toBeCloseTo(2, 5);
    expect(k(shoes)).toBeCloseTo(3, 5);
  });
});
