import type { LogoPattern, LogoShape, LogoSymbol, TeamIdentity } from '../core/identity';

/*
 * Logo de la franchise, composé de pièces dessinées à la main (SVG) :
 * une forme remplie de la couleur principale, un motif, un symbole et le sigle.
 * Boîte de 100 × 110.
 */

export const SHAPE_PATH: Record<LogoShape, string> = {
  ecusson: 'M50 4 L93 17 V52 C93 80 74 96 50 106 C26 96 7 80 7 52 V17 Z',
  rond: 'M50 8 A47 47 0 1 1 49.99 8 Z',
  hexagone: 'M50 4 L94 29 V81 L50 106 L6 81 V29 Z',
  blason: 'M8 8 H92 V60 C92 84 72 98 50 106 C28 98 8 84 8 60 Z',
  losange: 'M50 2 L98 55 L50 108 L2 55 Z',
  carre: 'M24 10 H76 Q92 10 92 26 V84 Q92 100 76 100 H24 Q8 100 8 84 V26 Q8 10 24 10 Z',
};

function star(cx: number, cy: number, r1: number, r2: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? r2 : r1;
    pts.push(`${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
}

/** Symboles dans une boîte de 48 × 48 : `f` = parties pleines, `s` = traits. */
const SYMBOL: Record<LogoSymbol, { f?: string; s?: string; seams?: string }> = {
  ballon: { f: 'M24 4 A20 20 0 1 1 23.99 4 Z', seams: 'M4 24H44 M24 4V44 M10 10 Q20 24 10 38 M38 10 Q28 24 38 38' },
  couronne: { f: 'M4 37 L7 12 L17 23 L24 6 L31 23 L41 12 L44 37 Z M4 40 H44 V46 H4 Z' },
  eclair: { f: 'M29 2 L8 27 H21 L15 46 L40 18 H27 L33 2 Z' },
  flamme: { f: 'M24 2 C30 14 42 20 40 32 C38 42 31 46 24 46 C15 46 8 40 8 31 C8 22 15 18 16 10 C20 16 20 20 22 22 C26 16 26 9 24 2 Z' },
  etoile: { f: star(24, 25, 23, 9.5) },
  aileron: { f: 'M5 36 C17 34 25 21 27 3 C35 15 41 27 45 36 Z', s: 'M2 43 Q8 39 14 43 T26 43 T38 43 T50 43' },
  montagne: { f: 'M1 43 L16 14 L24 26 L33 6 L47 43 Z' },
  vague: { f: 'M2 30 C10 13 27 9 35 18 C27 18 22 24 26 30 C30 36 40 34 46 27 C44 40 34 46 22 46 C10 46 2 40 2 30 Z' },
  griffes: { f: 'M8 4 Q17 22 10 44 L15 44 Q24 22 14 4 Z M20 4 Q29 22 22 44 L27 44 Q36 22 26 4 Z M32 4 Q41 22 34 44 L39 44 Q48 22 38 4 Z' },
  ancre: { s: 'M24 11 V44 M13 18 H35 M7 30 Q9 44 24 44 Q39 44 41 30 M24 3 A4 4 0 1 1 23.99 3' },
  aile: { f: 'M45 6 C30 6 11 14 3 34 C11 30 17 30 21 32 C17 36 15 40 15 45 C25 39 29 34 31 30 C33 34 33 38 31 43 C40 34 47 20 45 6 Z' },
  panier: { s: 'M8 4 H40 V20 H8 Z M18 9 H30 V20 M12 24 H36 M14 24 L19 42 M34 24 L29 42 M20 24 L22 42 M28 24 L26 42 M16 33 H32' },
};

function pattern(p: LogoPattern): string {
  switch (p) {
    case 'bande': return 'M-5 82 L82 -5 L108 -5 L108 18 L18 115 L-5 115 Z';
    case 'moitie': return 'M50 0 H100 V110 H50 Z';
    case 'chevron': return 'M0 60 L50 80 L100 60 V76 L50 96 L0 76 Z';
    case 'rayures': return [12, 36, 60, 84].map((x) => `M${x} 0 H${x + 10} V110 H${x} Z`).join(' ');
    default: return '';
  }
}

let uid = 0;

export interface LogoOptions {
  /** Afficher le sigle (false pour les textures 3D, qui l'écrivent elles-mêmes). */
  text?: boolean;
  className?: string;
}

/** Logo complet en SVG ; `size` = largeur en pixels. */
export function logoSvg(id: TeamIdentity, size = 40, opts: LogoOptions = {}): string {
  const clip = `lg${++uid}`;
  const shape = SHAPE_PATH[id.shape];
  const withAbbr = id.showAbbr && opts.text !== false;
  const sym = SYMBOL[id.symbol];
  const scale = withAbbr ? 0.92 : 1.22;
  const cy = withAbbr ? 47 : 56;
  const t = `translate(${50 - 24 * scale} ${cy - 24 * scale}) scale(${scale})`;
  const pat = pattern(id.pattern);
  const fs = id.abbr.length > 3 ? 15 : 19;
  return `<svg xmlns="http://www.w3.org/2000/svg" class="logo ${opts.className ?? ''}" viewBox="0 0 100 110" width="${size}" height="${Math.round(size * 1.1)}" aria-hidden="true">
<defs><clipPath id="${clip}"><path d="${shape}"/></clipPath></defs>
<path d="${shape}" fill="${id.primary}"/>
${pat ? `<path d="${pat}" fill="${id.secondary}" opacity="0.3" clip-path="url(#${clip})"/>` : ''}
<path d="${shape}" fill="none" stroke="${id.accent}" stroke-width="3" transform="translate(50 55) scale(0.86) translate(-50 -55)"/>
<g transform="${t}">
${sym.f ? `<path d="${sym.f}" fill="${id.secondary}" stroke="${id.primary}" stroke-width="1" stroke-linejoin="round"/>` : ''}
${sym.seams ? `<path d="${sym.seams}" fill="none" stroke="${id.primary}" stroke-width="2.4" stroke-linecap="round"/>` : ''}
${sym.s ? `<path d="${sym.s}" fill="none" stroke="${id.secondary}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}
</g>
${withAbbr ? `<text x="50" y="${id.shape === 'ecusson' || id.shape === 'blason' ? 87 : 89}" text-anchor="middle" font-family="'Barlow Condensed', 'Arial Narrow', sans-serif" font-weight="800" font-size="${fs}" letter-spacing="1" fill="${id.accent}">${id.abbr}</text>` : ''}
<path d="${shape}" fill="none" stroke="#0d1216" stroke-width="3" stroke-linejoin="round"/>
</svg>`;
}
