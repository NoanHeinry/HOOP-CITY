import { it } from 'vitest';
import { cityOutput, outputOf } from '../src/core/adjacency';
import { contextOf, ratesOf } from '../src/core/game';
import { simulate } from './autoplay';

/** Mesures de la progression : part des bâtiments du début, part de la billetterie, attentes. Lancer : npx vitest run --config vitest.sim.config.ts scripts/baseline.sim.ts */
const HOURS = Number(process.env.SIM_HOURS ?? 12);
it('mesures de progression', () => {
  const out: string[] = [];
  const r = simulate(HOURS, 1, 10, (t, g) => {
    if (t % 1800 !== 0 || t === 0) return;
    const st = g.state;
    let tot = 0;
    let early = 0;
    const lv: Record<string, number> = {};
    for (const p of st.placements) {
      const o = outputOf(p, st.placements, contextOf(st));
      const v = o.dollarsPerSec + 6 * o.fansPerSec;
      tot += v;
      if (['snack', 'playground', 'shop'].includes(p.buildingId)) early += v;
      lv[p.buildingId] = Math.max(lv[p.buildingId] ?? 0, p.level ?? 1);
    }
    const rr = ratesOf(st);
    const ctx = contextOf(st);
    const all = cityOutput(st.placements, ctx);
    const without = cityOutput(st.placements.filter((p) => !['snack', 'playground', 'shop'].includes(p.buildingId)), ctx);
    const val = (o: typeof all) => o.dollarsPerSec + 6 * o.fansPerSec;
    const lost = 1 - val(without) / val(all);
    const ticket = rr.ticketsPerSec;
    const city = rr.grossPerSec / rr.multiplier - ticket;
    out.push(`${(t / 3600).toFixed(1)} h | dém. ${st.relocations} | ligue ${st.tier} | début ${((early / tot) * 100).toFixed(0)} % (sans eux −${(lost * 100).toFixed(0)} %) | places ${Math.round(rr.seats)} / fans ${Math.round(st.fans)} | billetterie ${((ticket / (ticket + city)) * 100).toFixed(0)} % | niv. max ${JSON.stringify(lv)} | album ${JSON.stringify(st.album)}`);
  });
  for (const h of r.hours) out.push(`h${h.hour}: achats ${h.purchases}, plus longue attente ${Math.round(h.longestWait / 60)} min, $/s ${h.dollarsPerSec}, ligue ${h.tier}, dém. ${h.relocations}`);
  for (const m of r.milestones) out.push(`${(m.t / 60).toFixed(1)} min : ${m.label}`);
  for (const h of [1, 2]) {
    const a = simulate(h, 1, 10, undefined, 'malin', undefined, 'malin', false);
    const b = simulate(h, 1, 10, undefined, 'malin', undefined, 'hasard', false);
    out.push(`Placement à ${h} h sans déménager : malin ${a.hours[h - 1].dollarsPerSec} $/s, hasard ${b.hours[h - 1].dollarsPerSec} $/s`);
  }
  process.stderr.write(out.join('\n') + '\n');
}, 900_000);
