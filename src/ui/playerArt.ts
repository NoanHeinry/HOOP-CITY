/* Écusson de la franchise (dessin original). */

import { currentIdentity } from '../core/identity';
import { logoSvg } from './logo';

/** Logo de la franchise (ou écusson gris pour un agent libre). */
export function crest(size = 28, team = true): string {
  if (team) return logoSvg(currentIdentity(), size, { className: 'crest' });
  const id = `cr${team ? 1 : 0}`;
  return `<svg class="crest" viewBox="0 0 40 46" width="${size}" height="${Math.round(size * 1.15)}" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${team ? '#2ee66f' : '#c9d1d8'}"/><stop offset="1" stop-color="${team ? '#21d2c9' : '#8e9aa5'}"/></linearGradient></defs>
    <path d="M20 1l18 6v15c0 12-8 19-18 23C10 41 2 34 2 22V7z" fill="url(#${id})" stroke="#0d1216" stroke-width="2"/>
    <circle cx="20" cy="21" r="10" fill="none" stroke="#0d1216" stroke-width="2"/>
    <path d="M10 21h20M20 11v20M13 14q5 7 0 14M27 14q-5 7 0 14" stroke="#0d1216" stroke-width="1.6" fill="none"/>
    <text x="20" y="42" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="800" font-size="8" fill="#0d1216">${team ? 'HC' : 'AL'}</text>
  </svg>`;
}
