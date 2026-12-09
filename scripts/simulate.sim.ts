import { writeFileSync } from 'node:fs';
import { it } from 'vitest';
import { BALANCE } from '../src/data/buildings';
import { formatNumber } from '../src/utils/format';
import { simulate } from './autoplay';

/**
 * Simulation de 100 h de jeu actif par le joueur automatique.
 * Lancer : npm run simulate (écrit docs/simulation-100h.md).
 */
const HOURS = Number(process.env.SIM_HOURS ?? 100);

const time = (t: number) => {
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min ${String(Math.floor(t % 60)).padStart(2, '0')}`;
};

it(`simule ${HOURS} h de jeu`, () => {
  const t0 = performance.now();
  const r = simulate(HOURS);
  const sorted = [...r.waits].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  const lines = [
    `# Simulation de ${HOURS} h de jeu actif`,
    '',
    `Joueur automatique : achète le meilleur rapport production/prix, recrute, entraîne, suit le conseil du coach, gère ses contrats sous le plafond, débloque les quartiers, choisit à la draft, améliore ses bâtiments et déménage quand ça rapporte au moins la moitié des trophées déjà gagnés. Calcul : ${Math.round(performance.now() - t0)} ms.`,
    '',
    `Achats : ${r.waits.length}, attente médiane entre deux achats : ${Math.round(median)} s.`,
    '',
    `Réglages : prix × ${BALANCE.costGrowth} par exemplaire, amélioration = prix de base × ${BALANCE.upgradeCostFactor} × ${BALANCE.upgradeGrowth}^(niveau − 1), étoiles aux niveaux ${BALANCE.starLevels.join(', ')} (production × 2 chacune), niveau max par ligue ${BALANCE.tierMaxLevel.join(' / ')}, ${formatNumber(BALANCE.prestigeFans)} fans pour le 1er trophée, ${BALANCE.dollarsPerFan} $/s par fan assis (${BALANCE.baseSeats} places de base).`,
    '',
    'Le joueur automatique joue sans pause et sans hésiter : un humain mettra plutôt 1,5 à 2 fois plus de temps pour chaque étape.',
    '',
    '## Étapes',
    '',
    '| Moment | Étape |',
    '|---|---|',
    ...r.milestones.map((m) => `| ${time(m.t)} | ${m.label} |`),
    '',
    '## Heure par heure',
    '',
    '| Heure | Achats | Plus longue attente | $/s | Fans | Ligue | Note | Trophées gagnés | Marketing | Déménagements | Bâtiments | Améliorations |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|',
    ...r.hours.map((h) => `| ${h.hour} | ${h.purchases} | ${time(h.longestWait)} | ${formatNumber(h.dollarsPerSec)} | ${formatNumber(h.fans)} | ${h.tier} | ${h.rating} | ${h.earned} | ${h.marketing} | ${h.relocations} | ${h.buildings} | ${formatNumber(h.levelUps)} |`),
    '',
  ];
  writeFileSync('docs/simulation-100h.md', lines.join('\n'));
  console.log(lines.slice(0, 40 + r.milestones.length).join('\n'));
}, 600_000);
