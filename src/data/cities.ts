/*
 * Carte du pays (inventé) : position des villes sur la carte de création d'équipe.
 * Coordonnées dans une boîte de 600 × 420. Tout est fictif.
 */

export type Region = 'Côte' | 'Montagne' | 'Plaine' | 'Métropole' | 'Vallée';

export interface CityInfo {
  name: string;
  x: number;
  y: number;
  region: Region;
  /** Une phrase d'ambiance. */
  tagline: string;
  /** Surnoms qui vont bien à la ville. */
  nicks: string[];
  /** Étiquette à gauche du point (pour éviter les chevauchements). */
  left?: boolean;
}

export const CITIES: CityInfo[] = [
  { name: 'Hoop City', x: 300, y: 215, region: 'Métropole', tagline: 'La capitale du basket de rue, au cœur du pays.', nicks: ['Hoopers', 'Ballers', 'Rois'] },
  { name: 'Port-Lune', x: 92, y: 196, region: 'Côte', tagline: 'Un port de pêche où l’on joue au clair de lune.', nicks: ['Requins', 'Marins', 'Mouettes'] },
  { name: 'Valbrume', x: 205, y: 150, region: 'Vallée', tagline: 'Une vallée noyée de brume chaque matin.', nicks: ['Fantômes', 'Hiboux', 'Brumes'] },
  { name: 'Montclair', x: 262, y: 108, region: 'Montagne', tagline: 'Des pentes claires et des stations de ski.', nicks: ['Chamois', 'Sommets', 'Avalanche'] },
  { name: 'Saint-Azur', x: 330, y: 372, region: 'Côte', tagline: 'Plages, palmiers et matchs au coucher du soleil.', nicks: ['Dauphins', 'Soleils', 'Vagues'] },
  { name: 'Brisecôte', x: 548, y: 214, region: 'Côte', tagline: 'Des falaises battues par le vent de l’est.', nicks: ['Tempêtes', 'Goélands', 'Rafales'] },
  { name: 'Hautefort', x: 335, y: 80, region: 'Montagne', tagline: 'Une citadelle perchée au-dessus des nuages.', nicks: ['Gardiens', 'Aigles', 'Remparts'] },
  { name: 'Lysandre', x: 412, y: 158, region: 'Plaine', tagline: 'Des champs de lavande à perte de vue.', nicks: ['Abeilles', 'Lys', 'Frelons'] },
  { name: 'Rochenoire', x: 478, y: 112, region: 'Montagne', tagline: 'Une ville minière taillée dans la roche sombre.', nicks: ['Mineurs', 'Ours', 'Granit'] },
  { name: 'Clairval', x: 196, y: 262, region: 'Vallée', tagline: 'Rivières claires et parquets en bois de pin.', nicks: ['Castors', 'Truites', 'Cerfs'] },
  { name: 'Argentan-sur-Mer', x: 458, y: 348, region: 'Côte', tagline: 'Un port d’argent et des quais animés.', nicks: ['Corsaires', 'Pirates', 'Espadons'] },
  { name: 'Belvent', x: 138, y: 318, region: 'Plaine', tagline: 'Des éoliennes et un vent qui porte les tirs.', nicks: ['Moulins', 'Cerfs-volants', 'Zéphyrs'] },
  { name: 'Ombreval', x: 382, y: 272, region: 'Vallée', tagline: 'Une vallée encaissée, à l’ombre des grands pins.', nicks: ['Loups', 'Ombres', 'Chouettes'], left: true },
  { name: 'Pierrefeu', x: 405, y: 88, region: 'Montagne', tagline: 'Un ancien volcan et ses sources chaudes.', nicks: ['Volcans', 'Salamandres', 'Braises'] },
  { name: 'Mirebelle', x: 252, y: 330, region: 'Plaine', tagline: 'Vergers, marchés et fêtes de village.', nicks: ['Mirabelles', 'Renards', 'Coqs'] },
  { name: 'Castelroc', x: 158, y: 98, region: 'Montagne', tagline: 'Un château sur un rocher, gardé depuis mille ans.', nicks: ['Chevaliers', 'Dragons', 'Béliers'] },
  { name: 'Néonville', x: 495, y: 272, region: 'Métropole', tagline: 'Gratte-ciel, néons et matchs toute la nuit.', nicks: ['Néons', 'Cyborgs', 'Éclairs'] },
];

export function cityInfo(name: string): CityInfo {
  return CITIES.find((c) => c.name === name) ?? CITIES[0];
}

/** Contour du pays (chemin SVG, boîte 600 × 420). */
export const LAND_PATH =
  'M72 150 C58 104 118 62 186 70 C228 40 300 28 352 52 C414 36 486 58 524 108 C566 152 548 204 566 246 C584 306 524 360 468 368 C424 398 352 404 300 380 C250 400 178 394 138 354 C88 334 46 292 58 242 C38 206 54 176 72 150 Z';
/** Petite île au sud-est. */
export const ISLAND_PATH = 'M530 372 C548 360 576 366 578 384 C580 400 556 408 540 400 C524 394 518 382 530 372 Z';
/** Fleuve qui traverse le pays. */
export const RIVER_PATH = 'M300 60 C292 110 318 150 300 200 C286 240 330 290 330 330 C330 350 328 365 330 378';
