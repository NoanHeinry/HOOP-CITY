import { it } from 'vitest';
import { simulate } from './autoplay';
it('attentes', () => {
  const out: string[] = [];
  let lastLv = 0, lastN = 0, since = 0;
  simulate(12, 1, 10, (t, g) => {
    const st = g.state;
    const lv = st.placements.reduce((s, p) => s + (p.level ?? 1), 0);
    if (lv !== lastLv || st.placements.length !== lastN) { lastLv = lv; lastN = st.placements.length; since = t; return; }
    if (t - since === 600) {
      const costs = st.placements.map((p) => g.levelUpCost(p.id)).filter((c): c is number => c !== null);
      const capped = st.placements.length - costs.length;
      out.push(`${(t / 60).toFixed(0)} min: ligue ${st.tier} max ${g.maxLevel()} bât ${st.placements.length} au max ${capped} | $ ${st.dollars.toExponential(2)} | +1 le moins cher ${costs.length ? Math.min(...costs).toExponential(2) : '-'} | $/s ${g.rates().dollarsPerSec.toExponential(2)} | prochain match ${Math.round(st.nextMatchIn)} s`);
    }
  });
  process.stderr.write(out.join('\n') + '\n');
}, 900000);
