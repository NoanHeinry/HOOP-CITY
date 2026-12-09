import type { Game } from './game';
import { LEAGUES } from './season';

export type AchievementGroup = 'ville' | 'equipe' | 'franchise';

export interface Achievement {
  id: string;
  name: string;
  text: string;
  group: AchievementGroup;
  check: (g: Game) => boolean;
}

/** Chaque succès débloqué : +2 % de toute la production, pour toujours (même après un déménagement). */
export const ACHIEVEMENT_BONUS = 0.02;

export const GROUP_NAMES: Record<AchievementGroup, string> = { ville: 'Ville', equipe: 'Équipe', franchise: 'Franchise' };

const maxLevel = (g: Game) => g.state.placements.reduce((m, p) => Math.max(m, p.level ?? 1), 1);
const record = (g: Game, key: keyof Game['state']['records'], v: number) => (g.state.records[key]?.value ?? 0) >= v;

export const ACHIEVEMENTS: Achievement[] = [
  // Ville
  { id: 'build-1', group: 'ville', name: 'Premier coup de pioche', text: 'Construire un premier bâtiment', check: (g) => g.state.placements.length > 0 },
  { id: 'build-25', group: 'ville', name: 'Quartier vivant', text: 'Avoir 25 bâtiments en même temps', check: (g) => g.state.placements.length >= 25 },
  { id: 'build-100', group: 'ville', name: 'Métropole', text: 'Avoir 100 bâtiments en même temps', check: (g) => g.state.placements.length >= 100 },
  { id: 'neighbors-3', group: 'ville', name: 'Bon voisinage', text: 'Un bâtiment avec 3 bonus de voisinage', check: (g) => g.state.placements.some((p) => g.bonusOf(p).from.length >= 3) },
  { id: 'port', group: 'ville', name: "Les pieds dans l'eau", text: 'Ouvrir le quartier du Port', check: (g) => g.state.districts.includes('port') },
  { id: 'campus', group: 'ville', name: 'Retour à la fac', text: 'Ouvrir le quartier du Campus', check: (g) => g.state.districts.includes('campus') },
  { id: 'arena', group: 'ville', name: 'La maison des Hoopers', text: "Construire l'arena", check: (g) => g.owned('arena') > 0 },
  { id: 'level-10', group: 'ville', name: 'Rénovation', text: 'Un bâtiment au niveau 10', check: (g) => maxLevel(g) >= 10 },
  { id: 'level-25', group: 'ville', name: "Chef-d'œuvre", text: 'Un bâtiment au niveau 25', check: (g) => maxLevel(g) >= 25 },
  { id: 'money-1m', group: 'ville', name: 'Millionnaire', text: 'Avoir 1 million de dollars en poche', check: (g) => g.state.dollars >= 1e6 },
  { id: 'fans-1m', group: 'ville', name: 'Ville de basket', text: 'Atteindre 1 million de fans', check: (g) => g.state.fans >= 1e6 },
  // Équipe
  { id: 'win-1', group: 'equipe', name: 'Premier succès', text: 'Gagner un premier match', check: (g) => g.state.stats.wins > 0 },
  { id: 'streak-5', group: 'equipe', name: 'Série en cours', text: 'Gagner 5 matchs de suite', check: (g) => g.state.winStreak >= 5 },
  { id: 'margin-30', group: 'equipe', name: 'Démonstration', text: 'Gagner de 30 points ou plus', check: (g) => record(g, 'margin', 30) },
  { id: 'pts-40', group: 'equipe', name: 'Main chaude', text: 'Un joueur à 40 points dans un match', check: (g) => record(g, 'pts', 40) },
  { id: 'title', group: 'equipe', name: 'Champion', text: 'Remporter un premier titre', check: (g) => g.state.stats.titles > 0 },
  { id: 'top-league', group: 'equipe', name: 'Tout en haut', text: `Monter en ${LEAGUES[LEAGUES.length - 1]}`, check: (g) => g.state.tier >= LEAGUES.length - 1 },
  { id: 'top-title', group: 'equipe', name: 'Légende urbaine', text: `Être champion de ${LEAGUES[LEAGUES.length - 1]}`, check: (g) => (g.state.topTitles ?? 0) > 0 },
  { id: 'draft-a', group: 'equipe', name: 'Pépite', text: 'Drafter un jeune de potentiel A+', check: (g) => g.state.roster.some((p) => p.drafted && p.grade === 'A+') },
  { id: 'roster-full', group: 'equipe', name: 'Banc complet', text: 'Avoir 10 joueurs dans l’effectif', check: (g) => g.state.roster.length >= 10 },
  { id: 'rating-70', group: 'equipe', name: "Équipe d'élite", text: "Atteindre 70 de note d'équipe", check: (g) => g.teamFounded() && g.rating() >= 70 },
  // Franchise
  { id: 'relocate-1', group: 'franchise', name: 'Nouveau départ', text: 'Déménager une première fois', check: (g) => g.state.relocations >= 1 },
  { id: 'relocate-5', group: 'franchise', name: 'Nomade', text: 'Déménager 5 fois', check: (g) => g.state.relocations >= 5 },
  { id: 'marketing-5', group: 'franchise', name: 'Coup de pub', text: 'Marketing au niveau 5', check: (g) => g.state.upgrades.marketing >= 5 },
];
