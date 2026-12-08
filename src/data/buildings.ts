export type BuildingId = 'playground' | 'snack' | 'shop' | 'gym' | 'arena' | 'tree';

export interface BuildingDef {
  id: BuildingId;
  name: string;
  /** Côté de l'emprise au sol, en cases (1 = 1 × 1, 2 = 2 × 2...). */
  size: number;
  description: string;
}

export const BUILDINGS: BuildingDef[] = [
  { id: 'playground', name: 'Playground', size: 2, description: 'Terrain de quartier en plein air' },
  { id: 'snack', name: 'Stand de snacks', size: 1, description: 'Hot-dogs et boissons pour les fans' },
  { id: 'shop', name: 'Boutique de maillots', size: 1, description: 'Vend les maillots de la franchise' },
  { id: 'gym', name: 'Gymnase', size: 2, description: "Salle d'entraînement couverte" },
  { id: 'arena', name: 'Arena', size: 3, description: "La salle de l'équipe" },
  { id: 'tree', name: 'Arbre', size: 1, description: 'Décoration' },
];

export function getBuilding(id: BuildingId): BuildingDef {
  const def = BUILDINGS.find((b) => b.id === id);
  if (!def) throw new Error(`Bâtiment inconnu : ${id}`);
  return def;
}
