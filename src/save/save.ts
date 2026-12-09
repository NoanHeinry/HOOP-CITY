import { newGameState, type GameState } from '../core/game';
import { isTactic } from '../core/tactics';
import { isBrand } from '../core/facilities';
import { sanitizeIdentity } from '../core/identity';

export const SAVE_VERSION = 4;
const KEY = 'hoop-city-save';

interface SaveFile {
  version: number;
  savedAt: number;
  state: GameState;
}

/**
 * Migrations : chaque entrée transforme une sauvegarde de version N en version N + 1.
 * Ajouter une entrée à chaque changement de format, sans jamais en supprimer.
 */
const MIGRATIONS: Record<number, (s: SaveFile) => SaveFile> = {
  // v1 (J1) → v2 (J2) : ajout de l'équipe, de la saison, du prestige et des objectifs.
  1: (s) => ({ ...s, version: 2, state: { ...newGameState(), ...s.state, totalFans: s.state.fans ?? 0 } }),
  // v2 → v3 (J3) : la carte s'agrandit par quartiers ; l'ancienne ville devient le centre-ville (mêmes cases).
  2: (s) => ({ ...s, version: 3, state: { ...s.state, districts: ['centre'] } }),
  // v3 → v4 : palmarès et records ; l'ancienne saison (sans statistiques) est recommencée par le jeu.
  3: (s) => ({ ...s, version: 4, state: { ...s.state, history: [], records: {} } }),
};

export function serialize(state: GameState, now = Date.now()): string {
  const file: SaveFile = { version: SAVE_VERSION, savedAt: now, state };
  return JSON.stringify(file);
}

export function deserialize(text: string): GameState {
  let file = JSON.parse(text) as SaveFile;
  if (typeof file?.version !== 'number' || !file.state) throw new Error('Sauvegarde illisible');
  if (file.version > SAVE_VERSION) throw new Error('Sauvegarde venant d’une version plus récente du jeu');
  while (file.version < SAVE_VERSION) {
    const migrate = MIGRATIONS[file.version];
    if (!migrate) throw new Error(`Pas de migration depuis la version ${file.version}`);
    file = migrate(file);
  }
  // Les valeurs par défaut comblent tout champ manquant ou abîmé.
  const base = newGameState();
  const s = file.state;
  const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return {
    ...base,
    ...s,
    dollars: num(s.dollars, base.dollars),
    fans: num(s.fans, 0),
    totalDollars: num(s.totalDollars, 0),
    totalFans: num(s.totalFans, 0),
    placements: Array.isArray(s.placements) ? s.placements : [],
    districts: Array.isArray(s.districts) && s.districts.includes('centre') ? s.districts : ['centre'],
    roster: Array.isArray(s.roster) ? s.roster : [],
    freeAgents: Array.isArray(s.freeAgents) ? s.freeAgents : [],
    tactic: isTactic(s.tactic) ? s.tactic : { ...base.tactic },
    sponsor: isBrand(s.sponsor) ? s.sponsor : null,
    sponsorSeason: num(s.sponsorSeason, 0),
    matchNight: s.matchNight === true,
    upgrades: { ...base.upgrades, ...s.upgrades },
    stats: { ...base.stats, ...s.stats },
    history: Array.isArray(s.history) ? s.history : [],
    records: s.records && typeof s.records === 'object' ? s.records : {},
    playTime: num(s.playTime, 0),
    identity: sanitizeIdentity(s.identity),
    achievements: Array.isArray(s.achievements) ? s.achievements.filter((x: unknown) => typeof x === 'string') : [],
  };
}

/** Texte à copier-coller pour transférer une partie (base64 du JSON). */
export function exportSave(state: GameState): string {
  return btoa(unescape(encodeURIComponent(serialize(state))));
}

export function importSave(code: string): GameState {
  return deserialize(decodeURIComponent(escape(atob(code.trim()))));
}

/** localStorage peut être absent ou refusé (navigation privée, page intégrée) : on ne plante jamais. */
export function saveLocal(state: GameState): boolean {
  try {
    localStorage.setItem(KEY, serialize(state));
    return true;
  } catch {
    return false;
  }
}

/** Charge la partie et indique depuis combien de secondes elle a été sauvegardée (gains hors ligne). */
export function loadLocal(now = Date.now()): { state: GameState; away: number } | null {
  try {
    const text = localStorage.getItem(KEY);
    if (!text) return null;
    const savedAt = (JSON.parse(text) as SaveFile).savedAt;
    return { state: deserialize(text), away: Math.max(0, (now - (savedAt || now)) / 1000) };
  } catch {
    return null;
  }
}

export function clearLocal(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* rien à faire */
  }
}
