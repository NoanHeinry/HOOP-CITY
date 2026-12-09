import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { simulate } from './autoplay';
import { serialize } from '../src/save/save';
import type { Game } from '../src/core/game';

/** Sauvegardes pour les captures : une ville jouée (sans déménager) et une vitrine des 4 étoiles. */
it('sauvegardes', () => {
  let snap: Game | null = null;
  simulate(1.25, 1, 10, (t, g) => {
    if (t === 4440) snap = g;
  }, 'malin', undefined, 'malin', false);
  const g = snap! as Game;
  g.state.ball = null;
  g.state.ballIn = 9999;
  writeFileSync('/home/user/pv/save-jouee.json', serialize(g.state));
  // Vitrine : niveaux variés (1, 10, 25, 50, 100) selon la position, pour voir toutes les étoiles.
  const lv = [1, 10, 25, 50, 100];
  for (const p of g.state.placements) if (p.buildingId !== 'tree') p.level = lv[(p.x * 3 + p.z * 7) % 5];
  writeFileSync('/home/user/pv/save-vitrine.json', serialize(g.state));
}, 600000);
