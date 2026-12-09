import type { Player } from '../core/players';

/*
 * Portraits des joueurs : personnages de la Microsoft Rocketbox Avatar Library (licence MIT),
 * habillés en tenue d'équipe puis photographiés une fois pour toutes (images WebP dans assets/portraits).
 * Le portrait est tiré de l'identifiant du joueur : il ne change jamais.
 * Suffixe -t : tenue sombre des Hoopers ; -l : tenue claire d'agent libre.
 */

const URLS = import.meta.glob<string>('../assets/portraits/*.webp', { eager: true, query: '?url', import: 'default' });
const url = (code: string, team: boolean): string => URLS[`../assets/portraits/${code}-${team ? 't' : 'l'}.webp`];

const MEN = ["m301", "m026", "m300", "m005", "m008", "m025", "m016", "m020", "m152", "m006", "m017", "m002", "m003", "m011", "m013", "m014", "m024", "m001", "m007", "m010", "m012"];
const WOMEN = ["f013", "f014", "f016", "f020", "f152", "f001", "f003", "f004", "f005", "f007", "f008", "f009", "f011", "f012"];

/** Code du personnage Rocketbox d'un joueur. */
export function portraitCode(p: Pick<Player, 'id' | 'gender'>): string {
  const pool = p.gender === 'f' ? WOMEN : MEN;
  return pool[(p.id * 11 + 3) % pool.length];
}

/** Portrait (balise img) d'un joueur ; `team` : tenue sombre des Hoopers, sinon tenue claire d'agent libre. */
export function avatar(p: Pick<Player, 'id' | 'gender'>, team = true): string {
  return `<img class="portrait" src="${url(portraitCode(p), team)}" alt="" loading="lazy" decoding="async" draggable="false">`;
}
