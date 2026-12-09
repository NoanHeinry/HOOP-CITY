import { describe, expect, it } from 'vitest';
import { neighborBonus, touches } from '../src/core/adjacency';
import { Game, newGameState, ratesOf } from '../src/core/game';
import { deserialize } from '../src/save/save';

describe('voisinage', () => {
  it('deux emprises se touchent par un côté, pas par un coin', () => {
    const a = { buildingId: 'bar' as const, x: 2, z: 2, size: 1 };
    expect(touches(a, { buildingId: 'gym', x: 3, z: 2, size: 2 })).toBe(true);
    expect(touches(a, { buildingId: 'gym', x: 3, z: 3, size: 2 })).toBe(false);
    expect(touches(a, { buildingId: 'gym', x: 0, z: 1, size: 2 })).toBe(true);
  });
  it('un bar à côté d’un gymnase rapporte 20 % de plus, et chaque gymnase compte', () => {
    const bar = { buildingId: 'bar' as const, x: 2, z: 2, size: 1 };
    const gyms = [
      { buildingId: 'gym' as const, x: 3, z: 2, size: 2 },
      { buildingId: 'gym' as const, x: 0, z: 2, size: 2 },
    ];
    expect(neighborBonus(bar, gyms.slice(0, 1))).toEqual({ bonus: 0.2, from: ['gym'], nuisances: [], combo: false });
    expect(neighborBonus(bar, gyms).bonus).toBeCloseTo(0.4);
  });
  it('la production de la ville en tient compte', () => {
    const g = new Game();
    g.state.dollars = 1e6;
    g.state.fans = 1e4;
    expect(g.build('bar', 2, 2).ok).toBe(true);
    const before = ratesOf({ ...g.state, fans: 0 }).dollarsPerSec;
    const p = g.preview('gym', 3, 2);
    expect(p.boosts.map((b) => b.placement.buildingId)).toEqual(['bar']);
    expect(g.build('gym', 3, 2).ok).toBe(true);
    const after = ratesOf({ ...g.state, fans: 0 }).dollarsPerSec;
    // bar 9 $/s +20 % (1,8) ; gymnase 3 $/s +10 % grâce au bar (0,3)
    expect(after - before).toBeCloseTo(3 + 1.8 + 0.3, 5);
  });
});

describe('quartiers', () => {
  it('le port est fermé au départ, puis s’ouvre avec 5 victoires et 5 000 $', () => {
    const g = new Game();
    expect(g.grid.canPlace(13, 1, 1)).toBe(false);
    g.state.dollars = 10000;
    expect(g.unlockDistrict('port')).toBe(false);
    g.state.stats.wins = 5;
    expect(g.districtStatus('port').canUnlock).toBe(true);
    expect(g.unlockDistrict('port')).toBe(true);
    expect(g.state.dollars).toBe(5000);
    expect(g.grid.canPlace(13, 1, 1)).toBe(true);
    // L'eau entre deux quartiers reste inconstructible.
    expect(g.grid.canPlace(10, 1, 1)).toBe(false);
  });
  it('les bâtiments du port rapportent 15 % d’argent en plus', () => {
    const g = new Game();
    g.state.dollars = 1e6;
    g.state.stats.wins = 5;
    g.unlockDistrict('port');
    g.build('snack', 15, 5);
    expect(ratesOf({ ...g.state, fans: 0 }).dollarsPerSec).toBeCloseTo(1.15, 5);
  });
  it('une ancienne sauvegarde (v2) garde sa ville dans le centre-ville', () => {
    const old = { ...newGameState(), placements: [{ id: 1, buildingId: 'snack', x: 9, z: 9, size: 1, rotation: 0 }] } as Record<string, unknown>;
    delete old.districts;
    const state = deserialize(JSON.stringify({ version: 2, savedAt: 0, state: old }));
    expect(state.districts).toEqual(['centre']);
    expect(new Game(state).state.placements).toHaveLength(1);
  });
});
