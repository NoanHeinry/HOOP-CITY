import { it } from 'vitest';
import { simulate } from './autoplay';
import { cityOutput } from '../src/core/adjacency';
import { contextOf, GRID_SIZE } from '../src/core/game';
import { CityGrid, type Placement } from '../src/core/grid';
import { createRandom } from '../src/utils/random';
import { DISTRICTS } from '../src/data/buildings';

/** Même ville, mêmes niveaux, bâtiments reposés au hasard : combien vaut le placement ? */
it('placement', () => {
  const out: string[] = [];
  simulate(3, 1, 10, (t, g) => {
    if (t % 1800 !== 1740) return;
    const st = g.state;
    const ctx = contextOf(st);
    const val = (ps: readonly Placement[]) => { const o = cityOutput(ps, ctx); return o.dollarsPerSec + 6 * o.fansPerSec; };
    const mine = val(st.placements);
    let sum = 0;
    const N = 10;
    for (let k = 0; k < N; k++) {
      const rnd = createRandom(1000 + k);
      const grid = new CityGrid(GRID_SIZE, GRID_SIZE);
      grid.setUsable((x, z) => DISTRICTS.some((d) => st.districts.includes(d.id) && x >= d.x && z >= d.z && x < d.x + d.size && z < d.z + d.size));
      const ps: Placement[] = [];
      const order = [...st.placements].sort((a, b) => b.size - a.size);
      for (const p of order) {
        for (let tries = 0; tries < 2000; tries++) {
          const x = Math.floor(rnd() * GRID_SIZE), z = Math.floor(rnd() * GRID_SIZE);
          const q = grid.place(p.buildingId, x, z, p.size, 0);
          if (q) { q.level = p.level; ps.push(q); break; }
        }
      }
      sum += val(ps);
    }
    // Ville optimisée : échanges de bâtiments de même taille tant que ça rapporte.
    const opt = st.placements.map((p) => ({ ...p }));
    let cur = val(opt);
    const r2 = createRandom(7);
    for (let it = 0; it < 6000; it++) {
      const a = opt[Math.floor(r2() * opt.length)], b = opt[Math.floor(r2() * opt.length)];
      if (a === b || a.size !== b.size || a.buildingId === b.buildingId) continue;
      const sw = () => { const t = a.buildingId, l = a.level; a.buildingId = b.buildingId; a.level = b.level; b.buildingId = t; b.level = l; };
      sw();
      const v = val([...opt]);
      if (v > cur) cur = v; else sw();
    }
    out.push(`  optimisé ${cur.toExponential(2)} → +${((cur / (sum / N) - 1) * 100).toFixed(0)} % sur le hasard`);
    out.push(`${(t / 3600).toFixed(1)} h, ligue ${st.tier}, ${st.placements.length} bât. : réfléchi ${mine.toExponential(2)}, hasard ${(sum / N).toExponential(2)} → +${((mine / (sum / N) - 1) * 100).toFixed(0)} %`);
  }, 'malin', undefined, 'malin', false);
  process.stderr.write(out.join('\n') + '\n');
}, 600000);
