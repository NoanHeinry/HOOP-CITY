import type { Player } from '../core/players';

const SKIN = ['#f1c9a5', '#e0ac85', '#c68a5e', '#a86b43', '#8a5232', '#5e3622'];
const HAIR = ['#1b1410', '#3b2414', '#6b3e1e', '#c9a25a', '#2a2a2a'];
const BG: Record<string, [string, string]> = {
  commun: ['#3c4650', '#262d34'],
  rare: ['#2f6fa8', '#1c3c5e'],
  épique: ['#7a42b0', '#40235e'],
  légende: ['#d79a26', '#7a4c10'],
};

/** Petit générateur déterministe : un même joueur a toujours le même visage. */
function pick(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return <T>(list: T[]): T => {
    s = (s ^ (s << 13)) >>> 0;
    s = (s ^ (s >>> 17)) >>> 0;
    s = (s ^ (s << 5)) >>> 0;
    return list[s % list.length];
  };
}

/** Portrait illustré d'un joueur (SVG) : buste, maillot de l'équipe et numéro. */
export function portrait(p: Pick<Player, 'id' | 'rarity'>, size = 44): string {
  const r = pick(p.id + 7);
  const skin = r(SKIN);
  const hair = r(HAIR);
  const style = r([0, 1, 2, 3]);
  const band = r([false, false, true]);
  const num = (p.id * 7 + 3) % 99;
  const [bg1, bg2] = BG[p.rarity] ?? BG.commun;
  const g = `g${p.id}`;
  const hairSvg = [
    `<path d="M15 19c0-7 4-10 9-10s9 3 9 10c-2-3-5-4-9-4s-7 1-9 4z" fill="${hair}"/>`,
    `<circle cx="24" cy="15" r="10" fill="${hair}"/>`,
    `<path d="M15 18c0-6 4-9 9-9s9 3 9 9l-1 4c-1-5-4-7-8-7s-7 2-8 7z" fill="${hair}"/><path d="M17 12l-2-3M21 10l-1-3M27 10l1-3M31 12l2-3" stroke="${hair}" stroke-width="2"/>`,
    '',
  ][style];
  return `<svg class="face" viewBox="0 0 48 48" width="${size}" height="${size}" aria-hidden="true">
    <defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></linearGradient></defs>
    <rect width="48" height="48" fill="url(#${g})"/>
    <path d="M6 48c1-9 8-13 18-13s17 4 18 13z" fill="#e0702f"/>
    <path d="M17 35l7 7 7-7" fill="none" stroke="#fff3e6" stroke-width="2"/>
    <rect x="20" y="27" width="8" height="8" fill="${skin}"/>
    ${hairSvg}
    <ellipse cx="24" cy="21" rx="8" ry="9" fill="${skin}"/>
    ${style === 1 ? `<path d="M16 18c1-5 4-7 8-7s7 2 8 7c-2-2-5-3-8-3s-6 1-8 3z" fill="${hair}"/>` : ''}
    ${band ? `<rect x="15.5" y="14.5" width="17" height="3" rx="1" fill="#fff"/>` : ''}
    <circle cx="21" cy="21" r="1.1" fill="#1b1410"/><circle cx="27" cy="21" r="1.1" fill="#1b1410"/>
    <path d="M21.5 25.5q2.5 1.6 5 0" fill="none" stroke="#5a2e1e" stroke-width="1" stroke-linecap="round"/>
    <text x="24" y="46" text-anchor="middle" font-size="7" font-weight="800" fill="#fff" font-family="system-ui">${num}</text>
  </svg>`;
}
