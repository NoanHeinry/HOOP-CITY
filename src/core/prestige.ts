import { BALANCE } from '../data/buildings';

export type UpgradeId = 'marketing' | 'capital' | 'scouts' | 'night' | 'legacy';

export interface UpgradeDef {
  id: UpgradeId;
  name: string;
  description: string;
  max: number;
  /** Coût en trophées du niveau suivant. */
  cost: (level: number) => number;
}

export const UPGRADES: UpgradeDef[] = [
  { id: 'marketing', name: 'Marketing', description: '+25 % de toute la production par niveau', max: 20, cost: (l) => l + 1 },
  { id: 'capital', name: 'Capital de départ', description: '+500 $ au début de chaque ville par niveau', max: 10, cost: () => 1 },
  { id: 'scouts', name: 'Recruteurs', description: '+4 à la note des agents libres par niveau', max: 5, cost: (l) => 2 * (l + 1) },
  { id: 'night', name: 'Veille de nuit', description: '+4 h de gains hors ligne par niveau', max: 5, cost: (l) => l + 1 },
  { id: 'legacy', name: 'Légende de la franchise', description: 'Garde ton meilleur joueur quand tu déménages', max: 1, cost: () => 3 },
];

export type Upgrades = Record<UpgradeId, number>;

export const emptyUpgrades = (): Upgrades => ({ marketing: 0, capital: 0, scouts: 0, night: 0, legacy: 0 });

/** Trophées gagnés en déménageant : racine carrée des fans gagnés dans cette ville / BALANCE.prestigeFans. */
export function trophiesFor(totalFans: number): number {
  return Math.floor(Math.sqrt(Math.max(0, totalFans) / BALANCE.prestigeFans));
}
