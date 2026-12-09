import { ME, type Club, type Season } from '../core/season';
import { avatar } from './avatar';
import { crest } from './playerArt';

/* Petits éléments communs aux écrans de match, de saison et de palmarès. */

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** « Malik Diallo » → « M. Diallo ». */
export function short(name: string): string {
  const i = name.indexOf(' ');
  return i < 0 ? name : `${name[0]}. ${name.slice(i + 1)}`;
}

export const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`);

/** Pastille ronde d'un club (sigle sur sa couleur) ; l'écusson pour ton équipe. */
export function badge(c: Pick<Club, 'abbr' | 'color'>, mine: boolean, size = 28): string {
  if (mine) return `<span class="tbadge me" style="width:${size}px;height:${size}px">${crest(Math.round(size * 0.82))}</span>`;
  return `<span class="tbadge" style="--c:${c.color};width:${size}px;height:${size}px;font-size:${Math.round(size * 0.32)}px">${esc(c.abbr)}</span>`;
}

export function clubBadge(s: Season, club: number, size = 28): string {
  return badge(s.clubs[club], club === ME, size);
}

/** Maillot d'un joueur aux couleurs de son club. */
export function jersey(s: Season, id: number, name: string, club: number): string {
  return avatar({ id, name }, club === ME ? true : s.clubs[club]?.color ?? false);
}

/** Bilan « 8-4 ». */
export const record = (c: Club) => `${c.wins}-${c.losses}`;
