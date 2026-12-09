import { describe, expect, it } from 'vitest';
import { Game, albumBonus, multiplierOf } from '../src/core/game';
import { levelMultiplier, neighborBonus, starsOf } from '../src/core/adjacency';
import { BALANCE, evolutionName, STAR_BUILDINGS, type BuildingId } from '../src/data/buildings';

const rich = (g: Game) => {
  g.state.dollars = 1e15;
  return g;
};

describe('étoiles des bâtiments', () => {
  it('les paliers 10, 25, 50, 100 donnent ★1 à ★4 et doublent la production', () => {
    expect([1, 9, 10, 24, 25, 50, 99, 100].map(starsOf)).toEqual([0, 0, 1, 1, 2, 3, 3, 4]);
    expect(levelMultiplier(10) / levelMultiplier(9)).toBeCloseTo((10 * 2) / 9);
    expect(evolutionName('snack', 0)).toBe('Stand de snacks');
    expect(evolutionName('snack', 1)).toBe('Food-truck');
  });

  it('le niveau max suit la ligue : une étoile de plus par ligue', () => {
    const g = new Game();
    expect([0, 1, 2, 3, 4].map((t) => g.maxLevel(t))).toEqual(BALANCE.tierMaxLevel);
  });

  it("« jusqu'à ★ » achète tous les niveaux d'un coup et verse la prime d'inauguration", () => {
    const g = rich(new Game());
    const b = g.build('snack', 0, 0);
    if (!b.ok) throw new Error('construction');
    expect(g.nextStarTarget(b.placement.id)).toBe(10);
    const { levels, cost } = g.levelUpToCost(b.placement.id, 10);
    expect(levels).toBe(9);
    const before = g.state.dollars;
    expect(g.levelUpTo(b.placement.id, 10)).toBe(9);
    const star = g.events.find((e) => e.kind === 'star');
    expect(star && star.kind === 'star' && star.stars).toBe(1);
    expect(star && star.kind === 'star' && star.dollars).toBeGreaterThan(0);
    expect(g.state.dollars).toBeCloseTo(before - cost + (star?.kind === 'star' ? star.dollars : 0), 0);
    expect(g.state.album?.snack).toBe(1);
  });

  it('un voisin étoilé donne plus, chaque voisin compte, et un ensemble complet double la mise', () => {
    const snack = { buildingId: 'snack' as const, x: 0, z: 0, size: 1 };
    const pg = { buildingId: 'playground' as const, x: 1, z: 0, size: 2, level: 1 };
    expect(neighborBonus(snack, [snack, pg]).bonus).toBeCloseTo(0.2);
    expect(neighborBonus(snack, [snack, { ...pg, level: 50 }]).bonus).toBeCloseTo(0.2 * 2.5);
    expect(neighborBonus(snack, [snack, { ...pg, x: 2 }]).bonus).toBe(0);
    const pg2 = { ...pg, x: 0, z: 1 };
    expect(neighborBonus(snack, [snack, pg, pg2]).bonus).toBeCloseTo(0.4);
    // Snack entouré de ses trois voisins favorables : ensemble complet.
    const gym = { buildingId: 'gym' as const, x: -2, z: 0, size: 2 };
    const arena = { buildingId: 'arena' as const, x: -1, z: -3, size: 3 };
    const full = neighborBonus(snack, [snack, pg, gym, arena]);
    expect(full.combo).toBe(true);
    expect(full.bonus).toBeCloseTo(0.2 + 0.2 + 0.3 + BALANCE.comboBonus);
  });

  it('un voisin gênant fait perdre de la production', () => {
    const pg = { buildingId: 'playground' as const, x: 0, z: 0, size: 2 };
    const bar = { buildingId: 'bar' as const, x: 2, z: 0, size: 1 };
    const b = neighborBonus(pg, [pg, bar]);
    expect(b.bonus).toBeLessThan(0);
    expect(b.nuisances).toEqual(['bar']);
  });

  it('un Monument (★4) donne +3 % à toute la ville et laisse un plan pour la ville suivante', () => {
    const g = rich(new Game());
    g.state.tier = 4;
    const b = g.build('snack', 0, 0);
    if (!b.ok) throw new Error('construction');
    const m0 = multiplierOf(g.state);
    g.levelUpTo(b.placement.id, 100);
    expect(multiplierOf(g.state) / m0).toBeCloseTo(1 + BALANCE.monumentBonus);
    expect(g.hasPlan('snack')).toBe(true);
    g.state.totalFans = 1e12;
    g.relocate();
    expect(g.state.album?.snack).toBe(4);
    g.state.dollars = 1e6;
    const again = g.build('snack', 0, 0);
    expect(again.ok && again.placement.level).toBe(10);
  });

  it("l'album donne +10 % par colonne complète", () => {
    expect(albumBonus({})).toBe(0);
    // Tous les types à ★2, sauf l'Arena à ★1 : une seule colonne complète.
    const all: Partial<Record<BuildingId, number>> = Object.fromEntries(STAR_BUILDINGS().map((id) => [id, id === 'arena' ? 1 : 2]));
    expect(albumBonus(all)).toBeCloseTo(0.1);
    expect(albumBonus({ ...all, arena: 2 })).toBeCloseTo(0.2);
  });

  it("le ballon d'or apparaît, se ramasse et disparaît s'il est ignoré", () => {
    const g = rich(new Game());
    g.build('snack', 0, 0);
    g.build('snack', 2, 0);
    g.build('snack', 4, 0);
    for (let i = 0; i < 300 && !g.state.ball; i++) g.tick(1);
    expect(g.state.ball).toBeTruthy();
    const r = g.collectBall();
    expect(r).not.toBeNull();
    expect(g.state.ball).toBeNull();
    for (let i = 0; i < 300 && !g.state.ball; i++) g.tick(1);
    for (let i = 0; i < 30; i++) g.tick(1);
    expect(g.state.ball).toBeNull();
  });
});
