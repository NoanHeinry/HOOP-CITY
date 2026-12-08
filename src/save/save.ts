import { newGameState, type GameState } from '../core/game';

export const SAVE_VERSION = 1;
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
  // 1: (s) => ({ ...s, version: 2, state: { ...s.state, nouveauChamp: 0 } }),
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
  const base = newGameState();
  const s = file.state;
  return {
    dollars: Number.isFinite(s.dollars) ? s.dollars : base.dollars,
    fans: Number.isFinite(s.fans) ? s.fans : 0,
    totalDollars: Number.isFinite(s.totalDollars) ? s.totalDollars : 0,
    placements: Array.isArray(s.placements) ? s.placements : [],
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

export function loadLocal(): GameState | null {
  try {
    const text = localStorage.getItem(KEY);
    return text ? deserialize(text) : null;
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
