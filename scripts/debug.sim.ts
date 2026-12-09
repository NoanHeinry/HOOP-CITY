import { it } from 'vitest';
import { ratesOf } from '../src/core/game';
import { formatNumber as f } from '../src/utils/format';
import { simulate } from './autoplay';

/** Trace rapide pour régler l'économie : npx vitest run --config vitest.sim.config.ts scripts/debug.sim.ts */
const HOURS = Number(process.env.SIM_HOURS ?? 4);
const EVERY = Number(process.env.SIM_EVERY ?? 600);

it('trace', () => {
  const lines: string[] = [];
  const r = simulate(HOURS, 1, 10, (t, g) => {
    if (t % EVERY) return;
    const x = ratesOf(g.state);
    const counts: Record<string, number> = {};
    for (const p of g.state.placements) counts[p.buildingId] = (counts[p.buildingId] ?? 0) + 1;
    lines.push(
      `${(t / 60).toFixed(0)} min | ${f(g.state.dollars)} $ | ${f(g.state.fans)} fans (tot ${f(g.state.totalFans)}) | ${f(x.dollarsPerSec)} $/s ${f(x.fansPerSec)} f/s x${x.multiplier.toFixed(2)} | ${Object.entries(counts).map(([k, v]) => `${k}${v}`).join(' ')} | lv ${g.state.placements.reduce((s, p) => s + (p.level ?? 1), 0)} | ligue ${g.state.tier} note ${g.teamFounded() ? g.rating() : 0} | tr ${g.state.trophies} dem ${g.state.relocations}`,
    );
  });
  console.log(lines.join('\n'));
  console.log(r.milestones.map((m) => `${(m.t / 60).toFixed(1)} min  ${m.label}`).join('\n'));
}, 600_000);
