import names from '../data/names.json';

/*
 * Identité de la franchise : ville, surnom, sigle, couleurs et logo.
 * Choisie à la fondation de l'équipe (et modifiable ensuite) ; les bâtiments,
 * les maillots et les écrans de match la reprennent.
 */

export const LOGO_SHAPES = ['ecusson', 'rond', 'hexagone', 'blason', 'losange', 'carre'] as const;
export type LogoShape = (typeof LOGO_SHAPES)[number];
export const SHAPE_NAMES: Record<LogoShape, string> = {
  ecusson: 'Écusson',
  rond: 'Rond',
  hexagone: 'Hexagone',
  blason: 'Blason',
  losange: 'Losange',
  carre: 'Carré',
};

export const LOGO_SYMBOLS = ['ballon', 'couronne', 'eclair', 'flamme', 'etoile', 'aileron', 'montagne', 'vague', 'griffes', 'ancre', 'aile', 'panier'] as const;
export type LogoSymbol = (typeof LOGO_SYMBOLS)[number];
export const SYMBOL_NAMES: Record<LogoSymbol, string> = {
  ballon: 'Ballon',
  couronne: 'Couronne',
  eclair: 'Éclair',
  flamme: 'Flamme',
  etoile: 'Étoile',
  aileron: 'Aileron',
  montagne: 'Montagne',
  vague: 'Vague',
  griffes: 'Griffes',
  ancre: 'Ancre',
  aile: 'Aile',
  panier: 'Panier',
};

export const LOGO_PATTERNS = ['uni', 'bande', 'moitie', 'chevron', 'rayures'] as const;
export type LogoPattern = (typeof LOGO_PATTERNS)[number];
export const PATTERN_NAMES: Record<LogoPattern, string> = {
  uni: 'Uni',
  bande: 'Bande',
  moitie: 'Moitié',
  chevron: 'Chevron',
  rayures: 'Rayures',
};

/** Nuancier proposé (on peut aussi choisir n'importe quelle couleur). */
export const PALETTE: { hex: string; name: string }[] = [
  { hex: '#141a21', name: 'Noir' },
  { hex: '#f4f6f8', name: 'Blanc' },
  { hex: '#8a96a3', name: 'Gris acier' },
  { hex: '#d62839', name: 'Rouge' },
  { hex: '#7a1f3d', name: 'Bordeaux' },
  { hex: '#f26b1d', name: 'Orange' },
  { hex: '#f2b705', name: 'Or' },
  { hex: '#d9c39a', name: 'Sable' },
  { hex: '#2ee66f', name: 'Vert néon' },
  { hex: '#1b7f4b', name: 'Vert forêt' },
  { hex: '#21d2c9', name: 'Turquoise' },
  { hex: '#4dabf7', name: 'Bleu ciel' },
  { hex: '#1f4fd1', name: 'Bleu roi' },
  { hex: '#14213d', name: 'Marine' },
  { hex: '#6c3fd1', name: 'Violet' },
  { hex: '#e64980', name: 'Rose' },
];

export interface TeamIdentity {
  /** Nom de la ville (une de CITY_NAMES). */
  city: string;
  /** Surnom : « Requins », « Hoopers »… */
  nick: string;
  /** Sigle de 2 à 4 lettres. */
  abbr: string;
  primary: string;
  secondary: string;
  /** Couleur du motif et du sigle. */
  accent: string;
  shape: LogoShape;
  symbol: LogoSymbol;
  pattern: LogoPattern;
  showAbbr: boolean;
}

export const HOME_CITY = 'Hoop City';
/** Villes de la carte : la ville de départ puis celles de la ligue. */
export const CITY_NAMES: string[] = [HOME_CITY, ...names.cities];

export const DEFAULT_IDENTITY: TeamIdentity = {
  city: HOME_CITY,
  nick: 'Hoopers',
  abbr: 'HC',
  primary: '#141a21',
  secondary: '#2ee66f',
  accent: '#ffffff',
  shape: 'ecusson',
  symbol: 'ballon',
  pattern: 'uni',
  showAbbr: true,
};

export const NICK_MAX = 16;

const HEX = /^#[0-9a-f]{6}$/i;

/** « Requins de Port-Lune », « Hoopers d'Ombreval ». */
export function teamName(id: Pick<TeamIdentity, 'nick' | 'city'>): string {
  return /^[aeiouyàâéèêëîïôûüh]/i.test(id.city) && !/^h[aeiouy]/i.test(id.city) ? `${id.nick} d’${id.city}` : `${id.nick} de ${id.city}`;
}

/** Sigle proposé pour une ville : celui de la ligue, sinon les initiales. */
export function cityAbbr(city: string): string {
  const i = names.cities.indexOf(city);
  if (i >= 0) return names.cityAbbr[i];
  const parts = city.split(/[\s-]+/).filter(Boolean);
  return (parts.length > 1 ? parts.map((p) => p[0]).join('') : city.slice(0, 3)).toUpperCase().slice(0, 4);
}

export function cleanAbbr(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function cleanNick(text: string): string {
  return text.replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trimStart().slice(0, NICK_MAX);
}

/** Corrige une identité venue d'une sauvegarde ou de l'éditeur ; null si absente. */
export function sanitizeIdentity(raw: unknown): TeamIdentity | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Partial<Record<keyof TeamIdentity, unknown>>;
  const d = DEFAULT_IDENTITY;
  const str = (v: unknown) => (typeof v === 'string' ? v : '');
  const color = (v: unknown, fallback: string) => (typeof v === 'string' && HEX.test(v) ? v.toLowerCase() : fallback);
  const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);
  const nick = cleanNick(str(r.nick)).trim();
  const abbr = cleanAbbr(str(r.abbr));
  return {
    city: CITY_NAMES.includes(str(r.city)) ? str(r.city) : d.city,
    nick: nick || d.nick,
    abbr: abbr.length >= 2 ? abbr : d.abbr,
    primary: color(r.primary, d.primary),
    secondary: color(r.secondary, d.secondary),
    accent: color(r.accent, d.accent),
    shape: pick(r.shape, LOGO_SHAPES, d.shape),
    symbol: pick(r.symbol, LOGO_SYMBOLS, d.symbol),
    pattern: pick(r.pattern, LOGO_PATTERNS, d.pattern),
    showAbbr: typeof r.showAbbr === 'boolean' ? r.showAbbr : d.showAbbr,
  };
}

/** Couleur claire (texte foncé dessus) ou foncée. */
export function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
}

/** Identité affichée par l'interface (celle de la partie en cours). */
let current: TeamIdentity = { ...DEFAULT_IDENTITY };
export function currentIdentity(): TeamIdentity {
  return current;
}
export function useIdentity(id: TeamIdentity | null): void {
  current = id ? { ...id } : { ...DEFAULT_IDENTITY };
}
