import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { simulate, type SimResult, type Strategy } from './autoplay';

/**
 * Étape 2 : se servir de sa ville pour l'équipe vaut-il le coup ?
 * SIM_HOURS=12 npx vitest run --config vitest.sim.config.ts scripts/ville.sim.ts
 */
const HOURS = Number(process.env.SIM_HOURS ?? 12);
const SEEDS = [20261208, 7, 1234, 99, 555];
const time = (t: number) => `${Math.floor(t / 3600)} h ${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}`;
const KEYS = ['Montée en Ligue régionale', 'Montée en Nationale B', 'Montée en Nationale A', 'Montée en Ligue Urbaine de Basket', 'Déménagement n° 1', 'Déménagement n° 3', 'Déménagement n° 5'];
const NAMES: Record<Strategy, string> = { naif: 'Naïf', malin: 'Malin', ville: 'Malin + ville' };

it('malin contre malin qui se sert de sa ville', () => {
  const strategies: Strategy[] = ['naif', 'malin', 'ville'];
  const res = strategies.map((s) => SEEDS.map((seed) => simulate(HOURS, 1, 10, undefined, s, seed)));
  const avg = (runs: SimResult[], k: string) => runs.map((r) => r.milestones.find((m) => m.label === k)?.t ?? HOURS * 3600).reduce((a, b) => a + b, 0) / runs.length;
  const lines = [`| Étape | ${strategies.map((s) => NAMES[s]).join(' | ')} | Ville contre malin |`, `|---|${strategies.map(() => '---|').join('')}---|`];
  for (const k of KEYS) {
    const t = res.map((runs) => avg(runs, k));
    lines.push(`| ${k} | ${t.map(time).join(' | ')} | ${Math.round((1 - t[2] / t[1]) * 100)} % plus tôt |`);
  }
  lines.push('');
  for (const [i, runs] of res.entries()) {
    const t = runs.reduce((a, r) => ({ w: a.w + r.team.wins, l: a.l + r.team.losses, ti: a.ti + r.team.titles, se: a.se + r.team.seasons }), { w: 0, l: 0, ti: 0, se: 0 });
    lines.push(`- ${NAMES[strategies[i]]} : ${Math.round((t.w / (t.w + t.l)) * 100)} % de victoires, ${t.ti} titres en ${t.se} saisons.`);
  }
  const doc = [
    `# Ville et équipe liées : simulation (${SEEDS.length} parties de ${HOURS} h)`,
    '',
    'Naïf et Malin gèrent leur équipe comme dans docs/simulation-equipe.md et construisent leur ville au meilleur rapport production/prix. « Malin + ville » joue comme Malin, et en plus il construit une salle de chaque type dès qu’elle coûte moins d’un quart de son argent, choisit pour chaque joueur la séance qui fait le plus monter sa note, et prend un équipementier (Semelle d’Or s’il a une Arena, sinon la marque dont les boutiques rapportent le plus). Une étape non atteinte compte pour la durée entière de la partie.',
    '',
    ...lines,
    '',
  ];
  writeFileSync('docs/simulation-ville.md', doc.join('\n'));
  console.log(lines.join('\n'));
}, 3_600_000);
