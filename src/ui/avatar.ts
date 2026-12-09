import { createAvatar } from '@dicebear/core';
import * as openPeeps from '@dicebear/open-peeps';
import type { Player } from '../core/players';

/*
 * Portraits des joueurs : style « Open Peeps » de Pablo Stanley (CC0), via DiceBear.
 * Le visage est tiré de l'identifiant du joueur : il ne change jamais.
 * Coiffures et expressions limitées à celles qui vont à un joueur de basket.
 */

const SKIN = ['f2c9a5', 'e0ac85', 'c68a5e', 'a86b43', '8a5232', '5e3622'];
const FACES = ['calm', 'smile', 'smileBig', 'cute', 'serious', 'solemn', 'driven', 'cheeky', 'explaining', 'smileTeethGap'] as const;
const HEADS = [
  'short1', 'short2', 'short3', 'short4', 'short5', 'afro', 'noHair1', 'noHair2', 'noHair3', 'dreads1', 'dreads2',
  'twists', 'twists2', 'cornrows', 'cornrows2', 'flatTop', 'mohawk', 'mohawk2', 'pomp', 'shaved1', 'shaved2', 'shaved3', 'medium1',
] as const;

const cache = new Map<string, string>();

/** Portrait SVG (texte) d'un joueur ; `team` : maillot sombre des Hoopers, sinon tenue claire d'agent libre. */
export function avatar(p: Pick<Player, 'id'>, team = true): string {
  const key = `${p.id}:${team ? 1 : 0}`;
  let svg = cache.get(key);
  if (!svg) {
    svg = createAvatar(openPeeps, {
      seed: `hoop-${p.id}`,
      skinColor: [SKIN[(p.id * 7 + 3) % SKIN.length]],
      clothingColor: [team ? '10161b' : 'e9eef2'],
      headContrastColor: ['1b1410', '2c1b18', '4a312c', '6b3e1e', 'd9b97a'],
      face: [...FACES],
      head: [...HEADS],
      facialHairProbability: 30,
      accessoriesProbability: 0,
      maskProbability: 0,
      randomizeIds: true,
    }).toString();
    cache.set(key, svg);
  }
  return svg;
}
