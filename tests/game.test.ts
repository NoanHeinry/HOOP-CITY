import { describe, expect, it } from 'vitest';
import { costOf, Game, newGameState, ratesOf } from '../src/core/game';
import { BALANCE, getBuilding } from '../src/data/buildings';
import { deserialize, serialize } from '../src/save/save';

describe('coûts', () => {
  it('le premier exemplaire coûte le prix de base', () => {
    expect(costOf('snack', 0)).toBe(getBuilding('snack').baseCost);
  });
  it('chaque exemplaire coûte 15 % de plus que le précédent', () => {
    expect(costOf('shop', 1)).toBe(Math.ceil(250 * BALANCE.costGrowth));
    expect(costOf('shop', 10)).toBeGreaterThan(costOf('shop', 9));
  });
});

describe('production', () => {
  it('additionne bâtiments et billetterie', () => {
    const s = newGameState();
    s.fans = 100;
    s.placements = [
      { id: 1, buildingId: 'snack', x: 0, z: 0, size: 1, rotation: 0 },
      { id: 2, buildingId: 'playground', x: 2, z: 2, size: 2, rotation: 0 },
    ];
    const r = ratesOf(s);
    expect(r.dollarsPerSec).toBeCloseTo(1 + 100 * BALANCE.dollarsPerFan);
    expect(r.fansPerSec).toBeCloseTo(0.5);
  });
  it('le temps fait monter les ressources', () => {
    const g = new Game();
    expect(g.build('snack', 0, 0).ok).toBe(true);
    const before = g.state.dollars;
    g.tick(10);
    expect(g.state.dollars).toBeCloseTo(before + 10);
  });
});

describe('construction', () => {
  it('refuse sans argent, sans place ou avant déblocage', () => {
    const g = new Game();
    expect(g.build('arena', 0, 0)).toEqual({ ok: false, reason: 'locked' });
    g.state.dollars = 0;
    expect(g.build('snack', 0, 0)).toEqual({ ok: false, reason: 'money' });
    g.state.dollars = 1000;
    expect(g.build('snack', 0, 0).ok).toBe(true);
    expect(g.build('snack', 0, 0)).toEqual({ ok: false, reason: 'space' });
  });
  it('démolir libère la case et rembourse la moitié', () => {
    const g = new Game();
    const res = g.build('snack', 3, 3);
    if (!res.ok) throw new Error('construction refusée');
    const dollars = g.state.dollars;
    const out = g.demolish(res.placement.id);
    expect(out?.refund).toBe(Math.floor(25 * BALANCE.refundRate));
    expect(g.state.dollars).toBe(dollars + out!.refund);
    expect(g.grid.canPlace(3, 3, 1)).toBe(true);
  });
});

describe('sauvegarde', () => {
  it('fait un aller-retour sans perte', () => {
    const g = new Game();
    g.build('snack', 1, 1);
    g.tick(5);
    const restored = new Game(deserialize(serialize(g.state)));
    expect(restored.state.dollars).toBeCloseTo(g.state.dollars);
    expect(restored.state.placements).toHaveLength(1);
    expect(restored.grid.canPlace(1, 1, 1)).toBe(false);
  });
  it('refuse une sauvegarde abîmée', () => {
    expect(() => deserialize('{"rien":1}')).toThrow();
  });
});
