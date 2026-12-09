import type { Game } from './game';

export interface Objective {
  text: string;
  reward: number;
  progress: (g: Game) => [number, number];
}

const owned = (id: Parameters<Game['owned']>[0], n: number) => (g: Game): [number, number] => [Math.min(g.owned(id), n), n];

/** Objectifs guidés : ils accompagnent la première heure de jeu, dans l'ordre. */
export const OBJECTIVES: Objective[] = [
  { text: 'Construis un stand de snacks', reward: 20, progress: owned('snack', 1) },
  { text: 'Construis un playground', reward: 40, progress: owned('playground', 1) },
  { text: 'Atteins 100 fans pour fonder ton équipe', reward: 100, progress: (g) => [Math.min(Math.floor(g.state.fans), 100), 100] },
  { text: 'Gagne ton premier match', reward: 200, progress: (g) => [Math.min(g.state.stats.wins, 1), 1] },
  { text: 'Construis une boutique de maillots', reward: 300, progress: owned('shop', 1) },
  { text: 'Atteins 500 fans', reward: 600, progress: (g) => [Math.min(Math.floor(g.state.fans), 500), 500] },
  { text: 'Termine une saison', reward: 1500, progress: (g) => [Math.min(g.state.stats.seasons, 1), 1] },
  { text: 'Débloque le quartier du Port', reward: 2500, progress: (g) => [g.state.districts.includes('port') ? 1 : 0, 1] },
  { text: 'Construis un gymnase', reward: 2000, progress: owned('gym', 1) },
  { text: 'Remporte un titre', reward: 5000, progress: (g) => [Math.min(g.state.stats.titles, 1), 1] },
  { text: "Construis l'arena", reward: 20000, progress: owned('arena', 1) },
  { text: 'Déménage ta franchise (prestige)', reward: 0, progress: (g) => [Math.min(g.state.relocations, 1), 1] },
];
