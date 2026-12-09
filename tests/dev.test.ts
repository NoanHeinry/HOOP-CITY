import { describe, expect, it } from 'vitest';
import { Game } from '../src/core/game';
import * as dev from '../src/core/dev';

describe('menu développeur', () => {
  it('donner des fans fonde l’équipe et compte pour le prestige', () => {
    const g = new Game();
    expect(g.teamFounded()).toBe(false);
    g.devGrant(1e6, 1e5);
    expect(g.teamFounded()).toBe(true);
    expect(g.state.totalFans).toBeGreaterThanOrEqual(1e5);
    expect(g.state.dollars).toBeGreaterThanOrEqual(1e6);
  });

  it('débloque les quartiers et monte les bâtiments au niveau max sans rien coûter', () => {
    const g = new Game();
    dev.unlockDistricts(g);
    expect(g.state.districts).toEqual(expect.arrayContaining(['port', 'campus']));
    g.state.dollars = 1000;
    expect(g.build('snack', 3, 3).ok).toBe(true);
    const before = g.state.dollars;
    expect(dev.maxBuildings(g)).toBe(g.maxLevel() - 1);
    expect(g.state.placements[0].level).toBe(g.maxLevel());
    expect(g.state.dollars).toBeGreaterThanOrEqual(before);
  });

  it('finit la saison puis lance la suivante, contrats et draft compris (1re intersaison guidée)', () => {
    const g = new Game();
    dev.foundTeam(g);
    g.setIdentity(g.identity());
    expect(dev.finishSeason(g)).toBeGreaterThan(10);
    expect(g.state.season!.phase).toBe('terminée');
    expect(dev.nextSeason(g)).toBe(true);
    expect(g.state.season!.number).toBe(2);
    expect(g.state.season!.phase).toBe('saison');
  });

  it('change de ligue et saute l’attente', () => {
    const g = new Game();
    dev.foundTeam(g);
    dev.changeTier(g, 2);
    expect(g.state.tier).toBe(2);
    expect(g.state.season!.tier).toBe(2);
    dev.changeTier(g, -10);
    expect(g.state.tier).toBe(0);
    g.setIdentity(g.identity());
    expect(g.playNextMatch()).toBe(true);
    expect(g.matchReady()).toBe(false);
    dev.skipWait(g);
    g.tick(0.1);
    // Les matchs se lancent à la main : sauter l'attente rend le match prêt tout de suite.
    expect(g.matchReady()).toBe(true);
  });
});
