import type { Player } from '../core/players';

/*
 * Illustrations des joueurs, dessinées en SVG à partir de leur identifiant :
 * un même joueur garde toujours la même tête, la même coiffure et la même pose.
 * Style vectoriel à aplats avec un contour légèrement plus sombre.
 */

const SKIN: [string, string][] = [
  ['#f3cfae', '#d9a883'],
  ['#e2b089', '#c28a63'],
  ['#c98d61', '#a66c45'],
  ['#a96e45', '#87522f'],
  ['#8a5433', '#6a3c22'],
  ['#62391f', '#4a2914'],
];
const HAIR = ['#17110d', '#2b1b12', '#4a2c18', '#8a5a2b', '#c9a061', '#1f1f24'];

/** Petit générateur déterministe (xorshift) à partir de l'identifiant. */
function seeded(seed: number) {
  let s = (seed * 2654435761) >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export interface Look {
  skin: [string, string];
  hair: string;
  hairStyle: number;
  beard: boolean;
  band: boolean;
  pose: number;
  number: number;
}

export function lookOf(p: Pick<Player, 'id'>): Look {
  const r = seeded(p.id * 31 + 7);
  const pickI = (n: number) => Math.floor(r() * n);
  return {
    skin: SKIN[pickI(SKIN.length)],
    hair: HAIR[pickI(HAIR.length)],
    hairStyle: pickI(5),
    beard: r() < 0.35,
    band: r() < 0.3,
    pose: pickI(3),
    number: (p.id * 7 + 3) % 99,
  };
}

function head(L: Look, uid: string): string {
  const [skin, dark] = L.skin;
  const hair = L.hair;
  const hairBack = [
    '',
    `<circle cx="100" cy="52" r="27" fill="${hair}"/>`, // afro
    '',
    `<path d="M76 60c-2-22 10-34 24-34s26 12 24 34l-4 10-4-14H84l-4 14z" fill="${hair}"/>`, // tresses (arrière)
    '',
  ][L.hairStyle];
  const hairFront = [
    `<path d="M78 56c0-16 10-25 22-25s22 9 22 25c-5-6-12-9-22-9s-17 3-22 9z" fill="${hair}"/>`, // court
    `<path d="M80 52c2-12 10-18 20-18s18 6 20 18c-6-5-12-7-20-7s-14 2-20 7z" fill="${hair}"/>`,
    `<path d="M79 54c1-13 10-21 21-21s20 8 21 21c-6-4-13-6-21-6s-15 2-21 6z" fill="${hair}" opacity=".85"/>`, // rasé
    `<path d="M79 55c0-15 9-24 21-24s21 9 21 24c-4-5-9-8-21-8s-17 3-21 8z" fill="${hair}"/><path d="M84 40v14M92 35v13M100 33v14M108 35v13M116 40v14" stroke="${dark}" stroke-width="1.4" opacity=".6"/>`,
    `<path d="M78 58c-1-17 9-27 22-27 14 0 24 10 22 27-3-9-8-13-13-14 1 4-1 7-4 8 0-4-2-7-5-8-6 1-14 5-22 14z" fill="${hair}"/>`, // mèche
  ][L.hairStyle];
  return `${hairBack}
    <rect x="91" y="76" width="18" height="22" rx="6" fill="${dark}"/>
    <ellipse cx="78" cy="62" rx="4.5" ry="6" fill="${dark}"/><ellipse cx="122" cy="62" rx="4.5" ry="6" fill="${dark}"/>
    <ellipse cx="100" cy="60" rx="21" ry="25" fill="${skin}"/>
    <ellipse cx="100" cy="60" rx="21" ry="25" fill="url(#sh${uid})"/>
    ${L.beard ? `<path d="M80 62c2 18 10 24 20 24s18-6 20-24c-3 7-6 10-9 11-3-3-7-4-11-4s-8 1-11 4c-3-1-6-4-9-11z" fill="${hair}"/>` : ''}
    ${hairFront}
    ${L.band ? `<path d="M79 50c6-4 13-6 21-6s15 2 21 6v6c-6-4-13-6-21-6s-15 2-21 6z" fill="#fff"/><path d="M79 53c6-4 13-6 21-6s15 2 21 6" stroke="url(#tr${uid})" stroke-width="1.6" fill="none"/>` : ''}
    <path d="M87 56q4-2.5 8 0M105 56q4-2.5 8 0" stroke="${L.hair === '#c9a061' ? '#8a5a2b' : '#1a120c'}" stroke-width="2.2" stroke-linecap="round" fill="none"/>
    <ellipse cx="91" cy="62" rx="2.3" ry="2.6" fill="#1a120c"/><ellipse cx="109" cy="62" rx="2.3" ry="2.6" fill="#1a120c"/>
    <path d="M100 63v8l-3 1" stroke="${dark}" stroke-width="1.8" stroke-linecap="round" fill="none"/>
    <path d="M93 77q7 4 14 0" stroke="#5b2a1a" stroke-width="2" stroke-linecap="round" fill="none"/>`;
}

function ball(cx: number, cy: number, r: number): string {
  return `<g><circle cx="${cx}" cy="${cy}" r="${r}" fill="#f07a26"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#ball)"/>
    <path d="M${cx - r} ${cy}h${2 * r}M${cx} ${cy - r}v${2 * r}M${cx - r * 0.72} ${cy - r * 0.7}q${r * 0.55} ${r * 0.7} 0 ${r * 1.4}M${cx + r * 0.72} ${cy - r * 0.7}q${-r * 0.55} ${r * 0.7} 0 ${r * 1.4}" stroke="#4a1d06" stroke-width="1.6" fill="none"/></g>`;
}

/** Un bras : trait épais couleur peau, cerné d'un trait plus sombre, terminé par une main. */
function arm(d: string, hand: [number, number], L: Look): string {
  return `<path d="${d}" stroke="${L.skin[1]}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="${d}" stroke="${L.skin[0]}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <circle cx="${hand[0]}" cy="${hand[1]}" r="12" fill="${L.skin[0]}" stroke="${L.skin[1]}" stroke-width="2"/>
    <path d="${d}" stroke="#fff" stroke-opacity=".18" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" transform="translate(-4 -2)"/>`;
}

/**
 * Joueur en buste/en pied (viewBox 200 × 260), maillot des Hoopers ou tenue d'agent libre.
 * `team` : true pour l'équipe du joueur, false pour un agent libre.
 */
export function playerFigure(p: Pick<Player, 'id'>, team = true): string {
  const L = lookOf(p);
  const uid = `p${p.id}`;
  const jersey = team ? '#10161b' : '#eef2f5';
  const jerseyDark = team ? '#070a0d' : '#c9d2d9';
  const ink = team ? '#fff' : '#10161b';
  const back: string[] = [];
  const front: string[] = [];
  if (L.pose === 0) {
    // Ballon calé sous le bras droit
    back.push(arm('M56 108 L46 160 L58 204', [60, 208], L));
    front.push(ball(152, 176, 26), arm('M144 108 L160 150 L134 178', [130, 180], L));
  } else if (L.pose === 1) {
    // Ballon levé au-dessus de l'épaule
    back.push(arm('M56 108 L44 158 L54 204', [56, 208], L));
    front.push(arm('M144 108 L170 86 L162 46', [160, 42], L), ball(164, 26, 24));
  } else {
    // Dribble
    back.push(arm('M56 108 L34 146 L44 182', [46, 186], L));
    front.push(arm('M144 108 L166 150 L168 196', [168, 200], L), ball(166, 234, 22));
  }
  return `<svg class="figure" viewBox="0 -18 200 278" aria-hidden="true">
    <defs>
      <linearGradient id="sh${uid}" x1="0" x2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>
      <linearGradient id="tr${uid}" x1="0" x2="1"><stop offset="0" stop-color="#2ee66f"/><stop offset="1" stop-color="#21d2c9"/></linearGradient>
      <linearGradient id="js${uid}" x1="0" x2="1"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>
    </defs>
    <ellipse cx="100" cy="256" rx="70" ry="10" fill="#000" opacity=".25"/>
    ${back.join('')}
    <circle cx="60" cy="112" r="15" fill="${L.skin[0]}" stroke="${L.skin[1]}" stroke-width="2"/><circle cx="140" cy="112" r="15" fill="${L.skin[0]}" stroke="${L.skin[1]}" stroke-width="2"/>
    <path d="M62 214h76l6 46H56z" fill="${jerseyDark}"/>
    <path d="M136 214l6 46h-10l-4-46z" fill="url(#tr${uid})"/>
    <path d="M64 214l-4 46h10l2-46z" fill="url(#tr${uid})"/>
    <path d="M58 104c8-6 18-9 28-10 4 9 9 13 14 13s10-4 14-13c10 1 20 4 28 10l-4 22c-2 6-4 12-4 20l2 70H64l2-70c0-8-2-14-4-20z" fill="${jersey}"/>
    <path d="M58 104c8-6 18-9 28-10 4 9 9 13 14 13s10-4 14-13c10 1 20 4 28 10l-4 22c-2 6-4 12-4 20l2 70H64l2-70c0-8-2-14-4-20z" fill="url(#js${uid})"/>
    <path d="M86 94c4 9 9 13 14 13s10-4 14-13" stroke="url(#tr${uid})" stroke-width="4" fill="none"/>
    <path d="M62 126c4-8 6-16 6-26M138 126c-4-8-6-16-6-26" stroke="url(#tr${uid})" stroke-width="3" fill="none"/>
    <text x="100" y="138" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="800" font-size="13" letter-spacing="1.5" fill="${ink}">${team ? 'HOOPERS' : 'AGENT LIBRE'}</text>
    <text x="100" y="190" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="800" font-size="52" fill="url(#tr${uid})">${L.number}</text>
    <g transform="translate(100 100) scale(1.25) translate(-100 -100)">${head(L, uid)}</g>
    ${front.join('')}
  </svg>`;
}

/** Écusson original de la franchise (ou gris pour un agent libre). */
export function crest(size = 28, team = true): string {
  const id = `cr${team ? 1 : 0}`;
  return `<svg class="crest" viewBox="0 0 40 46" width="${size}" height="${Math.round(size * 1.15)}" aria-hidden="true">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${team ? '#2ee66f' : '#c9d1d8'}"/><stop offset="1" stop-color="${team ? '#21d2c9' : '#8e9aa5'}"/></linearGradient></defs>
    <path d="M20 1l18 6v15c0 12-8 19-18 23C10 41 2 34 2 22V7z" fill="url(#${id})" stroke="#0d1216" stroke-width="2"/>
    <circle cx="20" cy="21" r="10" fill="none" stroke="#0d1216" stroke-width="2"/>
    <path d="M10 21h20M20 11v20M13 14q5 7 0 14M27 14q-5 7 0 14" stroke="#0d1216" stroke-width="1.6" fill="none"/>
    <text x="20" y="42" text-anchor="middle" font-family="'Barlow Condensed', sans-serif" font-weight="800" font-size="8" fill="#0d1216">${team ? 'HC' : 'AL'}</text>
  </svg>`;
}
