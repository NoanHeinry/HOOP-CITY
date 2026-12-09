import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { simulate, type Strategy } from './autoplay';

/**
 * Compare les deux façons de gérer l'équipe sur plusieurs parties :
 * SIM_HOURS=12 npx vitest run --config vitest.sim.config.ts scripts/compare.sim.ts
 */
const HOURS = Number(process.env.SIM_HOURS ?? 12);
const SEEDS = [20261208, 7, 1234, 99, 555];
const time = (t: number) => `${Math.floor(t / 3600)} h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
const KEYS = ['Montée en Ligue régionale', 'Montée en Nationale B', 'Montée en Nationale A', 'Montée en Ligue Urbaine de Basket', 'Déménagement n° 1', 'Déménagement n° 3', 'Déménagement n° 5'];

it.skipIf(process.env.SIM_ONLY === 'ville')('naïf contre malin', () => {
  const lines = ['| Étape | Naïf (moyenne) | Malin (moyenne) | Écart |', '|---|---|---|---|'];
  const res = (['naif', 'malin'] as Strategy[]).map((s) => SEEDS.map((seed) => simulate(HOURS, 1, 10, undefined, s, seed)));
  for (const k of KEYS) {
    const avg = (runs: typeof res[0]) => {
      const ts = runs.map((r) => r.milestones.find((m) => m.label === k)?.t ?? HOURS * 3600);
      return ts.reduce((a, b) => a + b, 0) / ts.length;
    };
    const [n, m] = res.map(avg);
    lines.push(`| ${k} | ${time(n)} | ${time(m)} | ${Math.round((1 - m / n) * 100)} % plus tôt |`);
  }
  const titles = res.map((runs) => runs.map((r) => r.milestones.filter((m) => m.label.startsWith('Montée')).length));
  lines.push('', `Montées par partie (naïf / malin) : ${titles[0].join(' ')} / ${titles[1].join(' ')}`);
  for (const [i, runs] of res.entries()) {
    const t = runs.reduce((a, r) => ({ w: a.w + r.team.wins, l: a.l + r.team.losses, ti: a.ti + r.team.titles, se: a.se + r.team.seasons, p: a.p + r.team.payroll / runs.length }), { w: 0, l: 0, ti: 0, se: 0, p: 0 });
    lines.push(`${i ? 'Malin' : 'Naïf'} : ${Math.round((t.w / (t.w + t.l)) * 100)} % de victoires, ${t.ti} titres en ${t.se} saisons, masse salariale moyenne ${(t.p * 100).toFixed(1)} %`);
  }
  const doc = [
    `# Gestion d'équipe : joueur naïf contre joueur malin (${SEEDS.length} parties de ${HOURS} h)`,
    '',
    'Naïf : tactique par défaut, prolonge tout le monde à sa demande, remplit l’effectif à 10. Malin : suit le conseil du coach avant chaque match, garde 8 joueurs, surveille le plafond, signe long les jeunes qui progressent et laisse partir les remplaçants qui déclinent. Le reste (ville, entraînement, draft, déménagements) est identique. Une étape non atteinte compte pour la durée entière de la partie.',
    '',
    ...lines,
    '',
  ];
  writeFileSync('docs/simulation-equipe.md', doc.join('\n'));
  console.log(lines.join('\n'));
}, 3_600_000);
