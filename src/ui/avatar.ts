import type { Player } from '../core/players';

/*
 * Visuel des joueurs : leur maillot, avec leur nom de famille et leur numéro.
 * Le numéro est tiré de l'identifiant du joueur : il ne change jamais.
 * `team` : maillot noir à liseré vert des Hoopers, maillot blanc d'agent libre (false),
 * ou couleur d'un club adverse (code couleur).
 * Dans les petites pastilles (barre du haut, banc), le CSS masque le nom et ne garde que le numéro.
 */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Numéro de maillot (0 à 99) d'un joueur, stable d'une partie à l'autre. */
export function jerseyNumber(p: Pick<Player, 'id'>): number {
  return ((Math.imul(p.id, 37) + 11) >>> 0) % 100;
}

const BODY = 'M62 8 L84 8 Q100 30 116 8 L138 8 L140 40 Q150 66 172 72 L172 222 L28 222 L28 72 Q50 66 60 40 Z';

/** Couleur claire (texte foncé dessus) ou foncée. */
function light(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
}

export function avatar(p: Pick<Player, 'id' | 'name'>, team: boolean | string = true): string {
  const club = typeof team === 'string' ? team : null;
  const fill = club ?? (team ? '#141a21' : '#f4f6f8');
  const trim = club ? '#ffffff' : team ? '#2ee66f' : '#9aa6b1';
  const ink = club ? (light(club) ? '#141a21' : '#ffffff') : team ? '#ffffff' : '#141a21';
  const last = p.name.split(' ').slice(1).join(' ') || p.name;
  const fit = last.length > 8 ? ' textLength="116" lengthAdjust="spacingAndGlyphs"' : '';
  return `<svg class="jersey" viewBox="0 0 200 230" aria-hidden="true">
<path d="${BODY}" fill="${fill}" stroke="${trim}" stroke-width="5" stroke-linejoin="round"/>
<path d="M84 8 Q100 30 116 8" fill="none" stroke="${trim}" stroke-width="7"/>
<path d="M30 206 L170 206" stroke="${trim}" stroke-width="4" opacity="0.5"/>
<text class="jer-name" x="100" y="94" text-anchor="middle" style="font-family: var(--display), Arial Narrow, sans-serif" font-weight="800" font-size="22" letter-spacing="2" fill="${ink}"${fit}>${esc(last.toUpperCase())}</text>
<text class="jer-num" x="100" y="186" text-anchor="middle" style="font-family: var(--display), Arial Narrow, sans-serif" font-weight="800" font-size="92" fill="${ink}" stroke="${trim}" stroke-width="3" paint-order="stroke">${jerseyNumber(p)}</text>
</svg>`;
}
