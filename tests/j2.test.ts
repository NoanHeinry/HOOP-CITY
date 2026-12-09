import { describe, expect, it } from 'vitest';
import { Game, MATCH_INTERVAL, newGameState, TEAM_UNLOCK_FANS } from '../src/core/game';
import { DEFAULT_IDENTITY } from '../src/core/identity';
import { generatePlayer, overall, starters, teamRating } from '../src/core/players';
import { trophiesFor } from '../src/core/prestige';
import { BALANCE } from '../src/data/buildings';
import { createSeason, ME, playNext, winChance } from '../src/core/season';
import { deserialize } from '../src/save/save';
import { createRandom } from '../src/utils/random';

describe('joueurs', () => {
  it('sont reproductibles avec la même graine', () => {
    expect(generatePlayer(createRandom(42), 1, 50)).toEqual(generatePlayer(createRandom(42), 1, 50));
  });
  it('ont des caractéristiques entre 1 et 99', () => {
    const rnd = createRandom(7);
    for (let i = 0; i < 200; i++) {
      const p = generatePlayer(rnd, i, 95);
      for (const v of Object.values(p.stats)) expect(v).toBeGreaterThanOrEqual(1), expect(v).toBeLessThanOrEqual(99);
    }
  });
  it('les titulaires couvrent un poste chacun quand c’est possible', () => {
    const rnd = createRandom(3);
    const roster = (['MEN', 'ARR', 'AIL', 'AF', 'PIV'] as const).map((pos, i) => generatePlayer(rnd, i, 50, pos));
    expect(new Set(starters(roster).map((p) => p.position)).size).toBe(5);
    const avg = roster.reduce((s, p) => s + overall(p), 0) / 5;
    expect(teamRating(roster)).toBe(Math.round(avg + 3));
  });
});

describe('saison', () => {
  it('une équipe plus forte gagne plus souvent', () => {
    expect(winChance(70, 60, false)).toBeGreaterThan(0.6);
    expect(winChance(50, 60, false)).toBeLessThan(0.4);
  });
  it('14 journées, puis playoffs ou fin, et un champion à la fin', () => {
    const rnd = createRandom(11);
    const s = createSeason(rnd, 1, 0, 60);
    expect(s.rounds).toHaveLength(14);
    const me = { players: (['MEN', 'ARR', 'AIL', 'AF', 'PIV'] as const).map((pos, i) => generatePlayer(rnd, i + 1, 40, pos)), rating: 60 };
    for (let i = 0; i < 30 && s.phase !== 'terminée'; i++) playNext(s, rnd, me);
    expect(s.phase).toBe('terminée');
    expect(s.champion).not.toBeNull();
    const games = s.clubs.reduce((n, c) => n + c.wins + c.losses, 0);
    expect(games).toBe(14 * 8);
  });
});

describe('équipe dans le jeu', () => {
  it('est fondée à 100 fans, attend son identité, puis joue quand le joueur lance le match', () => {
    const g = new Game();
    g.state.fans = TEAM_UNLOCK_FANS;
    g.tick(0.1);
    expect(g.state.roster).toHaveLength(5);
    expect(g.state.season).not.toBeNull();
    // Pas d'identité : aucun match, même après longtemps.
    g.tick(MATCH_INTERVAL * 10);
    expect(g.matchBlocker()).toBe('identity');
    expect(g.playNextMatch()).toBe(false);
    expect(g.state.season!.details).toHaveLength(0);
    // Équipe créée : le premier match est prêt tout de suite, mais ne se joue pas seul.
    g.setIdentity(DEFAULT_IDENTITY);
    expect(g.matchReady()).toBe(true);
    g.tick(MATCH_INTERVAL * 3);
    expect(g.state.season!.details).toHaveLength(0);
    expect(g.playNextMatch()).toBe(true);
    expect(g.state.stats.wins + g.state.stats.losses).toBe(1);
    // Ensuite, les joueurs se reposent avant le match suivant.
    expect(g.matchBlocker()).toBe('rest');
    expect(g.playNextMatch()).toBe(false);
    g.events.length = 0;
    g.tick(MATCH_INTERVAL);
    expect(g.matchReady()).toBe(true);
    expect(g.events.some((e) => e.kind === 'ready')).toBe(true);
    expect(g.state.stats.wins + g.state.stats.losses).toBe(1);
    expect(g.state.season!.details).toHaveLength(1);
    const game = g.state.season!.games[g.state.season!.details[0].game];
    expect(game.home === ME || game.away === ME).toBe(true);
  });
  it('les matchs automatiques se débloquent à la première montée de ligue', () => {
    const g = new Game();
    g.state.fans = TEAM_UNLOCK_FANS;
    g.tick(0.1);
    g.setIdentity(DEFAULT_IDENTITY);
    expect(g.autoUnlocked()).toBe(false);
    expect(g.setAutoPlay(true)).toBe(false);
    g.state.tier = 1;
    expect(g.setAutoPlay(true)).toBe(true);
    g.tick(0.1);
    expect(g.state.season!.details).toHaveLength(1);
    g.tick(MATCH_INTERVAL);
    expect(g.state.season!.details).toHaveLength(2);
    g.setAutoPlay(false);
    g.tick(MATCH_INTERVAL * 3);
    expect(g.state.season!.details).toHaveLength(2);
  });
  it('entraîner coûte des dollars et améliore le joueur', () => {
    const g = new Game();
    g.state.fans = TEAM_UNLOCK_FANS;
    g.tick(0.1);
    const p = g.state.roster[0];
    const before = overall(p);
    g.state.dollars = 1e6;
    expect(g.train(p.id)).toBe(true);
    expect(overall(p)).toBeGreaterThanOrEqual(before);
    expect(g.state.dollars).toBeLessThan(1e6);
  });
});

describe('hors ligne et prestige', () => {
  it('les gains hors ligne sont plafonnés à 8 h', () => {
    const g = new Game();
    g.state.dollars = 1000;
    g.build('snack', 0, 0);
    const gains = g.applyOffline(48 * 3600);
    expect(gains.seconds).toBe(8 * 3600);
    expect(gains.dollars).toBeCloseTo(8 * 3600);
  });
  it('déménager donne des trophées et garde les bonus', () => {
    const g = new Game();
    g.state.totalFans = 4 * BALANCE.prestigeFans;
    expect(trophiesFor(4 * BALANCE.prestigeFans)).toBe(2);
    g.state.upgrades.marketing = 1;
    expect(g.relocate()).toBe(2);
    expect(g.state.trophies).toBe(2);
    expect(g.state.upgrades.marketing).toBe(1);
    expect(g.state.placements).toHaveLength(0);
    expect(g.state.relocations).toBe(1);
  });
});

describe('migration de sauvegarde', () => {
  it('une sauvegarde J1 (v1) se charge en v2', () => {
    const v1 = JSON.stringify({ version: 1, savedAt: 0, state: { dollars: 500, fans: 42, totalDollars: 900, placements: [{ id: 1, buildingId: 'snack', x: 0, z: 0, size: 1, rotation: 0 }] } });
    const s = deserialize(v1);
    expect(s.dollars).toBe(500);
    expect(s.totalFans).toBe(42);
    expect(s.roster).toEqual([]);
    expect(s.upgrades).toEqual(newGameState().upgrades);
    expect(new Game(s).state.placements).toHaveLength(1);
  });
});

describe('composition', () => {
  it('échange un remplaçant avec un titulaire, puis revient en automatique', () => {
    const g = new Game();
    g.state.fans = 1000;
    g.tick(0.1);
    const rnd = createRandom(5);
    const extra = generatePlayer(rnd, 999, 1, 'MEN');
    g.state.roster.push(extra);
    const five = g.starters().map((p) => p.id);
    const out = five[2];
    expect(g.swap(extra.id, out)).toBe(true);
    expect(g.starters().map((p) => p.id)).toContain(extra.id);
    expect(g.starters().map((p) => p.id)).not.toContain(out);
    expect(g.swap(five[0], five[1])).toBe(true);
    expect(g.starters()[0].id).toBe(five[1]);
    g.autoLineup();
    expect(g.state.lineup).toEqual([]);
    g.release(extra.id);
    expect(g.starters()).toHaveLength(5);
  });
});
